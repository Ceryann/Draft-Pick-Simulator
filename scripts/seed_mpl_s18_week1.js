'use strict';
/*
 * Mengisi data pertandingan Minggu 1 (Week 1) MPL Indonesia Season 18 ke MongoDB
 * LENGKAP dengan draft Ban, Pick, Pemain, Lane, Battle Spell, Emblem, dan Pemenang.
 *
 * Prasyarat:
 *   1. Koleksi hero, spell, emblem, dan draft_format (F03) sudah terisi.
 *   2. scripts/seed_mpl_s18.js sudah dijalankan.
 *
 * Pemakaian:
 *   node scripts/seed_mpl_s18_week1.js
 *   node scripts/seed_mpl_s18_week1.js --pemilik <username_atau_id>
 */
const { MongoClient } = require('mongodb');
const { loadEnv, samarkanUri } = require('../server/loadEnv');
const draftSvc = require('../server/draftService');
const timSvc = require('../server/timService');

loadEnv();

const URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';
const DB_NAME = process.env.DB_NAME || 'draft_pick';

const NAMA_TURNAMEN = 'MPL Indonesia Season 18';
const TAHAP = 'Regular Season - Week 1';

// =====================================================================
// DATA PERTANDINGAN WEEK 1 (Contoh lengkap 2 Match BO3 = 4 Game)
// Format setiap pick: [nickname_pemain, lane, nama_hero, nama_spell, nama_emblem]
// Kamu bisa menambahkan match lain ke dalam array ini dengan pola yang sama.
// =====================================================================
const DATA_PERTANDINGAN = [
  {
    // Match 1 — Jumat, 14 Agustus 2026: EVOS vs RRQ Hoshi (Skor 2-0 untuk RRQ)
    biru_g1: 'EVOS',
    merah_g1: 'RRQ',
    tanggal: '2026-08-14',
    bo: 3,
    games: [
      {
        // Game 1: BLUE = EVOS, RED = RRQ
        pemenang: 'RED',
        bans: {
          BLUE: ['Fanny', 'Zhuxin', 'Suyou', 'Hylos', 'Tigreal'],
          RED:  ['Ling', 'Harith', 'Chip', 'Mathilda', 'Arlott'],
        },
        picks: {
          BLUE: [
            ['Rendyy',   'EXP Lane',  'Terizla', 'Flicker',     'Fighter'],
            ['Alberttt', 'Jungle',    'Hayabusa','Retribution', 'Assassin'],
            ['Ryzaa',    'Mid Lane',  'Valentina','Flicker',    'Mage'],
            ['Erlan',    'Gold Lane', 'Claude',  'Purify',      'Marksman'],
            ['Muezza',   'Roam',      'Chou',    'Flicker',     'Tank'],
          ],
          RED: [
            ['Joshua',    'EXP Lane',  'Yu Zhong', 'Petrify',     'Fighter'],
            ['Demonkite', 'Jungle',    'Joy',      'Retribution', 'Assassin'],
            ['Clayyy',    'Mid Lane',  'Vexana',   'Flicker',     'Mage'],
            ['Arthur',    'Gold Lane', 'Moskov',   'Inspire',     'Marksman'],
            ['Said',      'Roam',      'Edith',    'Flicker',     'Tank'],
          ],
        },
      },
      {
        // Game 2 (tukar sisi otomatis): BLUE = RRQ, RED = EVOS
        tukar: true,
        pemenang: 'BLUE',
        bans: {
          BLUE: ['Ling', 'Fanny', 'Chip', 'Hayabusa', 'Claude'],
          RED:  ['Zhuxin', 'Suyou', 'Joy', 'Harith', 'Hylos'],
        },
        picks: {
          BLUE: [
            ['Joshua',    'EXP Lane',  'Phoveus', 'Vengeance',   'Fighter'],
            ['Demonkite', 'Jungle',    'Alpha',   'Retribution', 'Fighter'],
            ['Clayyy',    'Mid Lane',  'Aurora',  'Flicker',     'Mage'],
            ['Arthur',    'Gold Lane', 'Beatrix', 'Flicker',     'Marksman'],
            ['Said',      'Roam',      'Khufra',  'Flicker',     'Tank'],
          ],
          RED: [
            ['Rendyy',   'EXP Lane',  'Cici',     'Vengeance',   'Fighter'],
            ['Alberttt', 'Jungle',    'Nolan',    'Retribution', 'Assassin'],
            ['Ryzaa',    'Mid Lane',  'Luo Yi',   'Flicker',     'Mage'],
            ['Erlan',    'Gold Lane', 'Karrie',   'Purify',      'Marksman'],
            ['Muezza',   'Roam',      'Minotaur', 'Flicker',     'Tank'],
          ],
        },
      },
    ],
  },
  {
    // Match 2 — Jumat, 14 Agustus 2026: NAVI vs Alter Ego Esports (Skor 0-2 untuk AE)
    biru_g1: 'NAVI',
    merah_g1: 'AE',
    tanggal: '2026-08-14',
    bo: 3,
    games: [
      {
        // Game 1: BLUE = NAVI, RED = AE
        pemenang: 'RED',
        bans: {
          BLUE: ['Fanny', 'Ling', 'Zhuxin', 'Chip', 'Hylos'],
          RED:  ['Suyou', 'Harith', 'Hayabusa', 'Mathilda', 'Edith'],
        },
        picks: {
          BLUE: [
            ['Karss',     'EXP Lane',  'Arlott',  'Flicker',     'Fighter'],
            ['Andoryuuu', 'Jungle',    'Baxia',   'Retribution', 'Tank'],
            ['Jiizee',    'Mid Lane',  'Pharsa',  'Flicker',     'Mage'],
            ['Zeonn',     'Gold Lane', 'Brody',   'Flicker',     'Marksman'],
            ['APHRO',     'Roam',      'Tigreal', 'Flicker',     'Tank'],
          ],
          RED: [
            ['Nino',     'EXP Lane',  'Terizla',   'Flicker',     'Fighter'],
            ['Reyy',     'Jungle',    'Julian',    'Retribution', 'Assassin'],
            ['Dalvin',   'Mid Lane',  'Valentina', 'Flicker',     'Mage'],
            ['Dingarai', 'Gold Lane', 'Claude',    'Purify',      'Marksman'],
            ['Ivann',    'Roam',      'Chou',      'Flicker',     'Tank'],
          ],
        },
      },
      {
        // Game 2 (tukar sisi otomatis): BLUE = AE, RED = NAVI
        tukar: true,
        pemenang: 'BLUE',
        bans: {
          BLUE: ['Ling', 'Suyou', 'Zhuxin', 'Arlott', 'Brody'],
          RED:  ['Fanny', 'Hayabusa', 'Chip', 'Julian', 'Claude'],
        },
        picks: {
          BLUE: [
            ['Nino',     'EXP Lane',  'Yu Zhong', 'Petrify',     'Fighter'],
            ['Reyy',     'Jungle',    'Alpha',    'Retribution', 'Fighter'],
            ['Dalvin',   'Mid Lane',  'Vexana',   'Flicker',     'Mage'],
            ['Dingarai', 'Gold Lane', 'Moskov',   'Inspire',     'Marksman'],
            ['Ivann',    'Roam',      'Khufra',   'Flicker',     'Tank'],
          ],
          RED: [
            ['Karss',     'EXP Lane',  'Phoveus',  'Vengeance',   'Fighter'],
            ['Andoryuuu', 'Jungle',    'Nolan',    'Retribution', 'Assassin'],
            ['Jiizee',    'Mid Lane',  'Yve',      'Flicker',     'Mage'],
            ['Zeonn',     'Gold Lane', 'Beatrix',  'Flicker',     'Marksman'],
            ['APHRO',     'Roam',      'Minotaur', 'Flicker',     'Tank'],
          ],
        },
      },
    ],
  },
];

// =====================================================================
// FUNGSI BANTU (HELPER)
// =====================================================================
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

// Membuat peta nama -> _id dari koleksi MongoDB (hero / spell / emblem)
async function buatPetaMaster(db, namaKoleksi, daftarFieldNama) {
  const docs = await db.collection(namaKoleksi).find({ aktif: { $ne: false } }).toArray();
  const peta = new Map();
  for (const d of docs) {
    for (const f of daftarFieldNama) {
      if (d[f]) peta.set(rapikan(d[f]), d._id);
    }
  }
  return peta;
}

// Mengisi seluruh langkah BAN dan PICK untuk 1 game, lalu menutup game
async function jalankanDraftSatuGame(stateAwal, dataGame, peta) {
  let st = stateAwal;
  const idMatch = st.match._id;

  // Salin antrean ban & pick agar bisa diambil satu per satu sesuai giliran format F03
  const antreanBan = {
    BLUE: [...dataGame.bans.BLUE],
    RED:  [...dataGame.bans.RED],
  };
  const antreanPick = {
    BLUE: [...dataGame.picks.BLUE],
    RED:  [...dataGame.picks.RED],
  };

  // Buat peta nickname -> _id pemain dari roster kedua tim
  const petaPemain = { BLUE: new Map(), RED: new Map() };
  for (const sisi of ['BLUE', 'RED']) {
    for (const p of st.roster[sisi]) {
      petaPemain[sisi].set(rapikan(p.nickname), p._id);
    }
  }

  // Jalankan setiap langkah sampai draft selesai
  while (st.langkah_berikut) {
    const { turn, sisi, tipe } = st.langkah_berikut;

    if (tipe === 'BAN') {
      const namaHero = antreanBan[sisi].shift();
      if (!namaHero) throw new Error(`Data BAN ${sisi} kurang pada turn ${turn} (${idMatch}).`);
      const idHero = peta.hero.get(rapikan(namaHero));
      if (!idHero) throw new Error(`Hero "${namaHero}" tidak ditemukan di koleksi hero.`);

      st = await draftSvc.lakukanAksi(idMatch, {
        turn,
        id_hero: idHero,
        durasi_detik: 15,
      });
    } else if (tipe === 'PICK') {
      const entri = antreanPick[sisi].shift();
      if (!entri) throw new Error(`Data PICK ${sisi} kurang pada turn ${turn} (${idMatch}).`);
      const [nickname, lane, namaHero, namaSpell, namaEmblem] = entri;

      const idHero   = peta.hero.get(rapikan(namaHero));
      const idPlayer = petaPemain[sisi].get(rapikan(nickname));
      const idSpell  = peta.spell.get(rapikan(namaSpell));
      const idEmblem = peta.emblem.get(rapikan(namaEmblem));

      if (!idHero)   throw new Error(`Hero "${namaHero}" tidak ditemukan di koleksi hero.`);
      if (!idPlayer) throw new Error(`Pemain "${nickname}" tidak ada di roster ${st.teams[sisi].nama_tim}.`);
      if (!idSpell)  throw new Error(`Spell "${namaSpell}" tidak ditemukan di koleksi spell.`);
      if (!idEmblem) throw new Error(`Emblem "${namaEmblem}" tidak ditemukan di koleksi emblem.`);

      st = await draftSvc.lakukanAksi(idMatch, {
        turn,
        id_hero: idHero,
        id_player: idPlayer,
        lane,
        id_spell: idSpell,
        id_emblem: idEmblem,
        durasi_detik: 25,
      });
    }
  }

  // Tutup game dan catat pemenangnya (otomatis memperbarui player_hero_stat)
  st = await draftSvc.tutupMatch(idMatch, dataGame.pemenang);
  return st;
}

// =====================================================================
// PROGRAM UTAMA
// =====================================================================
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

    const turnamen = (await timSvc.daftarTurnamen(pemilik._id))
      .find((t) => rapikan(t.nama_turnamen) === rapikan(NAMA_TURNAMEN));
    if (!turnamen) {
      throw new Error('Turnamen "' + NAMA_TURNAMEN + '" belum ada. Jalankan dulu: node scripts/seed_mpl_s18.js');
    }

    // Muat data master (Tim, Hero, Spell, Emblem) ke dalam Map agar pencarian cepat
    const timList = await timSvc.daftarTim(pemilik._id);
    const petaTim = new Map();
    for (const t of timList) {
      if (t.singkatan) petaTim.set(rapikan(t.singkatan), t);
      if (t.nama_tim) petaTim.set(rapikan(t.nama_tim), t);
    }

    const peta = {
      hero:   await buatPetaMaster(db, 'hero',   ['nama_hero', 'nama']),
      spell:  await buatPetaMaster(db, 'spell',  ['nama_spell', 'nama']),
      emblem: await buatPetaMaster(db, 'emblem', ['nama_emblem', 'nama']),
    };

    let seriBaru = 0;
    let seriLewat = 0;

    for (const m of DATA_PERTANDINGAN) {
      const timBiru = petaTim.get(rapikan(m.biru_g1));
      const timMerah = petaTim.get(rapikan(m.merah_g1));
      if (!timBiru || !timMerah) {
        throw new Error(`Tim "${m.biru_g1}" atau "${m.merah_g1}" belum ada di database.`);
      }

      const namaMatch = `${timBiru.nama_tim} vs ${timMerah.nama_tim}`;
      const sudahAda = await db.collection('match').findOne({
        id_pemilik: pemilik._id,
        id_turnamen: turnamen._id,
        tahap: TAHAP,
        nama_match: namaMatch,
        game_ke: 1,
      });

      if (sudahAda) {
        seriLewat += 1;
        console.log(`= Lewat  : ${namaMatch} (sudah ada: ${sudahAda._id})`);
        continue;
      }

      console.log(`\n+ Membuat seri: ${namaMatch} (BO${m.bo})`);
      let stateTerakhir = null;

      for (let i = 0; i < m.games.length; i++) {
        const g = m.games[i];
        let st;

        if (i === 0) {
          // Game 1: buat match baru
          st = await draftSvc.buatMatch(
            {
              id_tim_biru: timBiru._id,
              id_tim_merah: timMerah._id,
              id_turnamen: turnamen._id,
              nama_match: namaMatch,
              tahap: TAHAP,
              bo: m.bo,
              tanggal_match: m.tanggal,
            },
            pemilik._id
          );
        } else {
          // Game 2 / 3: lanjutkan seri dari game sebelumnya
          st = await draftSvc.buatGameBerikutnya(stateTerakhir.match._id, {
            tukar: g.tukar !== false,
            tanggal_match: m.tanggal,
          });
        }

        stateTerakhir = await jalankanDraftSatuGame(st, g, peta);
        console.log(
          `  - Game ${i + 1} selesai (${stateTerakhir.match._id}) | ` +
          `BLUE: ${stateTerakhir.teams.BLUE.nama_tim} vs RED: ${stateTerakhir.teams.RED.nama_tim} | ` +
          `Pemenang: ${g.pemenang}`
        );
      }

      seriBaru += 1;
    }

    console.log(`\nSelesai  : ${seriBaru} seri baru diisi lengkap (${seriLewat} dilewati).`);
  } finally {
    await client.close();
  }
}

main().catch((e) => {
  console.error('Gagal:', e.message);
  process.exit(1);
});