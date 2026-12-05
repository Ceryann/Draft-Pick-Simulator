'use strict';
/*
 * Turnamen, tim permanen (tim_master), dan roster pemain.
 * Aturan nama kembar ditegakkan oleh unique index (uq_tim_nama, uq_turnamen_nama,
 * uq_player_tim_nickname); pemeriksaan di sini hanya untuk pesan galat yang ramah.
 */

const { AppError, LANES, idBerikut, parseTanggal } = require('./draftService');

let db;
const init = (d) => { db = d; };
const c = (nama) => db.collection(nama);

const MAKS_NICKNAME = 30;
const MAKS_TEMPEL = 50; // batas pemain sekali tempel

// ---------------------------------------------------------------------
// Pembantu teks
// ---------------------------------------------------------------------
const rapikan = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const kunci = (s) => rapikan(s).toLowerCase();
const huruf = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const panjang = (s) => [...s].length;
const urut = (daftar, field) => daftar.slice().sort((a, b) => String(a[field]).localeCompare(String(b[field]), 'id', { sensitivity: 'base' }));
const adaIsi = (o) => Object.keys(o).length > 0;
const benar = (v) => v === true || v === 'true';

function teksWajib(v, nama, maks) {
  const t = rapikan(v);
  if (!t) throw new AppError(400, nama + ' wajib diisi.');
  if (panjang(t) > maks) throw new AppError(400, nama + ' maksimal ' + maks + ' karakter.');
  return t;
}
function teksOpsional(v, nama, maks) {
  const t = rapikan(v);
  if (!t) return null;
  if (panjang(t) > maks) throw new AppError(400, nama + ' maksimal ' + maks + ' karakter.');
  return t;
}

// ---------------------------------------------------------------------
// Lane: nama resmi dan sebutan singkat yang lazim ("jg", "gold", dst.)
// ---------------------------------------------------------------------
const PETA_LANE = (() => {
  const m = {};
  LANES.forEach((l) => { m[huruf(l)] = l; });
  Object.assign(m, { exp: 'EXP Lane', jungler: 'Jungle', jg: 'Jungle', mid: 'Mid Lane', gold: 'Gold Lane', roamer: 'Roam' });
  return m;
})();
const kenaliLane = (v) => PETA_LANE[huruf(v)] || null;

function laneOpsional(v) {
  if (v === undefined || v === null || rapikan(v) === '') return null;
  const l = kenaliLane(v);
  if (!l) throw new AppError(400, 'Lane "' + rapikan(v) + '" tidak dikenal (' + LANES.join(', ') + ').');
  return l;
}

// ---------------------------------------------------------------------
// Penguraian daftar pemain yang ditempel (murni, tanpa database)
// Satu pemain per baris: "nickname" atau "nickname, lane" (pemisah koma, titik koma, tab, atau |).
// ---------------------------------------------------------------------
function parseRoster(teks) {
  const hasil = { pemain: [], galat: [] };
  const terlihat = new Set();
  let pertama = true;

  String(teks ?? '').split(/\r?\n/).forEach((mentah, i) => {
    const no = i + 1;
    const t = mentah.trim();
    if (!t) return;
    const kolom = t.split(/[\t,;|]/).map(rapikan);
    while (kolom.length > 1 && kolom[kolom.length - 1] === '') kolom.pop();

    // Baris judul dari spreadsheet ("nickname, lane") dilewati tanpa dianggap galat
    if (pertama) {
      pertama = false;
      if (kolom.length >= 2 && ['nickname', 'nama', 'pemain', 'player', 'ign'].includes(huruf(kolom[0]))
        && ['lane', 'laneutama', 'role', 'posisi'].includes(huruf(kolom[1]))) return;
    }

    const tolak = (alasan) => hasil.galat.push({ no, teks: t, alasan });
    const nickname = kolom[0];
    if (!nickname) return tolak('Nickname kosong.');
    if (panjang(nickname) > MAKS_NICKNAME) return tolak('Nickname maksimal ' + MAKS_NICKNAME + ' karakter.');
    if (kolom.length > 2) return tolak('Terlalu banyak kolom. Tulis satu pemain per baris: nickname, lane.');

    let lane = null;
    if (kolom[1]) {
      lane = kenaliLane(kolom[1]);
      if (!lane) return tolak('Lane "' + kolom[1] + '" tidak dikenal (' + LANES.join(', ') + ').');
    }
    if (terlihat.has(kunci(nickname))) return tolak('Nickname kembar dalam daftar yang ditempel.');
    if (hasil.pemain.length >= MAKS_TEMPEL) return tolak('Melebihi batas ' + MAKS_TEMPEL + ' pemain sekali tempel.');

    terlihat.add(kunci(nickname));
    const p = { no, nickname };
    if (lane) p.lane_utama = lane;
    hasil.pemain.push(p);
  });
  return hasil;
}

// ---------------------------------------------------------------------
// Pembantu database
// ---------------------------------------------------------------------
async function cekKembar(koleksi, field, nilai, pesan, { kecuali, filter } = {}) {
  const ada = await c(koleksi).find(filter || {}, { projection: { [field]: 1 } }).toArray();
  if (ada.some((d) => d._id !== kecuali && kunci(d[field]) === kunci(nilai))) throw new AppError(409, pesan);
}

async function pemainDipakai(ids) {
  for (const [koleksi, field] of [['draft_action', 'id_player'], ['player_hero_stat', 'id_player'], ['punya_skin', 'id_player']]) {
    if (await c(koleksi).countDocuments({ [field]: { $in: ids } }, { limit: 1 })) return true;
  }
  return false;
}

async function ubah(koleksi, id, set, unset) {
  const update = {};
  if (adaIsi(set)) update.$set = set;
  if (adaIsi(unset)) update.$unset = unset;
  if (!adaIsi(update)) return;
  await c(koleksi).updateOne({ _id: id }, update);
}

// ---------------------------------------------------------------------
// Tim permanen
// ---------------------------------------------------------------------
async function timAda(id) {
  const t = await c('tim_master').findOne({ _id: id });
  if (!t) throw new AppError(404, 'Tim tidak ditemukan.');
  return t;
}
async function timUntukRoster(id) {
  const t = await timAda(id);
  if (t.aktif === false) throw new AppError(409, 'Tim ini nonaktif. Aktifkan dulu sebelum mengubah roster.');
  return t;
}

// `pemilik` (tahap 5): id pengguna pemilik; kosong = semua tim (admin).
const saringPemilik = (pemilik) => (pemilik ? { id_pemilik: pemilik } : {});

async function daftarTim(pemilik) {
  const [tim, hitung] = await Promise.all([
    c('tim_master').find(saringPemilik(pemilik)).toArray(),
    c('player').aggregate([
      { $match: { id_tim: { $type: 'string' }, aktif: { $ne: false } } },
      { $group: { _id: '$id_tim', n: { $sum: 1 } } },
    ]).toArray(),
  ]);
  const n = new Map(hitung.map((x) => [x._id, x.n]));
  return urut(tim.map((t) => Object.assign({}, t, { jumlah_pemain: n.get(t._id) || 0 })), 'nama_tim');
}

async function ambilTim(id) {
  const tim = await timAda(id);
  const pemain = urut(await c('player').find({ id_tim: id }).toArray(), 'nickname');
  return { tim, pemain };
}

async function buatTim(body, pemilik) {
  const nama = teksWajib(body.nama_tim, 'Nama tim', 40);
  const singkatan = teksOpsional(body.singkatan, 'Singkatan', 10);
  // Nama tim unik per pemilik: dua analis boleh sama-sama punya "ONIC".
  await cekKembar('tim_master', 'nama_tim', nama, 'Tim "' + nama + '" sudah ada.', { filter: saringPemilik(pemilik) });
  const doc = { _id: await idBerikut('tim_master', 'TIM', 3), nama_tim: nama, aktif: true };
  if (pemilik) doc.id_pemilik = pemilik;
  if (singkatan) doc.singkatan = singkatan;
  await c('tim_master').insertOne(doc);
  return doc;
}

async function ubahTim(id, body) {
  const lama = await timAda(id);
  const set = {}, unset = {};
  if (body.nama_tim !== undefined) {
    set.nama_tim = teksWajib(body.nama_tim, 'Nama tim', 40);
    await cekKembar('tim_master', 'nama_tim', set.nama_tim, 'Tim "' + set.nama_tim + '" sudah ada.', { kecuali: id, filter: saringPemilik(lama.id_pemilik) });
  }
  if (body.singkatan !== undefined) {
    const s = teksOpsional(body.singkatan, 'Singkatan', 10);
    if (s) set.singkatan = s; else unset.singkatan = '';
  }
  if (body.aktif !== undefined) set.aktif = benar(body.aktif);
  await ubah('tim_master', id, set, unset);
  return c('tim_master').findOne({ _id: id });
}

async function hapusTim(id) {
  await timAda(id);
  const ids = (await c('player').find({ id_tim: id }, { projection: { _id: 1 } }).toArray()).map((p) => p._id);
  const punyaMatch = await c('team').countDocuments({ id_tim_master: id }, { limit: 1 });
  if (punyaMatch || (ids.length && await pemainDipakai(ids))) {
    await c('tim_master').updateOne({ _id: id }, { $set: { aktif: false } });
    return { dinonaktifkan: true, pesan: 'Tim ini sudah punya riwayat match atau statistik, jadi dinonaktifkan (tidak dihapus).' };
  }
  // Tanpa transaksi: hapus roster dulu agar tidak ada pemain yatim.
  if (ids.length) await c('player').deleteMany({ id_tim: id });
  await c('tim_master').deleteOne({ _id: id });
  return { dihapus: true };
}

// ---------------------------------------------------------------------
// Roster
// ---------------------------------------------------------------------
async function tambahPemain(idTim, body) {
  await timUntukRoster(idTim);
  const nickname = teksWajib(body.nickname, 'Nickname', MAKS_NICKNAME);
  const lane = laneOpsional(body.lane_utama);
  await cekKembar('player', 'nickname', nickname, 'Nickname "' + nickname + '" sudah ada di tim ini.', { filter: { id_tim: idTim } });
  const doc = { _id: await idBerikut('player', 'P', 4), nickname, id_tim: idTim, aktif: true };
  if (lane) doc.lane_utama = lane;
  await c('player').insertOne(doc);
  return doc;
}

async function tempelPemain(idTim, teks) {
  await timUntukRoster(idTim);
  if (!rapikan(teks)) throw new AppError(400, 'Tempel dulu daftar pemain (satu pemain per baris).');

  const { pemain, galat } = parseRoster(teks);
  const dilewati = galat.map((g) => ({ no: g.no, nickname: g.teks, alasan: g.alasan }));

  const ada = await c('player').find({ id_tim: idTim }, { projection: { nickname: 1, aktif: 1 } }).toArray();
  const sudah = new Map(ada.map((p) => [kunci(p.nickname), p]));
  const baru = [];
  pemain.forEach((p) => {
    const lama = sudah.get(kunci(p.nickname));
    if (!lama) return baru.push(p);
    dilewati.push({ no: p.no, nickname: p.nickname, alasan: lama.aktif === false ? 'Sudah ada di roster (nonaktif). Aktifkan lewat tabel roster.' : 'Sudah ada di roster.' });
  });

  const ditambah = [];
  if (baru.length) {
    const awal = parseInt((await idBerikut('player', 'P', 4)).slice(1), 10);
    const docs = baru.map((p, i) => {
      const d = { _id: 'P' + String(awal + i).padStart(4, '0'), nickname: p.nickname, id_tim: idTim, aktif: true };
      if (p.lane_utama) d.lane_utama = p.lane_utama;
      return d;
    });
    const gagal = new Map();
    try {
      await c('player').insertMany(docs, { ordered: false });
    } catch (e) {
      // ordered:false tetap memasukkan yang lolos; baris yang ditolak ada di writeErrors.
      const we = [].concat((e && e.writeErrors) || []);
      if (!we.length) throw e;
      we.forEach((w) => gagal.set(w.index, w.code === 11000 ? 'Nickname sudah ada di tim ini.' : 'Ditolak oleh validator skema MongoDB.'));
    }
    docs.forEach((d, i) => {
      if (gagal.has(i)) dilewati.push({ no: baru[i].no, nickname: baru[i].nickname, alasan: gagal.get(i) });
      else ditambah.push(d);
    });
  }
  dilewati.sort((a, b) => a.no - b.no);
  return { ditambah, dilewati };
}

async function ubahPemain(id, body) {
  const p = await c('player').findOne({ _id: id });
  if (!p) throw new AppError(404, 'Pemain tidak ditemukan.');
  const set = {}, unset = {};
  if (body.nickname !== undefined) {
    set.nickname = teksWajib(body.nickname, 'Nickname', MAKS_NICKNAME);
    await cekKembar('player', 'nickname', set.nickname, 'Nickname "' + set.nickname + '" sudah ada di tim ini.', { kecuali: id, filter: p.id_tim ? { id_tim: p.id_tim } : { _id: id } });
  }
  if (body.lane_utama !== undefined) {
    const l = laneOpsional(body.lane_utama);
    if (l) set.lane_utama = l; else unset.lane_utama = '';
  }
  if (body.aktif !== undefined) set.aktif = benar(body.aktif);
  await ubah('player', id, set, unset);
  return c('player').findOne({ _id: id });
}

async function hapusPemain(id) {
  if (!await c('player').countDocuments({ _id: id }, { limit: 1 })) throw new AppError(404, 'Pemain tidak ditemukan.');
  if (await pemainDipakai([id])) {
    await c('player').updateOne({ _id: id }, { $set: { aktif: false } });
    return { dinonaktifkan: true, pesan: 'Pemain ini sudah tercatat di draft atau statistik, jadi dinonaktifkan (tidak dihapus).' };
  }
  await c('player').deleteOne({ _id: id });
  return { dihapus: true };
}

// ---------------------------------------------------------------------
// Skin milik pemain (punya_skin). Pick hanya boleh memakai skin yang dimiliki pemainnya (F13, dicek
// di draftService); fungsi ini satu-satunya jalan mengisi dan mengurangi kepemilikan itu.
// Pasangan pemain-skin dijaga unik oleh uq_punya_skin; pemeriksaan di sini untuk pesan yang ramah.
// ---------------------------------------------------------------------
async function tambahSkinPemain(idPemain, idSkin) {
  if (!idSkin) throw new AppError(400, 'Pilih skin yang akan ditambahkan.');
  const [pemain, skin] = await Promise.all([c('player').findOne({ _id: idPemain }), c('hero_skin').findOne({ _id: String(idSkin) })]);
  if (!pemain) throw new AppError(404, 'Pemain tidak ditemukan.');
  if (!skin) throw new AppError(404, 'Skin tidak ditemukan.');
  if (await c('punya_skin').findOne({ id_player: idPemain, id_skin: skin._id })) throw new AppError(409, pemain.nickname + ' sudah memiliki skin ' + skin.nama_skin + '.');
  await c('punya_skin').insertOne({ id_player: idPemain, id_skin: skin._id });
  return { id_player: idPemain, id_skin: skin._id, nama_skin: skin.nama_skin };
}

// Mencabut kepemilikan tidak mengubah draft lama: draft_action menyimpan id_skin yang dipakai saat itu.
async function cabutSkinPemain(idPemain, idSkin) {
  const r = await c('punya_skin').deleteOne({ id_player: idPemain, id_skin: idSkin });
  if (!r.deletedCount) throw new AppError(404, 'Pemain tidak memiliki skin tersebut.');
  return { dicabut: true };
}

// ---------------------------------------------------------------------
// Turnamen
// ---------------------------------------------------------------------
// Tanggal "YYYY-MM-DD" (zona Asia/Jakarta). Tanggal yang tidak ada (mis. 31 Februari) ditolak.
function tanggalOpsional(v, nama) {
  if (v === undefined || v === null || v === '') return null;
  return parseTanggal(v, nama);
}

async function formatOpsional(v) {
  if (v === undefined || v === null || v === '') return null;
  if (!await c('draft_format').countDocuments({ _id: v }, { limit: 1 })) throw new AppError(400, 'Format pertandingan tidak ditemukan.');
  return v;
}

function cekUrutanTanggal(t) {
  if (t.tanggal_mulai && t.tanggal_selesai && t.tanggal_selesai < t.tanggal_mulai) {
    throw new AppError(400, 'Tanggal selesai tidak boleh sebelum tanggal mulai.');
  }
}

async function turnamenAda(id) {
  const t = await c('turnamen').findOne({ _id: id });
  if (!t) throw new AppError(404, 'Turnamen tidak ditemukan.');
  return t;
}

async function daftarTurnamen(pemilik) {
  const [daftar, hitung] = await Promise.all([
    c('turnamen').find(saringPemilik(pemilik)).toArray(),
    c('match').aggregate([
      { $match: { id_turnamen: { $type: 'string' } } },
      { $group: { _id: '$id_turnamen', n: { $sum: 1 } } },
    ]).toArray(),
  ]);
  const n = new Map(hitung.map((x) => [x._id, x.n]));
  return urut(daftar.map((t) => Object.assign({}, t, { jumlah_match: n.get(t._id) || 0 })), 'nama_turnamen');
}

async function buatTurnamen(body, pemilik) {
  const nama = teksWajib(body.nama_turnamen, 'Nama turnamen', 80);
  const doc = { _id: await idBerikut('turnamen', 'TRN', 3), nama_turnamen: nama, aktif: true };
  if (pemilik) doc.id_pemilik = pemilik;
  const idFormat = await formatOpsional(body.id_format);
  if (idFormat) doc.id_format = idFormat;
  const mulai = tanggalOpsional(body.tanggal_mulai, 'Tanggal mulai');
  const selesai = tanggalOpsional(body.tanggal_selesai, 'Tanggal selesai');
  if (mulai) doc.tanggal_mulai = mulai;
  if (selesai) doc.tanggal_selesai = selesai;
  cekUrutanTanggal(doc);
  await cekKembar('turnamen', 'nama_turnamen', nama, 'Turnamen "' + nama + '" sudah ada.', { filter: saringPemilik(pemilik) });
  await c('turnamen').insertOne(doc);
  return doc;
}

async function ubahTurnamen(id, body) {
  const lama = await turnamenAda(id);
  const set = {}, unset = {};
  const atur = (field, nilai) => { if (nilai === null) unset[field] = ''; else set[field] = nilai; };
  if (body.nama_turnamen !== undefined) {
    set.nama_turnamen = teksWajib(body.nama_turnamen, 'Nama turnamen', 80);
    await cekKembar('turnamen', 'nama_turnamen', set.nama_turnamen, 'Turnamen "' + set.nama_turnamen + '" sudah ada.', { kecuali: id, filter: saringPemilik(lama.id_pemilik) });
  }
  if (body.id_format !== undefined) atur('id_format', await formatOpsional(body.id_format));
  if (body.tanggal_mulai !== undefined) atur('tanggal_mulai', tanggalOpsional(body.tanggal_mulai, 'Tanggal mulai'));
  if (body.tanggal_selesai !== undefined) atur('tanggal_selesai', tanggalOpsional(body.tanggal_selesai, 'Tanggal selesai'));
  if (body.aktif !== undefined) set.aktif = benar(body.aktif);

  const akhir = Object.assign({}, lama, set);
  Object.keys(unset).forEach((f) => delete akhir[f]);
  cekUrutanTanggal(akhir);
  await ubah('turnamen', id, set, unset);
  return c('turnamen').findOne({ _id: id });
}

async function hapusTurnamen(id) {
  await turnamenAda(id);
  if (await c('match').countDocuments({ id_turnamen: id }, { limit: 1 })) {
    await c('turnamen').updateOne({ _id: id }, { $set: { aktif: false } });
    return { dinonaktifkan: true, pesan: 'Turnamen ini sudah punya match, jadi dinonaktifkan (tidak dihapus).' };
  }
  await c('turnamen').deleteOne({ _id: id });
  return { dihapus: true };
}

module.exports = {
  init, parseRoster, kenaliLane,
  daftarTim, ambilTim, buatTim, ubahTim, hapusTim,
  tambahPemain, tempelPemain, ubahPemain, hapusPemain, tambahSkinPemain, cabutSkinPemain,
  daftarTurnamen, buatTurnamen, ubahTurnamen, hapusTurnamen,
};
