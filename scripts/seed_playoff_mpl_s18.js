'use strict';
/*
 * Mengisi seluruh pertandingan Playoff MPL Indonesia Season 18 (selain Grand Final, total 34 game):
 *   - Round 1 (4 Nov 2026, Bo5): Alter Ego 3-1 ONIC, Bigetron by Vitality 3-2 EVOS
 *   - Upper Bracket Semifinals (5 Nov 2026, Bo5): NAVI 3-1 Alter Ego, Team Liquid ID 3-1 Bigetron
 *   - Lower Bracket Semifinals (6 Nov 2026, Bo5): Alter Ego 2-3 Bigetron
 *   - Upper Bracket Finals (6 Nov 2026, Bo5): NAVI 3-2 Team Liquid ID
 *   - Lower Bracket Finals (7 Nov 2026, Bo7): Team Liquid ID 3-4 Bigetron
 *
 * Setiap game berisi sisi Blue/Red, 5 ban & 5 pick per sisi, pemain, lane, dan pemenang.
 * Untuk Grand Final (Bo7), gunakan: node scripts/seed_final_mpl_s18.js
 *
 * Prasyarat: tim dan roster sudah ada (node scripts/seed_mpl_s18.js).
 *
 * Pemakaian:
 *   node scripts/seed_playoff_mpl_s18.js
 *   node scripts/seed_playoff_mpl_s18.js --pemilik <username_atau_id>
 *   node scripts/seed_playoff_mpl_s18.js --pemilik <username_atau_id> --timpa
 */
const { MongoClient } = require('mongodb');
const { loadEnv, samarkanUri } = require('../server/loadEnv');
const draftSvc = require('../server/draftService');
const timSvc = require('../server/timService');
const { NAMA_TURNAMEN, PEMAIN_TIM, SERI_PLAYOFF } = require('../server/mplS18Data');

loadEnv();

const URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';
const DB_NAME = process.env.DB_NAME || 'draft_pick';

const rapikan = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().toLowerCase();

function bacaArgPemilik() {
  const i = process.argv.indexOf('--pemilik');
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1].trim() : null;
}

const adaFlagTimpa = () => process.argv.includes('--timpa');

async function cariPemilik(db, target) {
  const pengguna = db.collection('pengguna');
  if (target) {
    const u = await pengguna.findOne({ $or: [{ _id: target }, { username: target.toLowerCase() }] });
    if (!u) throw new Error('Pengguna "' + target + '" tidak ditemukan.');
    return u;
  }
  const admin = await pengguna.find({ peran: 'admin', aktif: true }).sort({ _id: 1 }).limit(1).toArray();
  if (!admin.length) throw new Error('Belum ada akun admin di koleksi pengguna.');
  return admin[0];
}

async function hanyaTimeout(db, idMatch) {
  const aksi = await db.collection('draft_action').find({ id_match: idMatch }).toArray();
  return aksi.length > 0 && aksi.every((a) => a.status === 'Timeout' && !a.id_hero);
}

async function cariMatchSeri(db, idPemilik, idTurnamen, tahap, gameKe, idTimA, idTimB) {
  const kandidat = await db.collection('match').find({
    id_pemilik: idPemilik,
    id_turnamen: idTurnamen,
    tahap,
    game_ke: gameKe,
  }).toArray();
  for (const m of kandidat) {
    const teams = await db.collection('team').find({ id_match: m._id }).toArray();
    const ids = new Set(teams.map((t) => t.id_tim_master));
    if (ids.size === 2 && ids.has(idTimA) && ids.has(idTimB)) return m;
  }
  return null;
}

async function main() {
  const client = new MongoClient(URI);
  await client.connect();
  try {
    const db = client.db(DB_NAME);
    draftSvc.init(db);
    timSvc.init(db);

    const pemilik = await cariPemilik(db, bacaArgPemilik());
    const timpa = adaFlagTimpa();
    console.log('Server   : ' + samarkanUri(URI) + ' (database: ' + DB_NAME + ')');
    console.log('Pemilik  : ' + pemilik.username + ' (' + pemilik._id + ')');

    const trn = (await timSvc.daftarTurnamen(pemilik._id))
      .find((t) => rapikan(t.nama_turnamen) === rapikan(NAMA_TURNAMEN));
    if (!trn) throw new Error('Turnamen "' + NAMA_TURNAMEN + '" tidak ditemukan. Jalankan dulu: node scripts/seed_mpl_s18.js');

    const semuaTim = await timSvc.daftarTim(pemilik._id);
    const timMap = new Map(semuaTim.map((t) => [rapikan(t.nama_tim), t]));
    const ambilTim = (nama) => {
      const t = timMap.get(rapikan(nama));
      if (!t) throw new Error('Tim "' + nama + '" tidak ditemukan. Jalankan dulu: node scripts/seed_mpl_s18.js');
      return t;
    };

    const petaPemainTim = new Map();
    for (const namaTim of Object.keys(PEMAIN_TIM)) {
      const t = ambilTim(namaTim);
      const { pemain } = await timSvc.ambilTim(t._id);
      petaPemainTim.set(rapikan(namaTim), new Map(pemain.map((p) => [rapikan(p.nickname), p._id])));
    }

    const heroes = await db.collection('hero').find().toArray();
    const heroMap = new Map(heroes.map((h) => [rapikan(h.nama_hero), h._id]));
    const idHero = (nama) => {
      const id = heroMap.get(rapikan(nama));
      if (!id) throw new Error('Hero "' + nama + '" tidak ditemukan di database.');
      return id;
    };

    const format = await db.collection('draft_format').findOne({ _id: 'F03' });
    if (!format) throw new Error('Format F03 tidak ditemukan.');

    // Fase 1: cek semua seri dan hapus match placeholder Timeout (atau semua jika --timpa).
    const rencana = [];
    for (const seri of SERI_PLAYOFF) {
      const timA = ambilTim(seri.timA);
      const timB = ambilTim(seri.timB);
      let idSeri = null;
      const itemSeri = [];

      for (const g of seri.games) {
        const sudahAda = await cariMatchSeri(db, pemilik._id, trn._id, seri.tahap, g.game_ke, timA._id, timB._id);
        if (!sudahAda) {
          itemSeri.push({ g, aksi: 'buat' });
          continue;
        }
        const ganti = timpa || (await hanyaTimeout(db, sudahAda._id));
        if (ganti) {
          await draftSvc.hapusRiwayat(sudahAda._id);
          itemSeri.push({ g, aksi: 'perbarui' });
        } else {
          if (!idSeri && sudahAda.id_seri) idSeri = sudahAda.id_seri;
          itemSeri.push({ g, aksi: 'lewat', id: sudahAda._id });
        }
      }
      rencana.push({ seri, idSeri, itemSeri });
    }

    let dibuat = 0;
    let diperbarui = 0;
    let dilewati = 0;

    // Fase 2: isi ulang atau buat match baru dengan data pick dan ban lengkap.
    for (const r of rencana) {
      const { seri, itemSeri } = r;
      let idSeri = r.idSeri;

      for (const item of itemSeri) {
        const { g, aksi } = item;
        if (aksi === 'lewat') {
          console.log('= ' + seri.tahap + ' Game ' + g.game_ke + ' (' + item.id + ', sudah ada)');
          dilewati += 1;
          continue;
        }

        const timBiru = ambilTim(g.blue);
        const timMerah = ambilTim(g.red);
        const pemainSisi = {
          BLUE: PEMAIN_TIM[g.blue],
          RED: PEMAIN_TIM[g.red],
        };
        const idPemainSisi = {
          BLUE: petaPemainTim.get(rapikan(g.blue)),
          RED: petaPemainTim.get(rapikan(g.red)),
        };

        const stAwal = await draftSvc.buatMatch({
          id_tim_biru: timBiru._id,
          id_tim_merah: timMerah._id,
          id_turnamen: trn._id,
          tahap: seri.tahap,
          bo: !idSeri ? seri.bo : undefined,
          game_ke: g.game_ke,
          id_format: 'F03',
          tanggal_match: seri.tanggal,
        }, pemilik._id);
        const idMatch = stAwal.match._id;
        if (!idSeri) idSeri = stAwal.match.id_seri;
        else await db.collection('match').updateOne({ _id: idMatch }, { $set: { id_seri: idSeri, bo: seri.bo } });

        const idxBan = { BLUE: 0, RED: 0 };
        const idxPick = { BLUE: 0, RED: 0 };

        for (const u of format.urutan) {
          if (u.tipe === 'BAN') {
            const heroNama = g.bans[u.sisi][idxBan[u.sisi]++];
            if (!heroNama) {
              await draftSvc.lakukanAksi(idMatch, { turn: u.turn, timeout: true });
            } else {
              await draftSvc.lakukanAksi(idMatch, { turn: u.turn, id_hero: idHero(heroNama) });
            }
          } else {
            const pick = g.picks[u.sisi][idxPick[u.sisi]++];
            const nick = pemainSisi[u.sisi][pick.lane];
            const idPlayer = idPemainSisi[u.sisi].get(rapikan(nick));
            if (!idPlayer) throw new Error('Pemain "' + nick + '" tidak ditemukan di tim ' + u.sisi);
            await draftSvc.lakukanAksi(idMatch, {
              turn: u.turn,
              id_hero: idHero(pick.hero),
              id_player: idPlayer,
              lane: pick.lane,
            });
          }
        }

        await draftSvc.tutupMatch(idMatch, g.pemenang);
        const pemenangNama = g.pemenang === 'BLUE' ? g.blue : g.red;
        const tanda = aksi === 'perbarui' ? '~' : '+';
        console.log(tanda + ' ' + seri.tahap + ' Game ' + g.game_ke + ' (' + idMatch + '): ' + g.blue + ' [BLUE] vs ' + g.red + ' [RED] -> Menang: ' + pemenangNama);
        if (aksi === 'perbarui') diperbarui += 1;
        else dibuat += 1;
      }
    }

    console.log('Selesai  : ' + dibuat + ' match ditambahkan, ' + diperbarui + ' match diperbarui, ' + dilewati + ' dilewati.');
  } finally {
    await client.close();
  }
}

main().catch((e) => {
  console.error('Gagal:', e.message);
  process.exit(1);
});
