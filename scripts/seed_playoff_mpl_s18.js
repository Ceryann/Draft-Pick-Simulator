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

loadEnv();

const URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';
const DB_NAME = process.env.DB_NAME || 'draft_pick';
const NAMA_TURNAMEN = 'MPL Indonesia Season 18';

// Pemetaan pemain inti per lane untuk seluruh tim Playoff MPL ID S18.
const PEMAIN_TIM = {
  'Alter Ego Esports': {
    'EXP Lane': 'Nino',
    Jungle: 'Affan',
    'Mid Lane': 'Dalvin',
    'Gold Lane': 'Dingarai',
    Roam: 'Alexander',
  },
  ONIC: {
    'EXP Lane': 'Lutpiii',
    Jungle: 'Kairi',
    'Mid Lane': 'Killuaa',
    'Gold Lane': 'Kelra',
    Roam: 'Kiboy',
  },
  'Bigetron by Vitality': {
    'EXP Lane': 'Shogun',
    Jungle: 'Nnael',
    'Mid Lane': 'Moreno',
    'Gold Lane': 'EMANN',
    Roam: 'Finn',
  },
  EVOS: {
    'EXP Lane': 'Rendyy',
    Jungle: 'Alberttt',
    'Mid Lane': 'Ryzaa',
    'Gold Lane': 'Erlan',
    Roam: 'Muezza',
  },
  NAVI: {
    'EXP Lane': 'Karss',
    Jungle: 'Joshua',
    'Mid Lane': 'Jiizee',
    'Gold Lane': 'Zeonn',
    Roam: 'APHRO',
  },
  'Team Liquid ID': {
    'EXP Lane': 'Aran',
    Jungle: 'Kevin',
    'Mid Lane': 'Drichel',
    'Gold Lane': 'Keven',
    Roam: 'Lyoni',
  },
};

// Daftar seri Playoff beserta ban dan pick tiap game (total 34 game).
const SERI_PLAYOFF = [
  {
    tahap: 'Playoff - Round 1',
    bo: 5,
    tanggal: '2026-11-04',
    timA: 'Alter Ego Esports',
    timB: 'ONIC',
    games: [
      {
        game_ke: 1,
        blue: 'Alter Ego Esports',
        red: 'ONIC',
        pemenang: 'RED',
        bans: {
          BLUE: ['Fanny', 'Valentina', 'Harley', 'Uranus', 'Arlott'],
          RED: ['Freya', 'Paquito', 'Masha', 'Lylia', 'Zetian'],
        },
        picks: {
          BLUE: [
            { hero: 'Cici', lane: 'EXP Lane' },
            { hero: 'Nolan', lane: 'Jungle' },
            { hero: 'Valir', lane: 'Mid Lane' },
            { hero: 'Obsidia', lane: 'Gold Lane' },
            { hero: 'Kalea', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Alice', lane: 'EXP Lane' },
            { hero: 'Aulus', lane: 'Jungle' },
            { hero: 'Yve', lane: 'Mid Lane' },
            { hero: 'Kimmy', lane: 'Gold Lane' },
            { hero: 'Atlas', lane: 'Roam' },
          ],
        },
      },
      {
        game_ke: 2,
        blue: 'Alter Ego Esports',
        red: 'ONIC',
        pemenang: 'BLUE',
        bans: {
          BLUE: ['Fanny', 'Alice', 'Atlas', 'Marcel', 'Valentina'],
          RED: ['Freya', 'Paquito', 'Masha', 'Esmeralda', 'Hirara'],
        },
        picks: {
          BLUE: [
            { hero: 'Sora', lane: 'EXP Lane' },
            { hero: 'Aulus', lane: 'Jungle' },
            { hero: 'Zhuxin', lane: 'Mid Lane' },
            { hero: 'Clint', lane: 'Gold Lane' },
            { hero: 'Kalea', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Uranus', lane: 'EXP Lane' },
            { hero: 'Nolan', lane: 'Jungle' },
            { hero: 'Kimmy', lane: 'Mid Lane' },
            { hero: 'Chou', lane: 'Gold Lane' },
            { hero: 'Belerick', lane: 'Roam' },
          ],
        },
      },
      {
        game_ke: 3,
        blue: 'Alter Ego Esports',
        red: 'ONIC',
        pemenang: 'BLUE',
        bans: {
          BLUE: ['Fanny', 'Esmeralda', 'Alice', 'Zetian', 'Lylia'],
          RED: ['Masha', 'Freya', 'Paquito', 'Clint', 'Uranus'],
        },
        picks: {
          BLUE: [
            { hero: 'Carmilla', lane: 'EXP Lane' },
            { hero: 'Hirara', lane: 'Jungle' },
            { hero: 'Eudora', lane: 'Mid Lane' },
            { hero: 'Claude', lane: 'Gold Lane' },
            { hero: 'Kalea', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Barats', lane: 'EXP Lane' },
            { hero: 'Aulus', lane: 'Jungle' },
            { hero: 'Zhuxin', lane: 'Mid Lane' },
            { hero: 'Kimmy', lane: 'Gold Lane' },
            { hero: 'Atlas', lane: 'Roam' },
          ],
        },
      },
      {
        game_ke: 4,
        blue: 'Alter Ego Esports',
        red: 'ONIC',
        pemenang: 'BLUE',
        bans: {
          BLUE: ['Fanny', 'Alice', 'Esmeralda', 'Harley', 'Zetian'],
          RED: ['Masha', 'Paquito', 'Freya', 'Clint', 'Lylia'],
        },
        picks: {
          BLUE: [
            { hero: 'Carmilla', lane: 'EXP Lane' },
            { hero: 'Hirara', lane: 'Jungle' },
            { hero: 'Valir', lane: 'Mid Lane' },
            { hero: 'Moskov', lane: 'Gold Lane' },
            { hero: 'Kalea', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Uranus', lane: 'EXP Lane' },
            { hero: 'Aulus', lane: 'Jungle' },
            { hero: 'Kimmy', lane: 'Mid Lane' },
            { hero: 'Obsidia', lane: 'Gold Lane' },
            { hero: 'Atlas', lane: 'Roam' },
          ],
        },
      },
    ],
  },
  {
    tahap: 'Playoff - Round 1',
    bo: 5,
    tanggal: '2026-11-04',
    timA: 'Bigetron by Vitality',
    timB: 'EVOS',
    games: [
      {
        game_ke: 1,
        blue: 'Bigetron by Vitality',
        red: 'EVOS',
        pemenang: 'BLUE',
        bans: {
          BLUE: ['Carmilla', 'Zhuxin', 'Alice', 'Aulus', 'Cici'],
          RED: ['Marcel', 'Freya', 'Chou', 'Valentina', 'Valir'],
        },
        picks: {
          BLUE: [
            { hero: 'Yu Zhong', lane: 'EXP Lane' },
            { hero: 'Nolan', lane: 'Jungle' },
            { hero: 'Kimmy', lane: 'Mid Lane' },
            { hero: 'Esmeralda', lane: 'Gold Lane' },
            { hero: 'Masha', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Dyrroth', lane: 'EXP Lane' },
            { hero: 'Suyou', lane: 'Jungle' },
            { hero: 'Lylia', lane: 'Mid Lane' },
            { hero: 'Paquito', lane: 'Gold Lane' },
            { hero: 'Kalea', lane: 'Roam' },
          ],
        },
      },
      {
        game_ke: 2,
        blue: 'Bigetron by Vitality',
        red: 'EVOS',
        pemenang: 'RED',
        bans: {
          BLUE: ['Carmilla', 'Zhuxin', 'Kalea', 'Estes', 'Paquito'],
          RED: ['Marcel', 'Freya', 'Masha', 'Faramis', 'Lylia'],
        },
        picks: {
          BLUE: [
            { hero: 'Phoveus', lane: 'EXP Lane' },
            { hero: 'Nolan', lane: 'Jungle' },
            { hero: 'Valir', lane: 'Mid Lane' },
            { hero: 'Cici', lane: 'Gold Lane' },
            { hero: 'Mathilda', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Alice', lane: 'EXP Lane' },
            { hero: 'Aulus', lane: 'Jungle' },
            { hero: 'Kimmy', lane: 'Mid Lane' },
            { hero: 'Lesley', lane: 'Gold Lane' },
            { hero: 'Gloo', lane: 'Roam' },
          ],
        },
      },
      {
        game_ke: 3,
        blue: 'EVOS',
        red: 'Bigetron by Vitality',
        pemenang: 'BLUE',
        bans: {
          BLUE: ['Marcel', 'Esmeralda', 'Fanny', 'Alpha', 'Chou'],
          RED: ['Carmilla', 'Kimmy', 'Nolan', 'Hirara', 'Phoveus'],
        },
        picks: {
          BLUE: [
            { hero: 'Cici', lane: 'EXP Lane' },
            { hero: 'Alice', lane: 'Jungle' },
            { hero: 'Lylia', lane: 'Mid Lane' },
            { hero: 'Paquito', lane: 'Gold Lane' },
            { hero: 'Masha', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Freya', lane: 'EXP Lane' },
            { hero: 'Aulus', lane: 'Jungle' },
            { hero: 'Zhuxin', lane: 'Mid Lane' },
            { hero: 'Moskov', lane: 'Gold Lane' },
            { hero: 'Kalea', lane: 'Roam' },
          ],
        },
      },
      {
        game_ke: 4,
        blue: 'Bigetron by Vitality',
        red: 'EVOS',
        pemenang: 'BLUE',
        bans: {
          BLUE: ['Carmilla', 'Alice', 'Lylia', 'Obsidia', 'Paquito'],
          RED: ['Marcel', 'Freya', 'Masha', 'Dyrroth', 'Chou'],
        },
        picks: {
          BLUE: [
            { hero: 'Yu Zhong', lane: 'EXP Lane' },
            { hero: 'Fanny', lane: 'Jungle' },
            { hero: 'Selena', lane: 'Mid Lane' },
            { hero: 'Cici', lane: 'Gold Lane' },
            { hero: 'Kalea', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Esmeralda', lane: 'EXP Lane' },
            { hero: 'Suyou', lane: 'Jungle' },
            { hero: 'Kagura', lane: 'Mid Lane' },
            { hero: 'Kimmy', lane: 'Gold Lane' },
            { hero: 'Badang', lane: 'Roam' },
          ],
        },
      },
      {
        game_ke: 5,
        blue: 'EVOS',
        red: 'Bigetron by Vitality',
        pemenang: 'RED',
        bans: {
          BLUE: ['Marcel', 'Fanny', 'Selena', 'Valir', 'Valentina'],
          RED: ['Masha', 'Kalea', 'Alice', 'Dyrroth', 'Lesley'],
        },
        picks: {
          BLUE: [
            { hero: 'Sora', lane: 'EXP Lane' },
            { hero: 'Aulus', lane: 'Jungle' },
            { hero: 'Lylia', lane: 'Mid Lane' },
            { hero: 'Paquito', lane: 'Gold Lane' },
            { hero: 'Atlas', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Esmeralda', lane: 'EXP Lane' },
            { hero: 'Nolan', lane: 'Jungle' },
            { hero: 'Novaria', lane: 'Mid Lane' },
            { hero: 'Cici', lane: 'Gold Lane' },
            { hero: 'Gloo', lane: 'Roam' },
          ],
        },
      },
    ],
  },
  {
    tahap: 'Playoff - Upper Bracket Semifinals',
    bo: 5,
    tanggal: '2026-11-05',
    timA: 'NAVI',
    timB: 'Alter Ego Esports',
    games: [
      {
        game_ke: 1,
        blue: 'NAVI',
        red: 'Alter Ego Esports',
        pemenang: 'RED',
        bans: {
          BLUE: ['Kalea', 'Marcel', 'Esmeralda', 'Phoveus', 'Obsidia'],
          RED: ['Aulus', 'Masha', 'Freya', 'Alice', 'Arlott'],
        },
        picks: {
          BLUE: [
            { hero: 'Sora', lane: 'EXP Lane' },
            { hero: 'Hirara', lane: 'Jungle' },
            { hero: 'Valentina', lane: 'Mid Lane' },
            { hero: 'Paquito', lane: 'Gold Lane' },
            { hero: 'Carmilla', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Atlas', lane: 'EXP Lane' },
            { hero: 'Suyou', lane: 'Jungle' },
            { hero: 'Kimmy', lane: 'Mid Lane' },
            { hero: 'Cici', lane: 'Gold Lane' },
            { hero: 'Gloo', lane: 'Roam' },
          ],
        },
      },
      {
        game_ke: 2,
        blue: 'NAVI',
        red: 'Alter Ego Esports',
        pemenang: 'BLUE',
        bans: {
          BLUE: ['Esmeralda', 'Kalea', 'Kimmy', 'Hirara', 'Carmilla'],
          RED: ['Aulus', 'Marcel', 'Valentina', 'Estes', 'Lylia'],
        },
        picks: {
          BLUE: [
            { hero: 'Masha', lane: 'EXP Lane' },
            { hero: 'Paquito', lane: 'Jungle' },
            { hero: 'Valir', lane: 'Mid Lane' },
            { hero: 'Chou', lane: 'Gold Lane' },
            { hero: 'Atlas', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Alice', lane: 'EXP Lane' },
            { hero: 'Suyou', lane: 'Jungle' },
            { hero: 'Zhuxin', lane: 'Mid Lane' },
            { hero: 'Freya', lane: 'Gold Lane' },
            { hero: 'Rafaela', lane: 'Roam' },
          ],
        },
      },
      {
        game_ke: 3,
        blue: 'Alter Ego Esports',
        red: 'NAVI',
        pemenang: 'RED',
        bans: {
          BLUE: ['Aulus', 'Esmeralda', 'Nolan', 'Khaleed', 'Valentina'],
          RED: ['Marcel', 'Kalea', 'Atlas', 'Phoveus', 'Obsidia'],
        },
        picks: {
          BLUE: [
            { hero: 'Sora', lane: 'EXP Lane' },
            { hero: 'Hirara', lane: 'Jungle' },
            { hero: 'Valir', lane: 'Mid Lane' },
            { hero: 'Clint', lane: 'Gold Lane' },
            { hero: 'Masha', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Freya', lane: 'EXP Lane' },
            { hero: 'Paquito', lane: 'Jungle' },
            { hero: 'Zhuxin', lane: 'Mid Lane' },
            { hero: 'Chou', lane: 'Gold Lane' },
            { hero: 'Belerick', lane: 'Roam' },
          ],
        },
      },
      {
        game_ke: 4,
        blue: 'Alter Ego Esports',
        red: 'NAVI',
        pemenang: 'RED',
        bans: {
          BLUE: ['Aulus', 'Paquito', 'Esmeralda', 'Gloo', 'Atlas'],
          RED: ['Kalea', 'Masha', 'Freya', 'Cici', 'Sora'],
        },
        picks: {
          BLUE: [
            { hero: 'Alice', lane: 'EXP Lane' },
            { hero: 'Hirara', lane: 'Jungle' },
            { hero: 'Kimmy', lane: 'Mid Lane' },
            { hero: 'Claude', lane: 'Gold Lane' },
            { hero: 'Marcel', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Uranus', lane: 'EXP Lane' },
            { hero: 'Nolan', lane: 'Jungle' },
            { hero: 'Zhuxin', lane: 'Mid Lane' },
            { hero: 'Obsidia', lane: 'Gold Lane' },
            { hero: 'Hilda', lane: 'Roam' },
          ],
        },
      },
    ],
  },
  {
    tahap: 'Playoff - Upper Bracket Semifinals',
    bo: 5,
    tanggal: '2026-11-05',
    timA: 'Team Liquid ID',
    timB: 'Bigetron by Vitality',
    games: [
      {
        game_ke: 1,
        blue: 'Team Liquid ID',
        red: 'Bigetron by Vitality',
        pemenang: 'BLUE',
        bans: {
          BLUE: ['Fanny', 'Esmeralda', 'Eudora', 'Kalea', 'Aulus'],
          RED: ['Zhuxin', 'Nolan', 'Paquito', 'Zetian', 'Valir'],
        },
        picks: {
          BLUE: [
            { hero: 'Freya', lane: 'EXP Lane' },
            { hero: 'Hirara', lane: 'Jungle' },
            { hero: 'Lylia', lane: 'Mid Lane' },
            { hero: 'Harith', lane: 'Gold Lane' },
            { hero: 'Masha', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Uranus', lane: 'EXP Lane' },
            { hero: 'Alice', lane: 'Jungle' },
            { hero: 'Kimmy', lane: 'Mid Lane' },
            { hero: 'Cici', lane: 'Gold Lane' },
            { hero: 'Gatotkaca', lane: 'Roam' },
          ],
        },
      },
      {
        game_ke: 2,
        blue: 'Bigetron by Vitality',
        red: 'Team Liquid ID',
        pemenang: 'RED',
        bans: {
          BLUE: ['Paquito', 'Lylia', 'Freya', 'Cici', 'Atlas'],
          RED: ['Fanny', 'Esmeralda', 'Eudora', 'Chou', 'Alice'],
        },
        picks: {
          BLUE: [
            { hero: 'Carmilla', lane: 'EXP Lane' },
            { hero: 'Nolan', lane: 'Jungle' },
            { hero: 'Selena', lane: 'Mid Lane' },
            { hero: 'Claude', lane: 'Gold Lane' },
            { hero: 'Masha', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Kalea', lane: 'EXP Lane' },
            { hero: 'Aulus', lane: 'Jungle' },
            { hero: 'Zhuxin', lane: 'Mid Lane' },
            { hero: 'Bruno', lane: 'Gold Lane' },
            { hero: 'Marcel', lane: 'Roam' },
          ],
        },
      },
      {
        game_ke: 3,
        blue: 'Bigetron by Vitality',
        red: 'Team Liquid ID',
        pemenang: 'BLUE',
        bans: {
          BLUE: ['Freya', 'Kalea', 'Marcel', 'Valentina', 'Moskov'],
          RED: ['Fanny', 'Esmeralda', 'Masha', 'Lylia', 'Selena'],
        },
        picks: {
          BLUE: [
            { hero: 'Alice', lane: 'EXP Lane' },
            { hero: 'Nolan', lane: 'Jungle' },
            { hero: 'Valir', lane: 'Mid Lane' },
            { hero: 'Paquito', lane: 'Gold Lane' },
            { hero: 'Gloo', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Yu Zhong', lane: 'EXP Lane' },
            { hero: 'Hirara', lane: 'Jungle' },
            { hero: 'Zhuxin', lane: 'Mid Lane' },
            { hero: 'Cici', lane: 'Gold Lane' },
            { hero: 'Atlas', lane: 'Roam' },
          ],
        },
      },
      {
        game_ke: 4,
        blue: 'Team Liquid ID',
        red: 'Bigetron by Vitality',
        pemenang: 'BLUE',
        bans: {
          BLUE: ['Fanny', 'Esmeralda', 'Paquito', 'Alice', 'Harley'],
          RED: ['Masha', 'Kalea', 'Freya', 'Lylia', 'Zhuxin'],
        },
        picks: {
          BLUE: [
            { hero: 'Atlas', lane: 'EXP Lane' },
            { hero: 'Nolan', lane: 'Jungle' },
            { hero: 'Zetian', lane: 'Mid Lane' },
            { hero: 'Harith', lane: 'Gold Lane' },
            { hero: 'Marcel', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Yu Zhong', lane: 'EXP Lane' },
            { hero: 'Yi Sun-shin', lane: 'Jungle' },
            { hero: 'Novaria', lane: 'Mid Lane' },
            { hero: 'Cici', lane: 'Gold Lane' },
            { hero: 'Gloo', lane: 'Roam' },
          ],
        },
      },
    ],
  },
  {
    tahap: 'Playoff - Lower Bracket Semifinals',
    bo: 5,
    tanggal: '2026-11-06',
    timA: 'Alter Ego Esports',
    timB: 'Bigetron by Vitality',
    games: [
      {
        game_ke: 1,
        blue: 'Alter Ego Esports',
        red: 'Bigetron by Vitality',
        pemenang: 'BLUE',
        bans: {
          BLUE: ['Fanny', 'Esmeralda', 'Zhuxin', 'Selena', 'Alice'],
          RED: ['Masha', 'Kalea', 'Atlas', 'Gloo', 'Hilda'],
        },
        picks: {
          BLUE: [
            { hero: 'Barats', lane: 'EXP Lane' },
            { hero: 'Suyou', lane: 'Jungle' },
            { hero: 'Eudora', lane: 'Mid Lane' },
            { hero: 'Freya', lane: 'Gold Lane' },
            { hero: 'Khaleed', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Uranus', lane: 'EXP Lane' },
            { hero: 'Nolan', lane: 'Jungle' },
            { hero: 'Valir', lane: 'Mid Lane' },
            { hero: 'Paquito', lane: 'Gold Lane' },
            { hero: 'Marcel', lane: 'Roam' },
          ],
        },
      },
      {
        game_ke: 2,
        blue: 'Bigetron by Vitality',
        red: 'Alter Ego Esports',
        pemenang: 'BLUE',
        bans: {
          BLUE: ['Atlas', 'Kalea', 'Esmeralda', 'Suyou', 'Hirara'],
          RED: ['Masha', 'Marcel', 'Selena', 'Obsidia', 'Valir'],
        },
        picks: {
          BLUE: [
            { hero: 'Freya', lane: 'EXP Lane' },
            { hero: 'Nolan', lane: 'Jungle' },
            { hero: 'Yve', lane: 'Mid Lane' },
            { hero: 'Chou', lane: 'Gold Lane' },
            { hero: 'Gloo', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Yu Zhong', lane: 'EXP Lane' },
            { hero: 'Aulus', lane: 'Jungle' },
            { hero: 'Zhuxin', lane: 'Mid Lane' },
            { hero: 'Paquito', lane: 'Gold Lane' },
            { hero: 'Khaleed', lane: 'Roam' },
          ],
        },
      },
      {
        game_ke: 3,
        blue: 'Alter Ego Esports',
        red: 'Bigetron by Vitality',
        pemenang: 'RED',
        bans: {
          BLUE: ['Fanny', 'Esmeralda', 'Marcel', 'Valentina', 'Alice'],
          RED: ['Masha', 'Freya', 'Kalea', 'Estes', 'Valir'],
        },
        picks: {
          BLUE: [
            { hero: 'Carmilla', lane: 'EXP Lane' },
            { hero: 'Aulus', lane: 'Jungle' },
            { hero: 'Kimmy', lane: 'Mid Lane' },
            { hero: 'Paquito', lane: 'Gold Lane' },
            { hero: 'Hylos', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Yu Zhong', lane: 'EXP Lane' },
            { hero: 'Nolan', lane: 'Jungle' },
            { hero: 'Zhuxin', lane: 'Mid Lane' },
            { hero: 'Chou', lane: 'Gold Lane' },
            { hero: 'Atlas', lane: 'Roam' },
          ],
        },
      },
      {
        game_ke: 4,
        blue: 'Bigetron by Vitality',
        red: 'Alter Ego Esports',
        pemenang: 'RED',
        bans: {
          BLUE: ['Kalea', 'Esmeralda', 'Eudora', 'Gloo', 'Marcel'],
          RED: ['Fanny', 'Masha', 'Yve', 'Uranus', 'Sora'],
        },
        picks: {
          BLUE: [
            { hero: 'Freya', lane: 'EXP Lane' },
            { hero: 'Suyou', lane: 'Jungle' },
            { hero: 'Zetian', lane: 'Mid Lane' },
            { hero: 'Paquito', lane: 'Gold Lane' },
            { hero: 'Atlas', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Phoveus', lane: 'EXP Lane' },
            { hero: 'Nolan', lane: 'Jungle' },
            { hero: 'Zhuxin', lane: 'Mid Lane' },
            { hero: 'Obsidia', lane: 'Gold Lane' },
            { hero: 'Badang', lane: 'Roam' },
          ],
        },
      },
      {
        game_ke: 5,
        blue: 'Bigetron by Vitality',
        red: 'Alter Ego Esports',
        pemenang: 'BLUE',
        bans: {
          BLUE: ['Kalea', 'Zhuxin', 'Freya', 'Badang', 'Atlas'],
          RED: ['Chou', 'Fanny', 'Masha', 'Selena', 'Claude'],
        },
        picks: {
          BLUE: [
            { hero: 'Alice', lane: 'EXP Lane' },
            { hero: 'Nolan', lane: 'Jungle' },
            { hero: 'Yve', lane: 'Mid Lane' },
            { hero: 'Cici', lane: 'Gold Lane' },
            { hero: 'Gloo', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Esmeralda', lane: 'EXP Lane' },
            { hero: 'Suyou', lane: 'Jungle' },
            { hero: 'Valir', lane: 'Mid Lane' },
            { hero: 'Harith', lane: 'Gold Lane' },
            { hero: 'Khaleed', lane: 'Roam' },
          ],
        },
      },
    ],
  },
  {
    tahap: 'Playoff - Upper Bracket Finals',
    bo: 5,
    tanggal: '2026-11-06',
    timA: 'NAVI',
    timB: 'Team Liquid ID',
    games: [
      {
        game_ke: 1,
        blue: 'Team Liquid ID',
        red: 'NAVI',
        pemenang: 'BLUE',
        bans: {
          BLUE: ['Paquito', 'Esmeralda', 'Zhuxin', 'Alice', 'Hirara'],
          RED: ['Kalea', 'Marcel', 'Nolan', 'Lylia', 'Valentina'],
        },
        picks: {
          BLUE: [
            { hero: 'Belerick', lane: 'EXP Lane' },
            { hero: 'Aulus', lane: 'Jungle' },
            { hero: 'Zetian', lane: 'Mid Lane' },
            { hero: 'Cici', lane: 'Gold Lane' },
            { hero: 'Masha', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Freya', lane: 'EXP Lane' },
            { hero: 'Suyou', lane: 'Jungle' },
            { hero: 'Valir', lane: 'Mid Lane' },
            { hero: 'Chou', lane: 'Gold Lane' },
            { hero: 'Atlas', lane: 'Roam' },
          ],
        },
      },
      {
        game_ke: 2,
        blue: 'Team Liquid ID',
        red: 'NAVI',
        pemenang: 'RED',
        bans: {
          BLUE: ['Paquito', 'Esmeralda', 'Zhuxin', 'Atlas', 'Belerick'],
          RED: ['Kalea', 'Marcel', 'Nolan', 'Zetian', 'Lylia'],
        },
        picks: {
          BLUE: [
            { hero: 'Yu Zhong', lane: 'EXP Lane' },
            { hero: 'Alice', lane: 'Jungle' },
            { hero: 'Valir', lane: 'Mid Lane' },
            { hero: 'Cici', lane: 'Gold Lane' },
            { hero: 'Masha', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Uranus', lane: 'EXP Lane' },
            { hero: 'Aulus', lane: 'Jungle' },
            { hero: 'Kimmy', lane: 'Mid Lane' },
            { hero: 'Freya', lane: 'Gold Lane' },
            { hero: 'Gatotkaca', lane: 'Roam' },
          ],
        },
      },
      {
        game_ke: 3,
        blue: 'Team Liquid ID',
        red: 'NAVI',
        pemenang: 'BLUE',
        bans: {
          BLUE: ['Paquito', 'Esmeralda', 'Zhuxin', 'Chou', 'Uranus'],
          RED: ['Kalea', 'Aulus', 'Marcel', 'Phoveus', 'Gloo'],
        },
        picks: {
          BLUE: [
            { hero: 'Belerick', lane: 'EXP Lane' },
            { hero: 'Hirara', lane: 'Jungle' },
            { hero: 'Estes', lane: 'Mid Lane' },
            { hero: 'Kimmy', lane: 'Gold Lane' },
            { hero: 'Masha', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Freya', lane: 'EXP Lane' },
            { hero: 'Nolan', lane: 'Jungle' },
            { hero: 'Selena', lane: 'Mid Lane' },
            { hero: 'Claude', lane: 'Gold Lane' },
            { hero: 'Atlas', lane: 'Roam' },
          ],
        },
      },
      {
        game_ke: 4,
        blue: 'NAVI',
        red: 'Team Liquid ID',
        pemenang: 'BLUE',
        bans: {
          BLUE: ['Esmeralda', 'Kalea', 'Aulus', 'Gloo', 'Hilda'],
          RED: ['Paquito', 'Cici', 'Lylia', 'Nolan', 'Obsidia'],
        },
        picks: {
          BLUE: [
            { hero: 'Masha', lane: 'EXP Lane' },
            { hero: 'Suyou', lane: 'Jungle' },
            { hero: 'Kimmy', lane: 'Mid Lane' },
            { hero: 'Bruno', lane: 'Gold Lane' },
            { hero: 'Marcel', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Freya', lane: 'EXP Lane' },
            { hero: 'Hirara', lane: 'Jungle' },
            { hero: 'Zhuxin', lane: 'Mid Lane' },
            { hero: 'Claude', lane: 'Gold Lane' },
            { hero: 'Atlas', lane: 'Roam' },
          ],
        },
      },
      {
        game_ke: 5,
        blue: 'Team Liquid ID',
        red: 'NAVI',
        pemenang: 'RED',
        bans: {
          BLUE: ['Paquito', 'Esmeralda', 'Zhuxin', 'Chou', 'Uranus'],
          RED: ['Kalea', 'Marcel', 'Aulus', 'Belerick', 'Atlas'],
        },
        picks: {
          BLUE: [
            { hero: 'Carmilla', lane: 'EXP Lane' },
            { hero: 'Hirara', lane: 'Jungle' },
            { hero: 'Kimmy', lane: 'Mid Lane' },
            { hero: 'Cici', lane: 'Gold Lane' },
            { hero: 'Masha', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Freya', lane: 'EXP Lane' },
            { hero: 'Nolan', lane: 'Jungle' },
            { hero: 'Lylia', lane: 'Mid Lane' },
            { hero: 'Bruno', lane: 'Gold Lane' },
            { hero: 'Gatotkaca', lane: 'Roam' },
          ],
        },
      },
    ],
  },
  {
    tahap: 'Playoff - Lower Bracket Finals',
    bo: 7,
    tanggal: '2026-11-07',
    timA: 'Team Liquid ID',
    timB: 'Bigetron by Vitality',
    games: [
      {
        game_ke: 1,
        blue: 'Team Liquid ID',
        red: 'Bigetron by Vitality',
        pemenang: 'BLUE',
        bans: {
          BLUE: ['Fanny', 'Esmeralda', 'Nolan', 'Paquito', 'Bruno'],
          RED: ['Kalea', 'Marcel', 'Atlas', 'Phoveus', 'Estes'],
        },
        picks: {
          BLUE: [
            { hero: 'Alice', lane: 'EXP Lane' },
            { hero: 'Hirara', lane: 'Jungle' },
            { hero: 'Zhuxin', lane: 'Mid Lane' },
            { hero: 'Cici', lane: 'Gold Lane' },
            { hero: 'Masha', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Freya', lane: 'EXP Lane' },
            { hero: 'Aulus', lane: 'Jungle' },
            { hero: 'Lylia', lane: 'Mid Lane' },
            { hero: 'Obsidia', lane: 'Gold Lane' },
            { hero: 'Belerick', lane: 'Roam' },
          ],
        },
      },
      {
        game_ke: 2,
        blue: 'Bigetron by Vitality',
        red: 'Team Liquid ID',
        pemenang: 'BLUE',
        bans: {
          BLUE: ['Kalea', 'Marcel', 'Zhuxin', 'Estes', 'Atlas'],
          RED: ['Fanny', 'Nolan', 'Esmeralda', 'Paquito', 'Chou'],
        },
        picks: {
          BLUE: [
            { hero: 'Phoveus', lane: 'EXP Lane' },
            { hero: 'Hirara', lane: 'Jungle' },
            { hero: 'Yve', lane: 'Mid Lane' },
            { hero: 'Cici', lane: 'Gold Lane' },
            { hero: 'Masha', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Freya', lane: 'EXP Lane' },
            { hero: 'Aulus', lane: 'Jungle' },
            { hero: 'Kimmy', lane: 'Mid Lane' },
            { hero: 'Gatotkaca', lane: 'Gold Lane' },
            { hero: 'X.Borg', lane: 'Roam' },
          ],
        },
      },
      {
        game_ke: 3,
        blue: 'Team Liquid ID',
        red: 'Bigetron by Vitality',
        pemenang: 'RED',
        bans: {
          BLUE: ['Fanny', 'Nolan', 'Esmeralda', 'Cici', 'Paquito'],
          RED: ['Kalea', 'Marcel', 'Masha', 'Bruno', 'Atlas'],
        },
        picks: {
          BLUE: [
            { hero: 'Freya', lane: 'EXP Lane' },
            { hero: 'Aulus', lane: 'Jungle' },
            { hero: 'Lylia', lane: 'Mid Lane' },
            { hero: 'Obsidia', lane: 'Gold Lane' },
            { hero: 'Gatotkaca', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Phoveus', lane: 'EXP Lane' },
            { hero: 'Hirara', lane: 'Jungle' },
            { hero: 'Zhuxin', lane: 'Mid Lane' },
            { hero: 'Lesley', lane: 'Gold Lane' },
            { hero: 'Gloo', lane: 'Roam' },
          ],
        },
      },
      {
        game_ke: 4,
        blue: 'Team Liquid ID',
        red: 'Bigetron by Vitality',
        pemenang: 'BLUE',
        bans: {
          BLUE: ['Fanny', 'Nolan', 'Freya', 'Suyou', 'Lesley'],
          RED: ['Kalea', 'Marcel', 'Masha', 'Cici', 'Bruno'],
        },
        picks: {
          BLUE: [
            { hero: 'Alice', lane: 'EXP Lane' },
            { hero: 'Hirara', lane: 'Jungle' },
            { hero: 'Lylia', lane: 'Mid Lane' },
            { hero: 'Kimmy', lane: 'Gold Lane' },
            { hero: 'Atlas', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Esmeralda', lane: 'EXP Lane' },
            { hero: 'Aulus', lane: 'Jungle' },
            { hero: 'Zhuxin', lane: 'Mid Lane' },
            { hero: 'Chou', lane: 'Gold Lane' },
            { hero: 'Gloo', lane: 'Roam' },
          ],
        },
      },
      {
        game_ke: 5,
        blue: 'Bigetron by Vitality',
        red: 'Team Liquid ID',
        pemenang: 'BLUE',
        bans: {
          BLUE: ['Kalea', 'Marcel', 'Hirara', 'Cici', 'Gloo'],
          RED: ['Fanny', 'Nolan', 'Masha', 'Suyou', 'Alice'],
        },
        picks: {
          BLUE: [
            { hero: 'Yu Zhong', lane: 'EXP Lane' },
            { hero: 'Harley', lane: 'Jungle' },
            { hero: 'Yve', lane: 'Mid Lane' },
            { hero: 'Freya', lane: 'Gold Lane' },
            { hero: 'Atlas', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Esmeralda', lane: 'EXP Lane' },
            { hero: 'Aulus', lane: 'Jungle' },
            { hero: 'Zhuxin', lane: 'Mid Lane' },
            { hero: 'Obsidia', lane: 'Gold Lane' },
            { hero: 'Minotaur', lane: 'Roam' },
          ],
        },
      },
      {
        game_ke: 6,
        blue: 'Team Liquid ID',
        red: 'Bigetron by Vitality',
        pemenang: 'BLUE',
        bans: {
          BLUE: ['Fanny', 'Nolan', 'Freya', 'Yu Zhong', 'Harley'],
          RED: ['Marcel', 'Masha', 'Hirara', 'Aulus', 'Zhuxin'],
        },
        picks: {
          BLUE: [
            { hero: 'Belerick', lane: 'EXP Lane' },
            { hero: 'Suyou', lane: 'Jungle' },
            { hero: 'Estes', lane: 'Mid Lane' },
            { hero: 'Kimmy', lane: 'Gold Lane' },
            { hero: 'Kalea', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Benedetta', lane: 'EXP Lane' },
            { hero: 'Alice', lane: 'Jungle' },
            { hero: 'Lylia', lane: 'Mid Lane' },
            { hero: 'Cici', lane: 'Gold Lane' },
            { hero: 'Atlas', lane: 'Roam' },
          ],
        },
      },
      {
        game_ke: 7,
        blue: 'Bigetron by Vitality',
        red: 'Team Liquid ID',
        pemenang: 'BLUE',
        bans: {
          BLUE: ['Kalea', 'Marcel', 'Estes', 'Belerick', 'Alice'],
          RED: ['Fanny', 'Nolan', 'Freya', 'Yve', 'Lylia'],
        },
        picks: {
          BLUE: [
            { hero: 'Yu Zhong', lane: 'EXP Lane' },
            { hero: 'Harley', lane: 'Jungle' },
            { hero: 'Novaria', lane: 'Mid Lane' },
            { hero: 'Clint', lane: 'Gold Lane' },
            { hero: 'Masha', lane: 'Roam' },
          ],
          RED: [
            { hero: 'Barats', lane: 'EXP Lane' },
            { hero: 'Hirara', lane: 'Jungle' },
            { hero: 'Rafaela', lane: 'Mid Lane' },
            { hero: 'Kimmy', lane: 'Gold Lane' },
            { hero: 'Atlas', lane: 'Roam' },
          ],
        },
      },
    ],
  },
];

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
