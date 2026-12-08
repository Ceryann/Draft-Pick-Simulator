'use strict';
/*
 * Mengisi data pertandingan Grand Final MPL Indonesia Season 18 (7 game Bo7):
 * Bigetron by Vitality (4) vs NAVI (3), 8 November 2026.
 * Idempoten: game dengan (id_turnamen, tahap="Grand Final", game_ke) yang sudah ada dilewati.
 *
 * Prasyarat: tim dan roster sudah ada (node scripts/seed_mpl_s18.js).
 *
 * Pemakaian:
 *   node scripts/seed_final_mpl_s18.js
 *   node scripts/seed_final_mpl_s18.js --pemilik <username_atau_id>
 */
const { MongoClient } = require('mongodb');
const { loadEnv, samarkanUri } = require('../server/loadEnv');
const draftSvc = require('../server/draftService');
const timSvc = require('../server/timService');

loadEnv();

const URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';
const DB_NAME = process.env.DB_NAME || 'draft_pick';
const TANGGAL_FINAL = '2026-11-08';
const TAHAP = 'Grand Final';
const NAMA_TURNAMEN = 'MPL Indonesia Season 18';

// Pemetaan pemain per lane untuk kedua finalis
const PEMAIN_BTR = {
  'EXP Lane': 'Shogun',
  Jungle: 'Nnael',
  'Mid Lane': 'Moreno',
  'Gold Lane': 'EMANN',
  Roam: 'Finn',
};
const PEMAIN_NAVI = {
  'EXP Lane': 'Karss',
  Jungle: 'Joshua',
  'Mid Lane': 'Jiizee',
  'Gold Lane': 'Zeonn',
  Roam: 'APHRO',
};

// Urutan ban/pick mengikuti daftar hero per sisi untuk format F03 (5 ban & 5 pick per sisi).
const GAMES = [
  {
    game_ke: 1,
    blue: 'Bigetron by Vitality',
    red: 'NAVI',
    pemenang: 'BLUE',
    bans: {
      BLUE: ['Kalea', 'Marcel', 'Zhuxin', 'Hirara', 'Valir'],
      RED: ['Masha', 'Fanny', 'Esmeralda', 'Alice', 'Yu Zhong'],
    },
    picks: {
      BLUE: [
        { hero: 'Sora', lane: 'EXP Lane' },
        { hero: 'Nolan', lane: 'Jungle' },
        { hero: 'Selena', lane: 'Mid Lane' },
        { hero: 'Freya', lane: 'Gold Lane' },
        { hero: 'Gloo', lane: 'Roam' },
      ],
      RED: [
        { hero: 'Phoveus', lane: 'EXP Lane' },
        { hero: 'Lancelot', lane: 'Jungle' },
        { hero: 'Kimmy', lane: 'Mid Lane' },
        { hero: 'Paquito', lane: 'Gold Lane' },
        { hero: 'Atlas', lane: 'Roam' },
      ],
    },
  },
  {
    game_ke: 2,
    blue: 'NAVI',
    red: 'Bigetron by Vitality',
    pemenang: 'BLUE',
    bans: {
      BLUE: ['Fanny', 'Esmeralda', 'Nolan', 'Chou', 'Cici'],
      RED: ['Marcel', 'Kalea', 'Masha', 'Alice', 'Uranus'],
    },
    picks: {
      BLUE: [
        { hero: 'Belerick', lane: 'EXP Lane' },
        { hero: 'Paquito', lane: 'Jungle' },
        { hero: 'Lylia', lane: 'Mid Lane' },
        { hero: 'Freya', lane: 'Gold Lane' },
        { hero: 'Carmilla', lane: 'Roam' },
      ],
      RED: [
        { hero: 'Phoveus', lane: 'EXP Lane' },
        { hero: 'Hirara', lane: 'Jungle' },
        { hero: 'Zhuxin', lane: 'Mid Lane' },
        { hero: 'Brody', lane: 'Gold Lane' },
        { hero: 'Atlas', lane: 'Roam' },
      ],
    },
  },
  {
    game_ke: 3,
    blue: 'Bigetron by Vitality',
    red: 'NAVI',
    pemenang: 'BLUE',
    bans: {
      BLUE: ['Kalea', 'Marcel', 'Paquito', 'Phoveus', 'Alice'],
      RED: ['Masha', 'Fanny', 'Nolan', 'Harley', 'Lesley'],
    },
    picks: {
      BLUE: [
        { hero: 'Yu Zhong', lane: 'EXP Lane' },
        { hero: 'Aulus', lane: 'Jungle' },
        { hero: 'Yve', lane: 'Mid Lane' },
        { hero: 'Freya', lane: 'Gold Lane' },
        { hero: 'Atlas', lane: 'Roam' },
      ],
      RED: [
        { hero: 'Sora', lane: 'EXP Lane' },
        { hero: 'Hirara', lane: 'Jungle' },
        { hero: 'Zhuxin', lane: 'Mid Lane' },
        { hero: 'Esmeralda', lane: 'Gold Lane' },
        { hero: 'Gatotkaca', lane: 'Roam' },
      ],
    },
  },
  {
    game_ke: 4,
    blue: 'NAVI',
    red: 'Bigetron by Vitality',
    pemenang: 'BLUE',
    bans: {
      BLUE: ['Fanny', 'Yu Zhong', 'Esmeralda', 'Zetian', 'Paquito'],
      RED: ['Marcel', 'Kalea', 'Masha', 'Belerick', 'Uranus'],
    },
    picks: {
      BLUE: [
        { hero: 'Alice', lane: 'EXP Lane' },
        { hero: 'Hirara', lane: 'Jungle' },
        { hero: 'Zhuxin', lane: 'Mid Lane' },
        { hero: 'Freya', lane: 'Gold Lane' },
        { hero: 'Gloo', lane: 'Roam' },
      ],
      RED: [
        { hero: 'Phoveus', lane: 'EXP Lane' },
        { hero: 'Nolan', lane: 'Jungle' },
        { hero: 'Selena', lane: 'Mid Lane' },
        { hero: 'Cici', lane: 'Gold Lane' },
        { hero: 'Atlas', lane: 'Roam' },
      ],
    },
  },
  {
    game_ke: 5,
    blue: 'Bigetron by Vitality',
    red: 'NAVI',
    pemenang: 'RED',
    bans: {
      BLUE: ['Kalea', 'Marcel', 'Esmeralda', 'Belerick', 'Barats'],
      RED: ['Masha', 'Yu Zhong', 'Freya', 'Chou', 'Lesley'],
    },
    picks: {
      BLUE: [
        { hero: 'Alice', lane: 'EXP Lane' },
        { hero: 'Nolan', lane: 'Jungle' },
        { hero: 'Selena', lane: 'Mid Lane' },
        { hero: 'Clint', lane: 'Gold Lane' },
        { hero: 'Gloo', lane: 'Roam' },
      ],
      RED: [
        { hero: 'Atlas', lane: 'EXP Lane' },
        { hero: 'Paquito', lane: 'Jungle' },
        { hero: 'Zhuxin', lane: 'Mid Lane' },
        { hero: 'Bruno', lane: 'Gold Lane' },
        { hero: 'Carmilla', lane: 'Roam' },
      ],
    },
  },
  {
    game_ke: 6,
    blue: 'Bigetron by Vitality',
    red: 'NAVI',
    pemenang: 'BLUE',
    bans: {
      BLUE: ['Kalea', 'Paquito', 'Atlas', 'Badang', 'Khufra'],
      RED: ['Masha', 'Yu Zhong', 'Freya', 'Lesley', 'Bruno'],
    },
    picks: {
      BLUE: [
        { hero: 'Sora', lane: 'EXP Lane' },
        { hero: 'Fanny', lane: 'Jungle' },
        { hero: 'Yve', lane: 'Mid Lane' },
        { hero: 'Brody', lane: 'Gold Lane' },
        { hero: 'Marcel', lane: 'Roam' },
      ],
      RED: [
        { hero: 'Uranus', lane: 'EXP Lane' },
        { hero: 'Nolan', lane: 'Jungle' },
        { hero: 'Zhuxin', lane: 'Mid Lane' },
        { hero: 'Moskov', lane: 'Gold Lane' },
        { hero: 'Hilda', lane: 'Roam' },
      ],
    },
  },
  {
    game_ke: 7,
    blue: 'NAVI',
    red: 'Bigetron by Vitality',
    pemenang: 'RED',
    bans: {
      BLUE: ['Fanny', 'Yu Zhong', 'Freya', 'Lesley', 'Clint'],
      RED: ['Kalea', 'Marcel', 'Masha', 'Belerick', 'Bruno'],
    },
    picks: {
      BLUE: [
        { hero: 'Atlas', lane: 'EXP Lane' },
        { hero: 'Paquito', lane: 'Jungle' },
        { hero: 'Lylia', lane: 'Mid Lane' },
        { hero: 'Obsidia', lane: 'Gold Lane' },
        { hero: 'Carmilla', lane: 'Roam' },
      ],
      RED: [
        { hero: 'Sora', lane: 'EXP Lane' },
        { hero: 'Hirara', lane: 'Jungle' },
        { hero: 'Zhuxin', lane: 'Mid Lane' },
        { hero: 'Gloo', lane: 'Gold Lane' },
        { hero: 'Chou', lane: 'Roam' },
      ],
    },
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
  if (!admin.length) throw new Error('Belum ada akun admin di koleksi pengguna.');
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

    const trn = (await timSvc.daftarTurnamen(pemilik._id))
      .find((t) => rapikan(t.nama_turnamen) === rapikan(NAMA_TURNAMEN));
    if (!trn) throw new Error('Turnamen "' + NAMA_TURNAMEN + '" tidak ditemukan. Jalankan dulu: node scripts/seed_mpl_s18.js');

    const semuaTim = await timSvc.daftarTim(pemilik._id);
    const timMap = new Map(semuaTim.map((t) => [rapikan(t.nama_tim), t]));
    const btr = timMap.get(rapikan('Bigetron by Vitality'));
    const navi = timMap.get(rapikan('NAVI'));
    if (!btr || !navi) throw new Error('Tim Bigetron by Vitality atau NAVI tidak ditemukan. Jalankan dulu: node scripts/seed_mpl_s18.js');

    const petaPemain = async (idTim) => {
      const { pemain } = await timSvc.ambilTim(idTim);
      return new Map(pemain.map((p) => [rapikan(p.nickname), p._id]));
    };
    const [pemainBtr, pemainNavi] = await Promise.all([petaPemain(btr._id), petaPemain(navi._id)]);

    const heroes = await db.collection('hero').find().toArray();
    const heroMap = new Map(heroes.map((h) => [rapikan(h.nama_hero), h._id]));
    const idHero = (nama) => {
      const id = heroMap.get(rapikan(nama));
      if (!id) throw new Error('Hero "' + nama + '" tidak ditemukan di database.');
      return id;
    };

    const format = await db.collection('draft_format').findOne({ _id: 'F03' });
    if (!format) throw new Error('Format F03 tidak ditemukan.');

    let dibuat = 0;
    let dilewati = 0;
    let idSeri = null;

    for (const g of GAMES) {
      const sudahAda = await db.collection('match').findOne({
        id_pemilik: pemilik._id,
        id_turnamen: trn._id,
        tahap: TAHAP,
        game_ke: g.game_ke,
      });
      if (sudahAda) {
        if (!idSeri && sudahAda.id_seri) idSeri = sudahAda.id_seri;
        console.log('= Game ' + g.game_ke + ' (' + sudahAda._id + ', sudah ada)');
        dilewati += 1;
        continue;
      }

      const idBiru = g.blue === 'Bigetron by Vitality' ? btr._id : navi._id;
      const idMerah = g.red === 'Bigetron by Vitality' ? btr._id : navi._id;
      const pemainSisi = {
        BLUE: g.blue === 'Bigetron by Vitality' ? PEMAIN_BTR : PEMAIN_NAVI,
        RED: g.red === 'Bigetron by Vitality' ? PEMAIN_BTR : PEMAIN_NAVI,
      };
      const idPemainSisi = {
        BLUE: g.blue === 'Bigetron by Vitality' ? pemainBtr : pemainNavi,
        RED: g.red === 'Bigetron by Vitality' ? pemainBtr : pemainNavi,
      };

      const stAwal = await draftSvc.buatMatch({
        id_tim_biru: idBiru,
        id_tim_merah: idMerah,
        id_turnamen: trn._id,
        tahap: TAHAP,
        bo: !idSeri ? 7 : undefined,
        game_ke: g.game_ke,
        id_format: 'F03',
        tanggal_match: TANGGAL_FINAL,
      }, pemilik._id);
      const idMatch = stAwal.match._id;
      if (!idSeri) idSeri = stAwal.match.id_seri;
      else await db.collection('match').updateOne({ _id: idMatch }, { $set: { id_seri: idSeri, bo: 7 } });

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
      console.log('+ Game ' + g.game_ke + ' (' + idMatch + '): ' + g.blue + ' [BLUE] vs ' + g.red + ' [RED] -> Menang: ' + pemenangNama);
      dibuat += 1;
    }

    console.log('Selesai  : ' + dibuat + ' match ditambahkan, ' + dilewati + ' dilewati.');
  } finally {
    await client.close();
  }
}

main().catch((e) => {
  console.error('Gagal:', e.message);
  process.exit(1);
});
