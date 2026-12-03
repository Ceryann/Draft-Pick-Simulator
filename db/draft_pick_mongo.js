/*
 * draft_pick_mongo.js
 * Skema, validator, index, seed, dan view untuk Draft Pick Simulator (Mobile Legends).
 *
 * Cara menjalankan (dari folder proyek):
 *   mongosh "mongodb://127.0.0.1:27017" --file db/draft_pick_mongo.js
 *
 * Skrip ini bisa dijalankan ulang dari nol: semua koleksi dan view dihapus lalu dibuat lagi.
 * Isinya: 15 koleksi, validator $jsonSchema, unique index, 3 view, dan data seed.
 *
 * Catatan sumber data:
 * - Hero (133 hero sampai Hirara, Juni 2026) dan role Utama/Sekunder diambil dari daftar hero
 *   Mobile Legends yang beredar (Joytify, esports.gg, Playnews). Halaman resmi
 *   mobilelegends.com/hero dirender lewat JavaScript sehingga tidak bisa dibaca otomatis.
 *   Role bisa sedikit berbeda dengan tampilan di dalam game; koreksi lewat halaman Admin.
 * - Battle Spell (12) dan Emblem (7 set) mengikuti data game (mlbbhub.com, patch 2.1.90).
 * - harga_bp dan harga_diamond sengaja TIDAK diisi karena tidak ada sumber yang konsisten.
 *   Kedua field bersifat opsional; isi lewat halaman Admin bila diperlukan.
 * - Skin: hanya 5 skin Legend yang terverifikasi. Tambahkan skin lain lewat API /api/master/hero_skin.
 * - Nama pemain, nama tim, dan match contoh adalah data contoh buatan sendiri.
 * - Urutan ban/pick TIDAK ditulis di kode aplikasi. Setiap format pertandingan
 *   (Ranked Legend, Ranked Mythic, Tournament, Scrim) adalah satu dokumen di draft_format
 *   yang menyimpan urutan langkahnya sendiri (urutannya adalah contoh).
 */

// Nama database dari .env (DB_NAME) lewat scripts/mongosh.js; bawaan: draft_pick
const NAMA_DB = (typeof process !== "undefined" && process.env && process.env.DB_NAME) || "draft_pick";
const D = db.getSiblingDB(NAMA_DB);

// =====================================================================
// 0. BERSIHKAN (view dulu, baru koleksi)
// =====================================================================
["v_draft_board", "v_hero_stats", "v_match_lengkap"].forEach((n) => D.getCollection(n).drop());
[
  "draft_action", "team", "match", "draft_format", "punya_skin", "player_hero_stat",
  "player_backup", "player", "hero_skin", "hero_role", "hero", "role", "server", "spell", "emblem",
].forEach((n) => D.getCollection(n).drop());

// =====================================================================
// 1. KONSTANTA & HELPER SKEMA
// =====================================================================
const LANES = ["EXP Lane", "Jungle", "Mid Lane", "Gold Lane", "Roam"];
const RANKS = ["Epic", "Legend", "Mythic", "Mythical Honor", "Mythical Glory", "Mythical Immortal"];
const SISI = ["BLUE", "RED"];

// "number" = alias $jsonSchema untuk int, long, double, decimal.
// Dipakai supaya angka dari mongosh maupun driver Node sama-sama lolos.
const str = { bsonType: "string" };
const num0 = { bsonType: "number", minimum: 0 };
const bool = { bsonType: "bool" };

function buatKoleksi(nama, properties, required, cek) {
  const skema = {
    bsonType: "object",
    required: ["_id"].concat(required),
    additionalProperties: false,
    properties: Object.assign({ _id: str }, properties),
  };
  const validator = cek ? { $and: [{ $jsonSchema: skema }].concat(cek) } : { $jsonSchema: skema };
  D.createCollection(nama, { validator, validationLevel: "strict", validationAction: "error" });
}

// =====================================================================
// 2. KOLEKSI + VALIDATOR (15 koleksi)
// =====================================================================
buatKoleksi("server", { nama_server: str }, ["nama_server"]);

buatKoleksi("role", { nama_role: str }, ["nama_role"]);

// harga_bp opsional: tidak ada sumber harga yang konsisten untuk semua hero.
buatKoleksi(
  "hero",
  { nama_hero: str, harga_bp: num0, aktif: bool },
  ["nama_hero", "aktif"]
);

buatKoleksi(
  "hero_role",
  { id_hero: str, id_role: str, jenis_role: { enum: ["Utama", "Sekunder"] } },
  ["id_hero", "id_role", "jenis_role"]
);

// harga_diamond opsional
buatKoleksi(
  "hero_skin",
  {
    id_hero: str,
    nama_skin: str,
    tier: { enum: ["Basic", "Elite", "Epic", "Special", "Legend", "Collector"] },
    harga_diamond: num0,
  },
  ["id_hero", "nama_skin", "tier"]
);

// Battle Spell (dipilih pemain sebelum match, satu per pemain)
buatKoleksi(
  "spell",
  {
    nama_spell: str,
    cooldown_detik: num0,
    level_unlock: { bsonType: "number", minimum: 1 },
    deskripsi: str,
  },
  ["nama_spell", "cooldown_detik", "level_unlock"]
);

// Emblem: 7 set (Common + 6 role). atribut = bonus dasar set tersebut.
buatKoleksi(
  "emblem",
  {
    nama_emblem: str,
    atribut: {
      bsonType: "array",
      items: {
        bsonType: "object",
        required: ["nama", "nilai"],
        additionalProperties: false,
        properties: { nama: str, nilai: { bsonType: "number" }, persen: bool },
      },
    },
  },
  ["nama_emblem"]
);

const propPlayer = {
  nickname: str,
  id_server: str,
  rank: { enum: RANKS },
  lane_utama: { enum: LANES },
};
buatKoleksi("player", propPlayer, ["nickname", "id_server", "rank", "lane_utama"]);
// Salinan struktur player, sengaja dibiarkan kosong (seperti di dump SQL).
buatKoleksi("player_backup", Object.assign({ waktu_backup: { bsonType: "date" } }, propPlayer),
  ["nickname", "id_server", "rank", "lane_utama"]);

buatKoleksi(
  "player_hero_stat",
  {
    id_hero: str,
    id_player: str,
    total_match_hero: num0,
    total_menang: num0,
    mmr_hero: { bsonType: "number", minimum: 0, maximum: 5000 },
  },
  ["id_hero", "id_player", "total_match_hero", "total_menang", "mmr_hero"],
  // Setara CHECK: total_menang tidak boleh melebihi total_match_hero
  [{ $expr: { $lte: ["$total_menang", "$total_match_hero"] } }]
);

buatKoleksi("punya_skin", { id_player: str, id_skin: str }, ["id_player", "id_skin"]);

buatKoleksi(
  "draft_format",
  {
    nama_format: str,
    kategori: { enum: ["Ranked", "Tournament", "Scrim"] },
    deskripsi: str,
    durasi_giliran_detik: { bsonType: "number", minimum: 5, maximum: 300 },
    total_ban: num0,
    total_pick: num0,
    aktif: bool,
    // Urutan langkah disimpan di sini, bukan di kode program.
    urutan: {
      bsonType: "array",
      minItems: 2,
      items: {
        bsonType: "object",
        required: ["turn", "sisi", "tipe", "fase"],
        additionalProperties: false,
        properties: {
          turn: { bsonType: "number", minimum: 1 },
          sisi: { enum: SISI },
          tipe: { enum: ["BAN", "PICK"] },
          fase: str,
        },
      },
    },
  },
  ["nama_format", "kategori", "durasi_giliran_detik", "total_ban", "total_pick", "aktif", "urutan"],
  // Setara CHECK: jumlah langkah = total_ban + total_pick
  [{ $expr: { $eq: [{ $size: "$urutan" }, { $add: ["$total_ban", "$total_pick"] }] } }]
);

buatKoleksi(
  "match",
  {
    id_format: str,
    tanggal_match: { bsonType: "date" },
    status: { enum: ["Berlangsung", "Selesai"] },
    pemenang: { enum: SISI },
    durasi_draft_detik: num0,
  },
  ["id_format", "tanggal_match", "status"],
  // Pemenang hanya boleh ada jika match sudah Selesai
  [{ $or: [{ pemenang: { $exists: false } }, { status: "Selesai" }] }]
);

buatKoleksi(
  "team",
  { id_match: str, nama_tim: str, warna_aksi: { enum: SISI } },
  ["id_match", "nama_tim", "warna_aksi"]
);

buatKoleksi(
  "draft_action",
  {
    id_match: str,
    id_team: str,
    turn_number: { bsonType: "number", minimum: 1 },
    tipe_aksi: { enum: ["BAN", "PICK"] },
    status: { enum: ["Selesai", "Timeout"] },
    id_hero: str,
    id_player: str,
    id_skin: str,
    id_spell: str,
    id_emblem: str,
    lane: { enum: LANES },
    durasi_detik: num0,
    waktu_aksi: { bsonType: "date" },
  },
  ["id_match", "id_team", "turn_number", "tipe_aksi", "status", "waktu_aksi"],
  [
    // Timeout: tanpa hero. Selesai: wajib hero; PICK wajib lane dan pemain.
    {
      $or: [
        { status: "Timeout", id_hero: { $exists: false } },
        {
          status: "Selesai",
          id_hero: { $exists: true },
          $or: [
            { tipe_aksi: "BAN" },
            { tipe_aksi: "PICK", lane: { $exists: true }, id_player: { $exists: true } },
          ],
        },
      ],
    },
    // Skin, battle spell, dan emblem hanya untuk PICK
    {
      $or: [
        { id_skin: { $exists: false }, id_spell: { $exists: false }, id_emblem: { $exists: false } },
        { tipe_aksi: "PICK" },
      ],
    },
  ]
);

// =====================================================================
// 3. INDEX
// =====================================================================
D.server.createIndex({ nama_server: 1 }, { unique: true, name: "uq_server_nama" });
D.role.createIndex({ nama_role: 1 }, { unique: true, name: "uq_role_nama" });
D.hero.createIndex({ nama_hero: 1 }, { unique: true, name: "uq_hero_nama" });
D.spell.createIndex({ nama_spell: 1 }, { unique: true, name: "uq_spell_nama" });
D.emblem.createIndex({ nama_emblem: 1 }, { unique: true, name: "uq_emblem_nama" });
D.draft_format.createIndex({ nama_format: 1 }, { unique: true, name: "uq_format_nama" });

D.hero_role.createIndex({ id_hero: 1, id_role: 1 }, { unique: true, name: "uq_hero_role" });
// Partial unique: tiap hero hanya punya SATU role Utama
D.hero_role.createIndex(
  { id_hero: 1 },
  { unique: true, name: "uq_hero_role_utama", partialFilterExpression: { jenis_role: "Utama" } }
);
D.hero_skin.createIndex({ id_hero: 1 }, { name: "idx_skin_hero" });

D.player.createIndex({ id_server: 1 }, { name: "idx_player_server" });
D.player.createIndex({ nickname: 1 }, { name: "idx_player_nickname" });
D.player_hero_stat.createIndex({ id_hero: 1, id_player: 1 }, { unique: true, name: "uq_stat_hero_player" });
D.punya_skin.createIndex({ id_player: 1, id_skin: 1 }, { unique: true, name: "uq_punya_skin" });

D.match.createIndex({ id_format: 1 }, { name: "idx_match_format" });
D.match.createIndex({ tanggal_match: -1 }, { name: "idx_match_tanggal" });
D.team.createIndex({ id_match: 1, warna_aksi: 1 }, { unique: true, name: "uq_match_sisi" });

// Dua aturan draft yang ditegakkan oleh database:
D.draft_action.createIndex({ id_match: 1, turn_number: 1 }, { unique: true, name: "uq_match_turn" });
D.draft_action.createIndex(
  { id_match: 1, id_hero: 1 },
  { unique: true, name: "uq_match_hero", partialFilterExpression: { id_hero: { $type: "string" } } }
);
D.draft_action.createIndex({ tipe_aksi: 1, id_hero: 1 }, { name: "idx_action_tipe_hero" });
D.draft_action.createIndex({ id_spell: 1 }, { name: "idx_action_spell", partialFilterExpression: { id_spell: { $type: "string" } } });
D.draft_action.createIndex({ id_emblem: 1 }, { name: "idx_action_emblem", partialFilterExpression: { id_emblem: { $type: "string" } } });

// =====================================================================
// 4. SEED
// =====================================================================
// 4.1 Pembangkit angka acak yang deterministik, supaya seed selalu sama.
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(2026);
const pilih = (arr) => arr[Math.floor(rnd() * arr.length)];
const pad = (n, w) => String(n).padStart(w, "0");

// 4.2 Server & role
D.server.insertMany([
  { _id: "S01", nama_server: "Indonesia" },
  { _id: "S02", nama_server: "Malaysia" },
  { _id: "S03", nama_server: "Filipina" },
  { _id: "S04", nama_server: "Singapura" },
]);

const ROLES = ["Tank", "Fighter", "Assassin", "Mage", "Marksman", "Support"];
D.role.insertMany(ROLES.map((r, i) => ({ _id: "R" + pad(i + 1, 2), nama_role: r })));
const idRole = (nama) => "R" + pad(ROLES.indexOf(nama) + 1, 2);

// 4.3 Hero Mobile Legends: [nama, role utama, role sekunder (opsional)], urut berdasarkan tanggal rilis.
// 2016-2023 (123 hero) dari daftar Joytify; 2024-2026 dari esports.gg, VCGamers, dan Playnews.
const HERO = [
  // 2016
  ["Miya", "Marksman"], ["Balmond", "Fighter"], ["Saber", "Assassin"], ["Alice", "Mage", "Tank"],
  ["Nana", "Mage", "Support"], ["Tigreal", "Tank", "Support"], ["Alucard", "Fighter", "Assassin"], ["Karina", "Assassin"],
  ["Akai", "Tank", "Support"], ["Franco", "Tank", "Support"], ["Bane", "Fighter"], ["Bruno", "Marksman"],
  ["Clint", "Marksman"], ["Rafaela", "Support"], ["Eudora", "Mage"], ["Zilong", "Fighter", "Assassin"],
  ["Fanny", "Assassin"], ["Layla", "Marksman"], ["Minotaur", "Tank", "Support"], ["Lolita", "Support", "Tank"],
  ["Hayabusa", "Assassin"], ["Freya", "Fighter"], ["Gord", "Mage"], ["Natalia", "Assassin"],
  ["Kagura", "Mage"], ["Chou", "Fighter"], ["Sun", "Fighter"],
  // 2017
  ["Alpha", "Fighter"], ["Ruby", "Fighter", "Tank"], ["Yi Sun-shin", "Assassin", "Marksman"], ["Moskov", "Marksman"],
  ["Johnson", "Tank"], ["Cyclops", "Mage"], ["Estes", "Support"], ["Hilda", "Fighter", "Tank"],
  ["Aurora", "Mage"], ["Lapu-Lapu", "Fighter"], ["Vexana", "Mage"], ["Roger", "Fighter", "Marksman"],
  ["Karrie", "Marksman"], ["Gatotkaca", "Tank", "Fighter"], ["Harley", "Mage", "Assassin"], ["Irithel", "Marksman"],
  ["Grock", "Tank"], ["Argus", "Fighter"], ["Odette", "Mage"], ["Lancelot", "Assassin"],
  ["Diggie", "Support"], ["Hylos", "Tank"], ["Zhask", "Mage"], ["Helcurt", "Assassin"], ["Pharsa", "Mage"],
  // 2018
  ["Lesley", "Marksman", "Assassin"], ["Jawhead", "Fighter"], ["Angela", "Support"], ["Gusion", "Assassin"],
  ["Valir", "Mage"], ["Martis", "Fighter"], ["Uranus", "Tank"], ["Hanabi", "Marksman"],
  ["Chang'e", "Mage"], ["Kaja", "Fighter", "Support"], ["Selena", "Assassin", "Mage"], ["Aldous", "Fighter"],
  ["Claude", "Marksman"], ["Vale", "Mage"], ["Leomord", "Fighter"], ["Lunox", "Mage"],
  ["Hanzo", "Assassin"], ["Belerick", "Tank"], ["Kimmy", "Marksman", "Mage"], ["Thamuz", "Fighter"],
  ["Harith", "Mage"], ["Minsitthar", "Fighter"], ["Kadita", "Mage", "Assassin"],
  // 2019
  ["Faramis", "Support", "Mage"], ["Badang", "Fighter"], ["Khufra", "Tank", "Support"], ["Granger", "Marksman"],
  ["Guinevere", "Fighter"], ["Esmeralda", "Mage", "Tank"], ["Terizla", "Fighter"], ["X.Borg", "Fighter"],
  ["Ling", "Assassin"], ["Dyrroth", "Fighter"], ["Lylia", "Mage"], ["Baxia", "Tank"],
  ["Masha", "Fighter"], ["Wanwan", "Marksman"], ["Silvanna", "Fighter"],
  // 2020
  ["Cecilion", "Mage"], ["Carmilla", "Support"], ["Atlas", "Tank", "Support"], ["Popol and Kupa", "Marksman"],
  ["Yu Zhong", "Fighter"], ["Luo Yi", "Mage"], ["Khaleed", "Fighter"], ["Benedetta", "Assassin"],
  ["Barats", "Tank", "Fighter"], ["Brody", "Marksman"], ["Mathilda", "Support", "Assassin"],
  // 2021
  ["Yve", "Mage"], ["Paquito", "Fighter"], ["Gloo", "Tank"], ["Beatrix", "Marksman"],
  ["Phoveus", "Fighter"], ["Natan", "Marksman"], ["Aulus", "Fighter"], ["Aamon", "Assassin"],
  ["Valentina", "Mage"], ["Edith", "Tank", "Marksman"], ["Floryn", "Support"],
  // 2022
  ["Yin", "Fighter"], ["Melissa", "Marksman"], ["Xavier", "Mage"], ["Julian", "Fighter", "Mage"],
  ["Fredrinn", "Tank", "Fighter"], ["Joy", "Assassin"],
  // 2023
  ["Novaria", "Mage"], ["Arlott", "Fighter", "Assassin"], ["Ixia", "Marksman"], ["Nolan", "Assassin"], ["Cici", "Fighter"],
  // 2024
  ["Chip", "Support", "Tank"], ["Zhuxin", "Mage"], ["Suyou", "Assassin", "Fighter"], ["Lukas", "Fighter"],
  // 2025
  ["Kalea", "Support", "Fighter"], ["Zetian", "Mage"], ["Obsidia", "Marksman"], ["Sora", "Fighter", "Assassin"],
  // 2026
  ["Marcel", "Support"], ["Hirara", "Assassin"],
];
const idHero = (nama) => "H" + pad(HERO.findIndex((h) => h[0] === nama) + 1, 3);
const utamaHero = {}; // id_hero -> nama role utama
HERO.forEach((h, i) => { utamaHero["H" + pad(i + 1, 3)] = h[1]; });

D.hero.insertMany(HERO.map((h, i) => ({ _id: "H" + pad(i + 1, 3), nama_hero: h[0], aktif: true })));

const heroRole = [];
HERO.forEach((h, i) => {
  heroRole.push({ _id: "HR" + pad(heroRole.length + 1, 4), id_hero: "H" + pad(i + 1, 3), id_role: idRole(h[1]), jenis_role: "Utama" });
  if (h[2]) heroRole.push({ _id: "HR" + pad(heroRole.length + 1, 4), id_hero: "H" + pad(i + 1, 3), id_role: idRole(h[2]), jenis_role: "Sekunder" });
});
D.hero_role.insertMany(heroRole);

// 4.3b Battle Spell (12): [nama, cooldown detik, level unlock, deskripsi] - data game, patch 2.1.90
const SPELL = [
  ["Execute", 90, 1, "Damage true 100 (+10 x level hero) ditambah 13% HP yang hilang pada hero musuh. Cooldown berkurang 40% bila target mati."],
  ["Retribution", 35, 1, "Damage true 750 (+150 x level hero) ke creep atau minion. Wajib untuk jungler karena dibutuhkan untuk membeli item jungle."],
  ["Inspire", 75, 5, "Hingga 6 basic attack dalam 5 detik, attack speed dikali 1,5 dan batas attack speed naik menjadi 500%."],
  ["Sprint", 75, 9, "Movement speed +50% dan kebal slow selama 6 detik."],
  ["Revitalize", 75, 11, "Mata air penyembuh selama 4 detik, memulihkan 2,5% Max HP tiap 0,4 detik untuk sekutu di sekitarnya."],
  ["Aegis", 75, 13, "Perisai 750 (+90 x level hero) selama 5 detik."],
  ["Petrify", 75, 15, "Damage magic 100 (+15 x level hero) ke musuh sekitar, membatu 0,8 detik lalu slow 50% selama 0,8 detik."],
  ["Purify", 90, 17, "Hapus semua debuff (kecuali Suppression), kebal kontrol dan movement speed +15% selama 1,2 detik."],
  ["Flameshot", 50, 19, "Tembakan api ke arah target yang mendorong mundur musuh dan memberi damage magic sesuai jarak."],
  ["Flicker", 120, 21, "Blink sejauh jarak tetap lalu mendapat Physical dan Magic Defense tambahan 5 (+1 x level hero) selama 1 detik."],
  ["Vengeance", 75, 23, "Selama 3 detik, damage yang diterima berkurang 35% dan 25% dari damage yang diterima dipantulkan sebagai damage magic."],
  ["Arrival", 75, 25, "Setelah channel 3 detik, teleport ke turret, base, minion, atau trap sekutu dan mendapat movement speed +60% yang menurun dalam 3 detik."],
];
D.spell.insertMany(SPELL.map((s, i) => ({ _id: "SP" + pad(i + 1, 2), nama_spell: s[0], cooldown_detik: s[1], level_unlock: s[2], deskripsi: s[3] })));
const idSpell = (nama) => "SP" + pad(SPELL.findIndex((s) => s[0] === nama) + 1, 2);

// 4.3c Emblem (7 set): atribut dasar tiap set - data game, patch 2.1.90
const EMBLEM = [
  ["Common", [["Hybrid Regen", 12], ["HP", 275], ["Adaptive Attack", 22]]],
  ["Tank", [["HP", 500], ["Hybrid Defense", 10], ["HP Regen", 4]]],
  ["Assassin", [["Adaptive Penetration", 14], ["Adaptive Attack", 10], ["Movement Speed", 3, true]]],
  ["Mage", [["Magic Power", 30], ["Cooldown Reduction", 5, true], ["Magic Penetration", 8]]],
  ["Fighter", [["Hybrid Lifesteal", 10, true], ["Adaptive Attack", 16], ["Hybrid Defense", 8]]],
  ["Support", [["Healing Effect", 12, true], ["Cooldown Reduction", 10, true], ["Movement Speed", 6, true]]],
  ["Marksman", [["Attack Speed", 15, true], ["Adaptive Attack", 16], ["Adaptive Penetration", 10, true]]],
];
D.emblem.insertMany(EMBLEM.map((e, i) => ({
  _id: "E" + pad(i + 1, 2),
  nama_emblem: e[0],
  atribut: e[1].map((a) => ({ nama: a[0], nilai: a[1], persen: !!a[2] })),
})));
const idEmblem = (nama) => "E" + pad(EMBLEM.findIndex((e) => e[0] === nama) + 1, 2);

// Pilihan spell yang masuk akal per role utama hero (untuk data match contoh).
const SPELL_ROLE = {
  Marksman: ["Inspire", "Flicker", "Purify", "Sprint"],
  Mage: ["Flicker", "Purify", "Petrify", "Flameshot"],
  Fighter: ["Flicker", "Vengeance", "Sprint", "Purify"],
  Tank: ["Flicker", "Arrival", "Aegis", "Vengeance"],
  Support: ["Flicker", "Revitalize", "Arrival", "Aegis"],
  Assassin: ["Flicker", "Execute", "Purify", "Sprint"],
};

// 4.4 Skin: hanya 5 skin Legend yang terverifikasi (daftar skin Legend oneesports.gg).
// Daftar skin lengkap tidak tersedia dari sumber yang bisa dibaca otomatis; tambahkan lewat Admin/API.
const SKIN_LEGEND = [
  ["Conqueror Gord", "Gord"], ["Obsidian Blade Alucard", "Alucard"], ["Cosmic Gleam Gusion", "Gusion"],
  ["Infernal Blaze Valir", "Valir"], ["King of Hell Franco", "Franco"],
];
const skins = SKIN_LEGEND.map(([nama, hero], k) => ({
  _id: "SK" + pad(k + 1, 4), id_hero: idHero(hero), nama_skin: nama, tier: "Legend",
}));
D.hero_skin.insertMany(skins);

// 4.5 Pemain (10 orang: P001-P005 biasa di sisi Blue, P006-P010 di sisi Red pada seed)
const NICK = ["Rynz", "KaizenX", "Bimo", "Arsa", "Nalendra", "Tirta", "Dewangga", "Sakti", "Yuda", "Raka"];
const players = NICK.map((n, i) => ({
  _id: "P" + pad(i + 1, 3),
  nickname: n,
  id_server: i % 5 === 4 ? "S02" : i % 7 === 6 ? "S03" : "S01",
  rank: RANKS[2 + (i % 4)],
  lane_utama: LANES[i % 5],
}));
D.player.insertMany(players);
// player_backup sengaja dikosongkan.

// 4.6 Statistik per hero + kepemilikan skin
// Tiap pemain memiliki 1-2 skin Legend; hero skin itu otomatis masuk daftar hero andalannya.
const statHero = {}; // id_player -> [id_hero]
const statDocs = [];
const punya = [];
players.forEach((p, i) => {
  const idxSkin = [i % 5];
  if (i % 2 === 0) idxSkin.push((i + 1) % 5);
  const dipilih = new Set(idxSkin.map((k) => skins[k].id_hero));
  while (dipilih.size < 8) dipilih.add("H" + pad(1 + Math.floor(rnd() * HERO.length), 3));
  statHero[p._id] = [...dipilih];
  statHero[p._id].forEach((h) => {
    const total = 8 + Math.floor(rnd() * 53);
    const menang = Math.floor(total * (0.35 + rnd() * 0.4));
    statDocs.push({
      _id: "PHS" + pad(statDocs.length + 1, 4),
      id_hero: h, id_player: p._id,
      total_match_hero: total, total_menang: menang,
      mmr_hero: 900 + Math.floor(rnd() * 1300),
    });
  });
  idxSkin.forEach((k) => punya.push({ _id: "PS" + pad(punya.length + 1, 4), id_player: p._id, id_skin: skins[k]._id }));
});
D.player_hero_stat.insertMany(statDocs);
D.punya_skin.insertMany(punya);
const skinMilik = {}; // id_player -> { id_hero: id_skin }
punya.forEach((x) => {
  const s = skins.find((k) => k._id === x.id_skin);
  (skinMilik[x.id_player] = skinMilik[x.id_player] || {})[s.id_hero] = s._id;
});

// 4.7 Format pertandingan: urutan langkah disimpan sebagai data
function susun(...fase) {
  const out = [];
  fase.forEach(([nama, tipe, pola]) => {
    for (const c of pola) out.push({ turn: out.length + 1, sisi: c === "B" ? "BLUE" : "RED", tipe, fase: nama });
  });
  return out;
}
const POLA_PICK = "BRRBBRRBBR"; // 10 pick: B, R-R, B-B, R-R, B-B, R

const FORMAT = [
  {
    _id: "F01", nama_format: "Ranked Legend", kategori: "Ranked",
    deskripsi: "3 ban per tim, lalu 5 pick per tim. Contoh urutan untuk rank Legend.",
    durasi_giliran_detik: 30,
    urutan: susun(["Ban", "BAN", "BRBRBR"], ["Pick", "PICK", POLA_PICK]),
  },
  {
    _id: "F02", nama_format: "Ranked Mythic", kategori: "Ranked",
    deskripsi: "5 ban per tim (bergantian), lalu 5 pick per tim. Contoh urutan untuk rank Mythic ke atas.",
    durasi_giliran_detik: 30,
    urutan: susun(["Ban", "BAN", "BRBRBRBRBR"], ["Pick", "PICK", POLA_PICK]),
  },
  {
    _id: "F03", nama_format: "Tournament", kategori: "Tournament",
    deskripsi: "Dua fase ban dan dua fase pick: ban 1, pick 1, ban 2, pick 2. 5 ban dan 5 pick per tim.",
    durasi_giliran_detik: 30,
    urutan: susun(
      ["Ban 1", "BAN", "BRBRBR"], ["Pick 1", "PICK", "BRRBBR"],
      ["Ban 2", "BAN", "RBRB"], ["Pick 2", "PICK", "RBBR"]
    ),
  },
  {
    _id: "F04", nama_format: "Scrim Latihan", kategori: "Scrim",
    deskripsi: "Format santai untuk latihan: 3 ban per tim dan waktu giliran lebih panjang.",
    durasi_giliran_detik: 60,
    urutan: susun(["Ban", "BAN", "BRBRBR"], ["Pick", "PICK", POLA_PICK]),
  },
].map((f) => Object.assign(f, {
  total_ban: f.urutan.filter((u) => u.tipe === "BAN").length,
  total_pick: f.urutan.filter((u) => u.tipe === "PICK").length,
  aktif: true,
}));
D.draft_format.insertMany(FORMAT);

// 4.8 Match contoh, lengkap dengan langkah draft yang dibangkitkan mengikuti urutan format
const META = ["Fanny", "Ling", "Beatrix", "Valentina", "Paquito", "Khufra", "Lancelot", "Gusion", "Claude", "Pharsa"].map(idHero);

const MATCH = [
  { f: "F02", tgl: "2026-09-12T19:00:00+07:00", biru: "Alpha Esports", merah: "Bravo Gaming", menang: "BLUE" },
  { f: "F03", tgl: "2026-09-26T20:00:00+07:00", biru: "Garuda Five", merah: "Naga Rising", menang: "RED" },
  { f: "F01", tgl: "2026-10-03T16:30:00+07:00", biru: "Tim Sabtu", merah: "Tim Minggu", menang: "RED" },
  { f: "F02", tgl: "2026-10-17T19:30:00+07:00", biru: "Alpha Esports", merah: "Garuda Five", menang: "BLUE" },
  { f: "F03", tgl: "2026-10-31T20:00:00+07:00", biru: "Naga Rising", merah: "Bravo Gaming", menang: "BLUE" },
  { f: "F04", tgl: "2026-11-07T15:00:00+07:00", biru: "Latihan A", merah: "Latihan B", menang: "RED" },
  { f: "F01", tgl: "2026-11-14T18:00:00+07:00", biru: "Tim Sabtu", merah: "Bravo Gaming", menang: "BLUE" },
  // Match yang belum selesai (baru 7 langkah), untuk mencoba fitur "Lanjutkan"
  { f: "F03", tgl: "2026-11-27T21:00:00+07:00", biru: "Alpha Esports", merah: "Naga Rising", sampai: 7 },
];

const matchDocs = [], teamDocs = [], aksiDocs = [];
MATCH.forEach((m, mi) => {
  const f = FORMAT.find((x) => x._id === m.f);
  const idM = "M" + pad(mi + 1, 3);
  const tim = {
    BLUE: { _id: "T" + pad(teamDocs.length + 1, 4), id_match: idM, nama_tim: m.biru, warna_aksi: "BLUE" },
    RED: { _id: "T" + pad(teamDocs.length + 2, 4), id_match: idM, nama_tim: m.merah, warna_aksi: "RED" },
  };
  teamDocs.push(tim.BLUE, tim.RED);

  const pemainSisi = { BLUE: ["P001", "P002", "P003", "P004", "P005"], RED: ["P006", "P007", "P008", "P009", "P010"] };
  const laneSisi = { BLUE: LANES.slice(), RED: LANES.slice() };
  const terpakai = new Set();
  let waktu = new Date(m.tgl).getTime();
  let totalDetik = 0;
  const langkah = f.urutan.slice(0, m.sampai || f.urutan.length);

  langkah.forEach((st) => {
    const aksi = { _id: "A" + pad(aksiDocs.length + 1, 5), id_match: idM, id_team: tim[st.sisi]._id, turn_number: st.turn, tipe_aksi: st.tipe };
    const bebas = () => HERO.map((_, i) => "H" + pad(i + 1, 3)).filter((h) => !terpakai.has(h));

    if (st.tipe === "BAN" && rnd() < 0.04) {
      aksi.status = "Timeout";
      aksi.durasi_detik = f.durasi_giliran_detik;
    } else {
      aksi.status = "Selesai";
      aksi.durasi_detik = 3 + Math.floor(rnd() * (f.durasi_giliran_detik - 3));
      let hero;
      if (st.tipe === "PICK") {
        const pemain = pilih(pemainSisi[st.sisi]);
        pemainSisi[st.sisi] = pemainSisi[st.sisi].filter((x) => x !== pemain);
        const favorit = statHero[pemain].filter((h) => !terpakai.has(h));
        hero = favorit.length && rnd() < 0.7 ? pilih(favorit) : pilih(bebas());
        aksi.id_player = pemain;
        aksi.lane = laneSisi[st.sisi].shift();
        const milik = skinMilik[pemain] && skinMilik[pemain][hero];
        if (milik && rnd() < 0.8) aksi.id_skin = milik;
        // Battle spell dan emblem: jungler selalu Retribution, emblem mengikuti role utama hero
        const role = utamaHero[hero];
        aksi.id_spell = idSpell(aksi.lane === "Jungle" ? "Retribution" : pilih(SPELL_ROLE[role]));
        aksi.id_emblem = idEmblem(role);
      } else {
        const meta = META.filter((h) => !terpakai.has(h));
        hero = meta.length && rnd() < 0.7 ? pilih(meta) : pilih(bebas());
      }
      aksi.id_hero = hero;
      terpakai.add(hero);
    }
    waktu += aksi.durasi_detik * 1000;
    totalDetik += aksi.durasi_detik;
    aksi.waktu_aksi = new Date(waktu);
    aksiDocs.push(aksi);
  });

  const doc = { _id: idM, id_format: m.f, tanggal_match: new Date(m.tgl), status: m.sampai ? "Berlangsung" : "Selesai" };
  if (!m.sampai) { doc.pemenang = m.menang; doc.durasi_draft_detik = totalDetik; }
  matchDocs.push(doc);
});
D.match.insertMany(matchDocs);
D.team.insertMany(teamDocs);
D.draft_action.insertMany(aksiDocs);

// =====================================================================
// 5. VIEW
// =====================================================================
// D1. Papan draft: tiap langkah beserta nama hero, tim, pemain, skin, spell, dan emblem (pengganti JOIN)
D.createView("v_draft_board", "draft_action", [
  { $sort: { id_match: 1, turn_number: 1 } },
  { $lookup: { from: "hero", localField: "id_hero", foreignField: "_id", as: "h" } },
  { $lookup: { from: "team", localField: "id_team", foreignField: "_id", as: "t" } },
  { $lookup: { from: "player", localField: "id_player", foreignField: "_id", as: "p" } },
  { $lookup: { from: "hero_skin", localField: "id_skin", foreignField: "_id", as: "s" } },
  { $lookup: { from: "spell", localField: "id_spell", foreignField: "_id", as: "sp" } },
  { $lookup: { from: "emblem", localField: "id_emblem", foreignField: "_id", as: "em" } },
  {
    $project: {
      id_match: 1, turn_number: 1, tipe_aksi: 1, status: 1, lane: 1, durasi_detik: 1,
      id_hero: 1, id_player: 1, id_skin: 1, id_spell: 1, id_emblem: 1,
      hero: { $first: "$h.nama_hero" },
      tim: { $first: "$t.nama_tim" },
      sisi: { $first: "$t.warna_aksi" },
      pemain: { $first: "$p.nickname" },
      skin: { $first: "$s.nama_skin" },
      spell: { $first: "$sp.nama_spell" },
      emblem: { $first: "$em.nama_emblem" },
    },
  },
]);

// D2. Statistik hero: berapa kali di-ban, di-pick, dan win rate dari player_hero_stat
D.createView("v_hero_stats", "hero", [
  {
    $lookup: {
      from: "draft_action", let: { hid: "$_id" },
      pipeline: [
        { $match: { $expr: { $eq: ["$id_hero", "$$hid"] } } },
        { $group: { _id: "$tipe_aksi", n: { $sum: 1 } } },
      ],
      as: "aksi",
    },
  },
  { $lookup: { from: "player_hero_stat", localField: "_id", foreignField: "id_hero", as: "st" } },
  {
    $addFields: {
      total_ban: { $sum: { $map: { input: { $filter: { input: "$aksi", cond: { $eq: ["$$this._id", "BAN"] } } }, in: "$$this.n" } } },
      total_pick: { $sum: { $map: { input: { $filter: { input: "$aksi", cond: { $eq: ["$$this._id", "PICK"] } } }, in: "$$this.n" } } },
      total_match: { $sum: "$st.total_match_hero" },
      total_menang: { $sum: "$st.total_menang" },
      avg_mmr: { $round: [{ $avg: "$st.mmr_hero" }, 0] },
    },
  },
  {
    $addFields: {
      win_rate: {
        $cond: [{ $gt: ["$total_match", 0] }, { $round: [{ $multiply: [{ $divide: ["$total_menang", "$total_match"] }, 100] }, 1] }, null],
      },
    },
  },
  { $project: { aksi: 0, st: 0 } },
]);

// D3. Match lengkap: EMBEDDING (format, tim, dan seluruh langkah ditanam dalam satu dokumen)
D.createView("v_match_lengkap", "match", [
  { $lookup: { from: "draft_format", localField: "id_format", foreignField: "_id", as: "format" } },
  { $lookup: { from: "team", localField: "_id", foreignField: "id_match", as: "tim" } },
  {
    $lookup: {
      from: "draft_action", let: { mid: "$_id" },
      pipeline: [
        { $match: { $expr: { $eq: ["$id_match", "$$mid"] } } },
        { $sort: { turn_number: 1 } },
        { $lookup: { from: "hero", localField: "id_hero", foreignField: "_id", as: "h" } },
        { $addFields: { hero: { $first: "$h.nama_hero" } } },
        { $project: { h: 0 } },
      ],
      as: "langkah",
    },
  },
  { $addFields: { format: { $first: "$format" } } },
  { $project: { "format.urutan": 0 } },
]);

// =====================================================================
// 6. RINGKASAN
// =====================================================================
print("Selesai. Isi database " + NAMA_DB + ":");
[
  "server", "role", "hero", "hero_role", "hero_skin", "spell", "emblem", "player", "player_backup",
  "player_hero_stat", "punya_skin", "draft_format", "match", "team", "draft_action",
].forEach((n) => print("  " + n.padEnd(18) + D.getCollection(n).countDocuments()));
print("View: v_draft_board, v_hero_stats, v_match_lengkap");
print("Berikutnya: npm run queries, lalu npm start");
