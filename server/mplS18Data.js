'use strict';
/*
 * Data bawaan MPL Indonesia Season 18:
 * - Turnamen MPL Indonesia Season 18
 * - 9 tim beserta 64 pemain roster
 * - Seluruh pertandingan Playoff (34 game di 7 seri) dan Grand Final (7 game BO7)
 */

const NAMA_TURNAMEN = 'MPL Indonesia Season 18';

const TURNAMEN = {
  nama_turnamen: NAMA_TURNAMEN,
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

// Daftar seri Playoff selain Grand Final (total 34 game).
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

// Seri Grand Final MPL ID S18 (7 game BO7): Bigetron by Vitality (4) vs NAVI (3).
const SERI_GRAND_FINAL = {
  tahap: 'Grand Final',
  bo: 7,
  tanggal: '2026-11-08',
  timA: 'Bigetron by Vitality',
  timB: 'NAVI',
  games: [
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
  ],
};

const SEMUA_SERI_PLAYOFF = [...SERI_PLAYOFF, SERI_GRAND_FINAL];

module.exports = {
  NAMA_TURNAMEN,
  TURNAMEN,
  ROSTER_MPL_S18,
  PEMAIN_TIM,
  SERI_PLAYOFF,
  SERI_GRAND_FINAL,
  SEMUA_SERI_PLAYOFF,
};
