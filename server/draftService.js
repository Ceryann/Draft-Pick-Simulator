'use strict';
/*
 * Logika draft di sisi backend.
 * Backend sengaja tipis: urutan langkah dibaca dari draft_format, dan aturan hero/giliran ganda
 * ditegakkan oleh unique index (uq_match_hero, uq_match_turn) serta validator di MongoDB.
 * Pemeriksaan di file ini hanya untuk pesan galat yang ramah dan aturan tambahan (pemain/lane/skin/spell/emblem).
 */

const LANES = ['EXP Lane', 'Jungle', 'Mid Lane', 'Gold Lane', 'Roam'];
const SISI = ['BLUE', 'RED'];

class AppError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

let db;
const init = (d) => { db = d; };
const c = (nama) => db.collection(nama);

// _id berurutan, mis. "A00136". numericOrdering supaya A99999 < A100000.
async function idBerikut(koleksi, awalan, lebar) {
  const t = await c(koleksi).find({}, { projection: { _id: 1 } })
    .collation({ locale: 'en_US', numericOrdering: true }).sort({ _id: -1 }).limit(1).toArray();
  const n = t.length ? parseInt(t[0]._id.slice(awalan.length), 10) + 1 : 1;
  return awalan + String(n).padStart(lebar, '0');
}

async function buatMatch({ id_format, nama_biru, nama_merah }) {
  const biru = String(nama_biru || '').trim();
  const merah = String(nama_merah || '').trim();
  if (!biru || !merah) throw new AppError(400, 'Nama kedua tim wajib diisi.');
  if (biru.toLowerCase() === merah.toLowerCase()) throw new AppError(400, 'Nama tim Blue dan Red tidak boleh sama.');
  const format = await c('draft_format').findOne({ _id: id_format, aktif: true });
  if (!format) throw new AppError(400, 'Format pertandingan tidak ditemukan atau tidak aktif.');

  const idM = await idBerikut('match', 'M', 3);
  const idT = await idBerikut('team', 'T', 4);
  const n = parseInt(idT.slice(1), 10);
  const tim = [
    { _id: idT, id_match: idM, nama_tim: biru, warna_aksi: 'BLUE' },
    { _id: 'T' + String(n + 1).padStart(4, '0'), id_match: idM, nama_tim: merah, warna_aksi: 'RED' },
  ];
  // mode wajib ada di skema; alur Setup saat ini selalu mencatat langsung (Live).
  await c('match').insertOne({ _id: idM, id_format, mode: 'Live', tanggal_match: new Date(), status: 'Berlangsung' });
  try {
    await c('team').insertMany(tim);
  } catch (e) {
    // Tanpa transaksi multi-dokumen: batalkan manual agar tidak ada match tanpa tim.
    await c('match').deleteOne({ _id: idM });
    throw e;
  }
  return getState(idM);
}

async function getState(idMatch) {
  const match = await c('match').findOne({ _id: idMatch });
  if (!match) throw new AppError(404, 'Match tidak ditemukan.');
  const format = await c('draft_format').findOne({ _id: match.id_format });
  const teamList = await c('team').find({ id_match: idMatch }).toArray();
  const aksi = await c('v_draft_board').find({ id_match: idMatch }).sort({ turn_number: 1 }).toArray();
  const teams = {};
  teamList.forEach((t) => { teams[t.warna_aksi] = { _id: t._id, nama_tim: t.nama_tim }; });
  return {
    match, format, teams, aksi,
    terpakai: aksi.filter((a) => a.id_hero).map((a) => a.id_hero),
    langkah_berikut: format.urutan[aksi.length] || null,
    selesai_draft: aksi.length >= format.urutan.length,
  };
}

async function lakukanAksi(idMatch, body) {
  const st = await getState(idMatch);
  if (st.match.status !== 'Berlangsung') throw new AppError(409, 'Match sudah ditutup.');
  const langkah = st.langkah_berikut;
  if (!langkah) throw new AppError(409, 'Semua langkah draft sudah selesai. Lanjut ke ringkasan.');
  if (body.turn !== undefined && Number(body.turn) !== langkah.turn) {
    throw new AppError(409, 'Giliran sudah berubah. Muat ulang halaman.');
  }

  const doc = {
    _id: await idBerikut('draft_action', 'A', 5),
    id_match: idMatch,
    id_team: st.teams[langkah.sisi]._id,
    turn_number: langkah.turn,
    tipe_aksi: langkah.tipe,
    status: body.timeout ? 'Timeout' : 'Selesai',
    durasi_detik: Math.min(600, Math.max(0, Math.round(Number(body.durasi_detik) || 0))),
    waktu_aksi: new Date(),
  };

  if (!body.timeout) {
    if (!body.id_hero) throw new AppError(400, 'Pilih hero terlebih dahulu.');
    const hero = await c('hero').findOne({ _id: body.id_hero });
    if (!hero || hero.aktif === false) throw new AppError(400, 'Hero tidak ditemukan atau nonaktif.');
    doc.id_hero = hero._id;

    if (langkah.tipe === 'PICK') {
      if (!body.id_player) throw new AppError(400, 'Pilih pemain untuk pick ini.');
      if (!LANES.includes(body.lane)) throw new AppError(400, 'Pilih lane untuk pick ini.');
      const pemain = await c('player').findOne({ _id: body.id_player });
      if (!pemain) throw new AppError(400, 'Pemain tidak ditemukan.');

      // Aturan tambahan di sisi aplikasi (bukan bagian aturan skema)
      const pickLama = st.aksi.filter((a) => a.tipe_aksi === 'PICK' && a.id_hero);
      if (pickLama.some((a) => a.id_player === pemain._id)) throw new AppError(409, pemain.nickname + ' sudah memilih hero di match ini.');
      if (pickLama.some((a) => a.sisi === langkah.sisi && a.lane === body.lane)) throw new AppError(409, body.lane + ' sudah dipakai tim ' + langkah.sisi + '.');

      doc.id_player = pemain._id;
      doc.lane = body.lane;

      if (body.id_skin) {
        const skin = await c('hero_skin').findOne({ _id: body.id_skin });
        if (!skin || skin.id_hero !== hero._id) throw new AppError(422, 'Skin tidak cocok dengan hero yang dipilih.');
        const punya = await c('punya_skin').findOne({ id_player: pemain._id, id_skin: skin._id });
        if (!punya) throw new AppError(422, pemain.nickname + ' belum memiliki skin tersebut.');
        doc.id_skin = skin._id;
      }

      // Battle setup: spell dan emblem bersifat opsional, tetapi kalau diisi harus ada di koleksinya.
      if (body.id_spell) {
        if (!await c('spell').countDocuments({ _id: body.id_spell }, { limit: 1 })) throw new AppError(422, 'Battle spell tidak ditemukan.');
        doc.id_spell = body.id_spell;
      }
      if (body.id_emblem) {
        if (!await c('emblem').countDocuments({ _id: body.id_emblem }, { limit: 1 })) throw new AppError(422, 'Emblem tidak ditemukan.');
        doc.id_emblem = body.id_emblem;
      }
    }
  }

  await c('draft_action').insertOne(doc); // 11000 / 121 ditangani oleh error handler
  return getState(idMatch);
}

async function batalkanAksiTerakhir(idMatch) {
  const match = await c('match').findOne({ _id: idMatch });
  if (!match) throw new AppError(404, 'Match tidak ditemukan.');
  if (match.status !== 'Berlangsung') throw new AppError(409, 'Match sudah ditutup, langkah tidak bisa dibatalkan.');
  const t = await c('draft_action').find({ id_match: idMatch }).sort({ turn_number: -1 }).limit(1).toArray();
  if (!t.length) throw new AppError(409, 'Belum ada langkah yang bisa dibatalkan.');
  await c('draft_action').deleteOne({ _id: t[0]._id });
  return getState(idMatch);
}

async function tutupMatch(idMatch, pemenang) {
  const st = await getState(idMatch);
  if (st.match.status !== 'Berlangsung') throw new AppError(409, 'Match sudah ditutup.');
  if (!st.selesai_draft) throw new AppError(409, 'Draft belum selesai (' + st.aksi.length + ' dari ' + st.format.urutan.length + ' langkah).');
  if (pemenang && !SISI.includes(pemenang)) throw new AppError(400, 'Pemenang harus BLUE atau RED.');

  const total = await c('draft_action').aggregate([
    { $match: { id_match: idMatch } },
    { $group: { _id: null, detik: { $sum: '$durasi_detik' } } },
  ]).toArray();
  const set = { status: 'Selesai', durasi_draft_detik: total.length ? total[0].detik : 0 };
  if (pemenang) set.pemenang = pemenang;
  await c('match').updateOne({ _id: idMatch }, { $set: set });

  // Jika pemenang dicatat, perbarui statistik pemain-hero (upsert per pick).
  if (pemenang) {
    for (const a of st.aksi.filter((x) => x.tipe_aksi === 'PICK' && x.id_hero && x.id_player)) {
      await c('player_hero_stat').updateOne(
        { id_hero: a.id_hero, id_player: a.id_player },
        {
          $inc: { total_match_hero: 1, total_menang: a.sisi === pemenang ? 1 : 0 },
          $setOnInsert: { _id: await idBerikut('player_hero_stat', 'PHS', 4), mmr_hero: 1000 },
        },
        { upsert: true }
      );
    }
  }
  return getState(idMatch);
}

module.exports = { init, AppError, LANES, idBerikut, buatMatch, getState, lakukanAksi, batalkanAksiTerakhir, tutupMatch };
