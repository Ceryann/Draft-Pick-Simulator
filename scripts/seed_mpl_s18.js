'use strict';
/*
 * Mengisi data tim, roster pemain, dan turnamen MPL Indonesia Season 18 ke MongoDB.
 * Idempoten: tim, pemain, atau turnamen yang sudah ada (per pemilik) tidak digandakan.
 *
 * Pemakaian:
 *   node scripts/seed_mpl_s18.js
 *   node scripts/seed_mpl_s18.js --pemilik <username_atau_id>
 */
const { MongoClient } = require('mongodb');
const { loadEnv, samarkanUri } = require('../server/loadEnv');
const draftSvc = require('../server/draftService');
const timSvc = require('../server/timService');

loadEnv();

const URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';
const DB_NAME = process.env.DB_NAME || 'draft_pick';

const TURNAMEN = {
  nama_turnamen: 'MPL Indonesia Season 18',
  id_format: 'F03',
  tanggal_mulai: '2026-08-14',
  tanggal_selesai: '2026-11-08',
};

const ROSTER_MPL_S18 = [
  {
    nama_tim: 'ONIC',
    singkatan: 'ONIC',
    pemain: [
      { nickname: 'Lutpiii', lane_utama: 'EXP Lane' },
      { nickname: 'Kairi', lane_utama: 'Jungle' },
      { nickname: 'SANZ', lane_utama: 'Mid Lane' },
      { nickname: 'Killuaa', lane_utama: 'Mid Lane' },
      { nickname: 'Kelra', lane_utama: 'Gold Lane' },
      { nickname: 'Kiboy', lane_utama: 'Roam' },
      { nickname: 'SamueL', lane_utama: 'Roam' },
    ],
  },
  {
    nama_tim: 'Bigetron by Vitality',
    singkatan: 'BTR',
    pemain: [
      { nickname: 'Shogun', lane_utama: 'EXP Lane' },
      { nickname: 'Nnael', lane_utama: 'Jungle' },
      { nickname: 'Moreno', lane_utama: 'Mid Lane' },
      { nickname: 'EMANN', lane_utama: 'Gold Lane' },
      { nickname: 'Finn', lane_utama: 'Roam' },
      { nickname: 'Miguel', lane_utama: 'Gold Lane' },
    ],
  },
  {
    nama_tim: 'Team Liquid ID',
    singkatan: 'TLID',
    pemain: [
      { nickname: 'Aran', lane_utama: 'EXP Lane' },
      { nickname: 'Kevin', lane_utama: 'Jungle' },
      { nickname: 'Drichel', lane_utama: 'Mid Lane' },
      { nickname: 'Anaver', lane_utama: 'Mid Lane' },
      { nickname: 'Keven', lane_utama: 'Gold Lane' },
      { nickname: 'Lyoni', lane_utama: 'Roam' },
    ],
  },
  {
    nama_tim: 'NAVI',
    singkatan: 'NAVI',
    pemain: [
      { nickname: 'Karss', lane_utama: 'EXP Lane' },
      { nickname: 'Febbb', lane_utama: 'EXP Lane' },
      { nickname: 'Andoryuuu', lane_utama: 'Jungle' },
      { nickname: 'Joshua', lane_utama: 'Jungle' },
      { nickname: 'Jiizee', lane_utama: 'Mid Lane' },
      { nickname: 'Zeonn', lane_utama: 'Gold Lane' },
      { nickname: 'APHRO', lane_utama: 'Roam' },
    ],
  },
  {
    nama_tim: 'Alter Ego Esports',
    singkatan: 'AE',
    pemain: [
      { nickname: 'Nino', lane_utama: 'EXP Lane' },
      { nickname: 'Reyy', lane_utama: 'Jungle' },
      { nickname: 'Affan', lane_utama: 'Jungle' },
      { nickname: 'Dalvin', lane_utama: 'Mid Lane' },
      { nickname: 'Halim', lane_utama: 'Mid Lane' },
      { nickname: 'Dingarai', lane_utama: 'Gold Lane' },
      { nickname: 'Alexander', lane_utama: 'Roam' },
      { nickname: 'Ivann', lane_utama: 'Roam' },
    ],
  },
  {
    nama_tim: 'RRQ Hoshi',
    singkatan: 'RRQ',
    pemain: [
      { nickname: 'Joshua', lane_utama: 'EXP Lane' },
      { nickname: 'Demonkite', lane_utama: 'Jungle' },
      { nickname: 'Faviannn', lane_utama: 'Jungle' },
      { nickname: 'Hajirin', lane_utama: 'Mid Lane' },
      { nickname: 'Clayyy', lane_utama: 'Mid Lane' },
      { nickname: 'Arthur', lane_utama: 'Gold Lane' },
      { nickname: 'Habil', lane_utama: 'Gold Lane' },
      { nickname: 'Said', lane_utama: 'Roam' },
      { nickname: 'Excellent99', lane_utama: 'Roam' },
    ],
  },
  {
    nama_tim: 'EVOS',
    singkatan: 'EVOS',
    pemain: [
      { nickname: 'Rendyy', lane_utama: 'EXP Lane' },
      { nickname: 'Vell', lane_utama: 'EXP Lane' },
      { nickname: 'Alberttt', lane_utama: 'Jungle' },
      { nickname: 'Ryzaa', lane_utama: 'Mid Lane' },
      { nickname: 'Erlan', lane_utama: 'Gold Lane' },
      { nickname: 'Muezza', lane_utama: 'Roam' },
      { nickname: 'EgaTzy', lane_utama: 'Roam' },
    ],
  },
  {
    nama_tim: 'Geek Fam ID',
    singkatan: 'GEEK',
    pemain: [
      { nickname: 'MarceL', lane_utama: 'EXP Lane' },
      { nickname: 'Febriii', lane_utama: 'EXP Lane' },
      { nickname: 'Nazara', lane_utama: 'Jungle' },
      { nickname: 'Maykids', lane_utama: 'Jungle' },
      { nickname: 'Aboy', lane_utama: 'Mid Lane' },
      { nickname: 'KennzyySkie', lane_utama: 'Gold Lane' },
      { nickname: 'Frenzyy', lane_utama: 'Roam' },
    ],
  },
  {
    nama_tim: 'Dewa United Esports',
    singkatan: 'DEWA',
    pemain: [
      { nickname: 'QINN', lane_utama: 'EXP Lane' },
      { nickname: 'Hazle', lane_utama: 'Jungle' },
      { nickname: 'Octa', lane_utama: 'Mid Lane' },
      { nickname: 'Maybeee', lane_utama: 'Gold Lane' },
      { nickname: 'Itoshi Kesu', lane_utama: 'Roam' },
      { nickname: 'Shanee', lane_utama: 'Roam' },
      { nickname: 'RuL Good' },
    ],
  },
];

const rapikan = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().toLowerCase();

function bacaArgPemilik() {
  const i = process.argv.indexOf('--pemilik');
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1].trim() : null;
}

async function cariPemilik(db, target) {
  const pengguna = db.collection('pengguna');
  if (target) {
    const u = await pengguna.findOne({ $or: [{ _id: target }, { username: target.toLowerCase() }] });
    if (!u) throw new Error('Pengguna "' + target + '" tidak ditemukan.');
    return u;
  }
  const admin = await pengguna.find({ peran: 'admin', aktif: true }).sort({ _id: 1 }).limit(1).toArray();
  if (!admin.length) throw new Error('Belum ada akun admin di koleksi pengguna. Buka aplikasi dan buat akun admin lebih dulu.');
  return admin[0];
}

async function main() {
  const client = new MongoClient(URI);
  await client.connect();
  try {
    const db = client.db(DB_NAME);
    draftSvc.init(db);
    timSvc.init(db);

    const pemilik = await cariPemilik(db, bacaArgPemilik());
    console.log('Server   : ' + samarkanUri(URI) + ' (database: ' + DB_NAME + ')');
    console.log('Pemilik  : ' + pemilik.username + ' (' + pemilik._id + ')');

    const trnAda = (await timSvc.daftarTurnamen(pemilik._id))
      .find((t) => rapikan(t.nama_turnamen) === rapikan(TURNAMEN.nama_turnamen));
    if (trnAda) {
      console.log('Turnamen : ' + trnAda.nama_turnamen + ' (sudah ada: ' + trnAda._id + ')');
    } else {
      const trnBaru = await timSvc.buatTurnamen(TURNAMEN, pemilik._id);
      console.log('Turnamen : ' + trnBaru.nama_turnamen + ' (dibuat: ' + trnBaru._id + ')');
    }

    const timAda = await timSvc.daftarTim(pemilik._id);
    let timBaruCount = 0;
    let pemainBaruCount = 0;
    let pemainLewatCount = 0;

    for (const entri of ROSTER_MPL_S18) {
      let tim = timAda.find((t) => rapikan(t.nama_tim) === rapikan(entri.nama_tim));
      if (!tim) {
        tim = await timSvc.buatTim({ nama_tim: entri.nama_tim, singkatan: entri.singkatan }, pemilik._id);
        timBaruCount += 1;
        console.log('+ Tim ' + tim.nama_tim + ' (' + tim._id + ')');
      } else {
        console.log('= Tim ' + tim.nama_tim + ' (' + tim._id + ', sudah ada)');
      }

      const { pemain } = await timSvc.ambilTim(tim._id);
      const sudah = new Set(pemain.map((p) => rapikan(p.nickname)));
      for (const p of entri.pemain) {
        if (sudah.has(rapikan(p.nickname))) {
          pemainLewatCount += 1;
          continue;
        }
        const dibuat = await timSvc.tambahPemain(tim._id, p);
        sudah.add(rapikan(dibuat.nickname));
        pemainBaruCount += 1;
      }
    }

    console.log('Selesai  : ' + timBaruCount + ' tim baru, ' + pemainBaruCount + ' pemain baru ditambahkan (' + pemainLewatCount + ' dilewati).');
  } finally {
    await client.close();
  }
}

main().catch((e) => {
  console.error('Gagal:', e.message);
  process.exit(1);
});
