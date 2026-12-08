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
const { TURNAMEN, ROSTER_MPL_S18 } = require('../server/mplS18Data');

loadEnv();

const URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';
const DB_NAME = process.env.DB_NAME || 'draft_pick';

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
