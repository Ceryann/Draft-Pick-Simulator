/*
 * draft_pick_mongo.js
 * Skema, validator, index, seed, dan view untuk Draft Pick Simulator (Mobile Legends).
 *
 * Cara menjalankan (dari folder proyek):
 *   mongosh "mongodb://127.0.0.1:27017" --file db/draft_pick_mongo.js
 *
 * Skrip ini bisa dijalankan ulang dari nol: semua koleksi dan view dihapus lalu dibuat lagi.
 * Isinya: 13 koleksi (sama dengan 13 tabel di ERD), validator $jsonSchema, unique index,
 * 3 view, dan data seed.
 *
 * Catatan:
 * - Urutan ban/pick TIDAK ditulis di kode aplikasi. Setiap format pertandingan
 *   (Ranked Legend, Ranked Mythic, Tournament, Scrim) adalah satu dokumen di draft_format
 *   yang menyimpan urutan langkahnya sendiri.
 * - Angka harga hero, urutan ban tiap rank, dan nama skin adalah data contoh.
 *   Sesuaikan dengan aturan yang ingin ditiru (lewat halaman Admin atau updateOne).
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
  "player_backup", "player", "hero_skin", "hero_role", "hero", "role", "server",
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
// 2. KOLEKSI + VALIDATOR (13 koleksi)
// =====================================================================
buatKoleksi("server", { nama_server: str }, ["nama_server"]);

buatKoleksi("role", { nama_role: str }, ["nama_role"]);

buatKoleksi(
  "hero",
  { nama_hero: str, harga_bp: num0, aktif: bool },
  ["nama_hero", "harga_bp", "aktif"]
);

buatKoleksi(
  "hero_role",
  { id_hero: str, id_role: str, jenis_role: { enum: ["Utama", "Sekunder"] } },
  ["id_hero", "id_role", "jenis_role"]
);

buatKoleksi(
  "hero_skin",
  {
    id_hero: str,
    nama_skin: str,
    tier: { enum: ["Basic", "Elite", "Epic", "Special", "Legend", "Collector"] },
    harga_diamond: num0,
  },
  ["id_hero", "nama_skin", "tier", "harga_diamond"]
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
    // Skin hanya untuk PICK
    { $or: [{ id_skin: { $exists: false } }, { tipe_aksi: "PICK" }] },
  ]
);

// =====================================================================
// 3. INDEX
// =====================================================================
D.server.createIndex({ nama_server: 1 }, { unique: true, name: "uq_server_nama" });
D.role.createIndex({ nama_role: 1 }, { unique: true, name: "uq_role_nama" });
D.hero.createIndex({ nama_hero: 1 }, { unique: true, name: "uq_hero_nama" });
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

// 4.3 Hero: [nama, harga BP, role utama, role sekunder]
const HERO = [
  ["Layla", 6500, "Marksman"], ["Miya", 6500, "Marksman"], ["Tigreal", 15000, "Tank", "Fighter"],
  ["Franco", 15000, "Tank"], ["Eudora", 15000, "Mage"], ["Alucard", 15000, "Fighter", "Assassin"],
  ["Zilong", 15000, "Fighter", "Assassin"], ["Saber", 15000, "Assassin"], ["Nana", 6500, "Mage", "Support"],
  ["Balmond", 6500, "Fighter"], ["Bruno", 15000, "Marksman"], ["Clint", 15000, "Marksman"],
  ["Karina", 15000, "Assassin", "Mage"], ["Gusion", 24000, "Assassin", "Mage"], ["Lancelot", 24000, "Assassin", "Fighter"],
  ["Chou", 24000, "Fighter", "Assassin"], ["Kagura", 24000, "Mage"], ["Lunox", 32000, "Mage"],
  ["Johnson", 24000, "Tank", "Support"], ["Estes", 15000, "Support"], ["Angela", 24000, "Support"],
  ["Hayabusa", 24000, "Assassin"], ["Fanny", 32000, "Assassin"], ["Ling", 32000, "Assassin"],
  ["Beatrix", 32000, "Marksman"], ["Claude", 32000, "Marksman"], ["Khufra", 24000, "Tank"],
  ["Atlas", 24000, "Tank", "Mage"], ["Valentina", 32000, "Mage"], ["Paquito", 32000, "Fighter"],
  ["Yu Zhong", 24000, "Fighter"], ["Pharsa", 32000, "Mage"], ["Harley", 24000, "Assassin", "Mage"],
  ["Selena", 24000, "Assassin", "Mage"], ["Wanwan", 32000, "Marksman"],
];
const idHero = (nama) => "H" + pad(HERO.findIndex((h) => h[0] === nama) + 1, 3);

D.hero.insertMany(HERO.map((h, i) => ({ _id: "H" + pad(i + 1, 3), nama_hero: h[0], harga_bp: h[1], aktif: true })));

const heroRole = [];
HERO.forEach((h, i) => {
  heroRole.push({ _id: "HR" + pad(heroRole.length + 1, 4), id_hero: "H" + pad(i + 1, 3), id_role: idRole(h[2]), jenis_role: "Utama" });
  if (h[3]) heroRole.push({ _id: "HR" + pad(heroRole.length + 1, 4), id_hero: "H" + pad(i + 1, 3), id_role: idRole(h[3]), jenis_role: "Sekunder" });
});
D.hero_role.insertMany(heroRole);

// 4.4 Skin (nama contoh): hero berindeks genap punya skin, sebagian punya dua
const TIER = ["Elite", "Epic", "Special", "Legend", "Collector"];
const TEMA = ["Starlight", "Neon Strike", "Crimson Dawn", "Void Walker", "Aurora", "Iron Dragon"];
const skins = [];
HERO.forEach((h, i) => {
  if (i % 2 === 1) return;
  const jumlah = i % 4 === 0 ? 2 : 1;
  for (let k = 0; k < jumlah; k++) {
    const tier = TIER[(i + k) % TIER.length];
    skins.push({
      _id: "SK" + pad(skins.length + 1, 4),
      id_hero: "H" + pad(i + 1, 3),
      nama_skin: h[0] + " " + TEMA[(i + k) % TEMA.length],
      tier,
      harga_diamond: 149 + ((i * 37 + k * 90) % 5) * 100,
    });
  }
});
D.hero_skin.insertMany(skins);
const skinPerHero = {};
skins.forEach((s) => (skinPerHero[s.id_hero] = skinPerHero[s.id_hero] || []).push(s));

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
const statHero = {}; // id_player -> [id_hero]
const statDocs = [];
const punya = [];
players.forEach((p) => {
  const dipilih = new Set();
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
    if (skinPerHero[h] && rnd() < 0.6) {
      punya.push({ _id: "PS" + pad(punya.length + 1, 4), id_player: p._id, id_skin: skinPerHero[h][0]._id });
    }
  });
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
// D1. Papan draft: tiap langkah beserta nama hero, tim, pemain, dan skin (pengganti JOIN)
D.createView("v_draft_board", "draft_action", [
  { $sort: { id_match: 1, turn_number: 1 } },
  { $lookup: { from: "hero", localField: "id_hero", foreignField: "_id", as: "h" } },
  { $lookup: { from: "team", localField: "id_team", foreignField: "_id", as: "t" } },
  { $lookup: { from: "player", localField: "id_player", foreignField: "_id", as: "p" } },
  { $lookup: { from: "hero_skin", localField: "id_skin", foreignField: "_id", as: "s" } },
  {
    $project: {
      id_match: 1, turn_number: 1, tipe_aksi: 1, status: 1, lane: 1, durasi_detik: 1,
      id_hero: 1, id_player: 1, id_skin: 1,
      hero: { $first: "$h.nama_hero" },
      tim: { $first: "$t.nama_tim" },
      sisi: { $first: "$t.warna_aksi" },
      pemain: { $first: "$p.nickname" },
      skin: { $first: "$s.nama_skin" },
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
  "server", "role", "hero", "hero_role", "hero_skin", "player", "player_backup",
  "player_hero_stat", "punya_skin", "draft_format", "match", "team", "draft_action",
].forEach((n) => print("  " + n.padEnd(18) + D.getCollection(n).countDocuments()));
print("View: v_draft_board, v_hero_stats, v_match_lengkap");
print("Berikutnya: npm run queries, lalu npm start");
