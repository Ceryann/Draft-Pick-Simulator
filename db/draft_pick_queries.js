/*
 * draft_pick_queries.js
 * Contoh method CRUD, operator query, aggregation pipeline, view, index/explain,
 * serta fungsi pengganti foreign key dan stored procedure.
 *
 * Jalankan SETELAH draft_pick_mongo.js. Database hasil seed hanya berisi data master, jadi query
 * yang membaca data transaksi (match, langkah draft, pemain) mengembalikan hasil kosong sampai
 * aplikasi dipakai (bagian D1, D3, E1, E2 dilewati bila belum ada match).
 *   mongosh "mongodb://127.0.0.1:27017" --file db/draft_pick_queries.js
 *
 * Isi:
 *   Fungsi  : cekReferensi(), lakukanAksi(), batalkanAksiTerakhir(), tutupMatch()
 *   A1-A4   : find, findOne, insert/update/replace/bulkWrite/delete (A4 memakai koleksi hero_demo)
 *   B1-B4   : operator query dan paginasi
 *   C1-C11  : aggregation pipeline
 *   D1-D3   : view
 *   E1-E2   : index dan explain()
 *   F1-F3   : analisis per tim, turnamen, dan pemain (tahap 3)
 */

// Nama database dari .env (DB_NAME) lewat scripts/mongosh.js; bawaan: draft_pick
const NAMA_DB = (typeof process !== "undefined" && process.env && process.env.DB_NAME) || "draft_pick";
const D = db.getSiblingDB(NAMA_DB);
const JUDUL = (t) => print("\n=== " + t + " ===");

// Match tertua yang ada (null bila database masih bersih), dipakai bagian D dan E.
const MATCH_UJI = D.match.find({}, { _id: 1 }).sort({ tanggal_match: 1 }).limit(1).toArray()[0];
const ID_MATCH = MATCH_UJI ? MATCH_UJI._id : null;
const TANPA_MATCH = "(dilewati: belum ada data match. Buat satu match lewat aplikasi lalu jalankan ulang.)";

// =====================================================================
// FUNGSI (pengganti FOREIGN KEY dan STORED PROCEDURE)
// =====================================================================

// Pengganti FOREIGN KEY: MongoDB tidak memeriksa referensi, jadi kita periksa sendiri.
const REFERENSI = [
  ["draft_action", "id_skin", "hero_skin"], ["draft_action", "id_player", "player"],
  ["draft_action", "id_hero", "hero"], ["draft_action", "id_match", "match"],
  ["draft_action", "id_team", "team"], ["draft_action", "id_spell", "spell"],
  ["draft_action", "id_emblem", "emblem"], ["hero_role", "id_hero", "hero"],
  ["hero_role", "id_role", "role"], ["hero_skin", "id_hero", "hero"],
  ["match", "id_format", "draft_format"], ["match", "id_turnamen", "turnamen"],
  ["player", "id_server", "server"], ["player", "id_tim", "tim_master"],
  ["team", "id_tim_master", "tim_master"], ["turnamen", "id_format", "draft_format"],
  ["player_hero_stat", "id_hero", "hero"], ["player_hero_stat", "id_player", "player"],
  ["punya_skin", "id_player", "player"], ["punya_skin", "id_skin", "hero_skin"],
  ["team", "id_match", "match"],
];

function cekReferensi() {
  let yatim = 0;
  REFERENSI.forEach(([dari, field, ke]) => {
    const hasil = D.getCollection(dari).aggregate([
      { $match: { [field]: { $exists: true } } },
      { $lookup: { from: ke, localField: field, foreignField: "_id", as: "x" } },
      { $match: { x: { $size: 0 } } },
      { $project: { _id: 1, [field]: 1 } },
    ]).toArray();
    hasil.forEach((d) => print("  REFERENSI YATIM: " + dari + "." + field + " = " + d[field] + " (dokumen " + d._id + ")"));
    yatim += hasil.length;
  });
  print(yatim === 0 ? "cekReferensi: semua " + REFERENSI.length + " referensi valid." : "cekReferensi: " + yatim + " referensi yatim.");
  return yatim;
}

// Pembuat _id berurutan, mis. "A00136". numericOrdering supaya A99999 < A100000.
function idBerikut(koleksi, awalan, lebar) {
  const terakhir = D.getCollection(koleksi).find({}, { _id: 1 })
    .collation({ locale: "en_US", numericOrdering: true }).sort({ _id: -1 }).limit(1).toArray()[0];
  const n = terakhir ? parseInt(terakhir._id.slice(awalan.length), 10) + 1 : 1;
  return awalan + String(n).padStart(lebar, "0");
}

// Pengganti STORED PROCEDURE: satu langkah draft = satu dokumen, jadi atomik.
// Aturan hero ganda / nomor giliran ganda ditolak oleh unique index, bukan oleh kode ini.
function lakukanAksi(idMatch, a) {
  const m = D.match.findOne({ _id: idMatch });
  if (!m) throw new Error("Match tidak ditemukan: " + idMatch);
  if (m.status !== "Berlangsung") throw new Error("Match sudah ditutup");
  const f = D.draft_format.findOne({ _id: m.id_format });
  const n = D.draft_action.countDocuments({ id_match: idMatch });
  const langkah = f.urutan[n];
  if (!langkah) throw new Error("Semua langkah draft sudah selesai");
  const tim = D.team.findOne({ id_match: idMatch, warna_aksi: langkah.sisi });

  const doc = {
    _id: idBerikut("draft_action", "A", 5), id_match: idMatch, id_team: tim._id,
    turn_number: langkah.turn, tipe_aksi: langkah.tipe,
    status: a.timeout ? "Timeout" : "Selesai",
    waktu_aksi: new Date(),
  };
  if (m.mode !== "Replay") doc.durasi_detik = a.durasi_detik || 0; // replay tidak punya timer
  if (!a.timeout) {
    doc.id_hero = a.id_hero;
    if (langkah.tipe === "PICK") {
      // Pemain dan lane boleh menyusul (diisi setelah draft selesai)
      if (a.id_player) doc.id_player = a.id_player;
      if (a.lane) doc.lane = a.lane;
      if (a.id_skin) doc.id_skin = a.id_skin;
      if (a.id_spell) doc.id_spell = a.id_spell;
      if (a.id_emblem) doc.id_emblem = a.id_emblem;
    }
  }
  D.draft_action.insertOne(doc); // error 11000 (unique) atau 121 (validator) jika melanggar aturan
  return doc;
}

// Undo: hapus langkah terakhir selama match belum ditutup
function batalkanAksiTerakhir(idMatch) {
  const m = D.match.findOne({ _id: idMatch });
  if (!m || m.status !== "Berlangsung") throw new Error("Match tidak ada atau sudah ditutup");
  const terakhir = D.draft_action.find({ id_match: idMatch }).sort({ turn_number: -1 }).limit(1).toArray()[0];
  if (!terakhir) throw new Error("Belum ada langkah");
  D.draft_action.deleteOne({ _id: terakhir._id });
  return terakhir;
}

// Tutup match: hitung durasi_draft dengan $group (hanya match Live), isi pemenang bila dicatat
function tutupMatch(idMatch, pemenang) {
  const m = D.match.findOne({ _id: idMatch });
  const set = { status: "Selesai" };
  if (m && m.mode !== "Replay") {
    const total = D.draft_action.aggregate([
      { $match: { id_match: idMatch } },
      { $group: { _id: null, detik: { $sum: "$durasi_detik" } } },
    ]).toArray()[0];
    set.durasi_draft_detik = total ? total.detik : 0;
  }
  if (pemenang) set.pemenang = pemenang;
  return D.match.updateOne({ _id: idMatch }, { $set: set });
}

// =====================================================================
// A. METHOD CRUD
// =====================================================================
JUDUL("A1. find + operator $in, $regex, $or (daftar dan pencarian hero)");
printjson(D.hero.find(
  { $or: [{ nama_hero: { $regex: "^a", $options: "i" } }, { _id: { $in: ["H001", "H002"] } }] },
  { nama_hero: 1 }
).sort({ nama_hero: 1 }).limit(12).toArray());

JUDUL("A2. findOne: format pertandingan Tournament dan 3 langkah pertamanya");
const fmt = D.draft_format.findOne({ nama_format: "Tournament" }, { nama_format: 1, durasi_giliran_detik: 1, urutan: { $slice: 3 } });
printjson(fmt);

JUDUL("A3. find: semua format aktif beserta jumlah ban dan pick");
printjson(D.draft_format.find({ aktif: true }, { nama_format: 1, total_ban: 1, total_pick: 1 }).toArray());

// A4 memakai koleksi sementara supaya data seed tidak berubah.
JUDUL("A4. insertMany, updateMany, findOneAndUpdate, replaceOne, bulkWrite, deleteMany (hero_demo)");
const demo = D.getCollection("hero_demo");
demo.drop();
demo.insertMany([
  { _id: "X1", nama_hero: "Hero Uji 1", harga_bp: 6500, aktif: true },
  { _id: "X2", nama_hero: "Hero Uji 2", harga_bp: 15000, aktif: true },
  { _id: "X3", nama_hero: "Hero Uji 3", harga_bp: 24000, aktif: true },
]);
print("updateMany  (harga >= 15000 jadi nonaktif): " + demo.updateMany({ harga_bp: { $gte: 15000 } }, { $set: { aktif: false } }).modifiedCount + " dokumen");
print("findOneAndUpdate (X1 naik harga, mengembalikan dokumen baru):");
printjson(demo.findOneAndUpdate({ _id: "X1" }, { $inc: { harga_bp: 500 } }, { returnDocument: "after" }));
print("replaceOne  (X2 diganti penuh): " + demo.replaceOne({ _id: "X2" }, { nama_hero: "Hero Uji 2 (revisi)", harga_bp: 32000, aktif: true }).modifiedCount + " dokumen");
printjson(demo.bulkWrite([
  { insertOne: { document: { _id: "X4", nama_hero: "Hero Uji 4", harga_bp: 6500, aktif: true } } },
  { updateOne: { filter: { _id: "X3" }, update: { $set: { aktif: true } } } },
  { deleteOne: { filter: { _id: "X1" } } },
]));
print("deleteMany  (semua yang aktif: false atau harga > 30000): " + demo.deleteMany({ $or: [{ aktif: false }, { harga_bp: { $gt: 30000 } }] }).deletedCount + " dokumen");
demo.drop();

// =====================================================================
// B. OPERATOR QUERY & PAGINASI
// =====================================================================
JUDUL("B1. $gte, $ne: match setelah 1 Oktober 2026 yang bukan format F04");
printjson(D.match.find({ tanggal_match: { $gte: ISODate("2026-10-01T00:00:00+07:00") }, id_format: { $ne: "F04" } }, { id_format: 1, status: 1 }).toArray());

JUDUL("B2. $exists: langkah draft yang berstatus Timeout (tidak punya id_hero)");
printjson(D.draft_action.find({ id_hero: { $exists: false } }, { id_match: 1, turn_number: 1, status: 1 }).toArray());

JUDUL("B3. sort + skip + limit: paginasi riwayat match (halaman 2, 3 per halaman)");
printjson(D.match.find({}, { tanggal_match: 1, status: 1 }).sort({ tanggal_match: -1 }).skip(3).limit(3).toArray());

JUDUL("B4. $regex + $in: hero berawalan huruf tertentu dengan role Mage atau Support");
const idMageSupport = D.role.find({ nama_role: { $in: ["Mage", "Support"] } }).toArray().map((r) => r._id);
const heroMS = D.hero_role.distinct("id_hero", { id_role: { $in: idMageSupport } });
printjson(D.hero.find({ _id: { $in: heroMS }, nama_hero: /^[A-L]/ }, { nama_hero: 1 }).sort({ nama_hero: 1 }).toArray());

// =====================================================================
// C. AGGREGATION PIPELINE
// =====================================================================
JUDUL("C1. 10 hero paling sering di-ban (dan di-pick): $match, $group, $lookup, $unwind, $project, $sort");
["BAN", "PICK"].forEach((tipe) => {
  print("-- " + tipe);
  printjson(D.draft_action.aggregate([
    { $match: { tipe_aksi: tipe, id_hero: { $exists: true } } },
    { $group: { _id: "$id_hero", total: { $sum: 1 } } },
    { $lookup: { from: "hero", localField: "_id", foreignField: "_id", as: "h" } },
    { $unwind: "$h" },
    { $project: { _id: 0, hero: "$h.nama_hero", total: 1 } },
    { $sort: { total: -1, hero: 1 } },
    { $limit: 10 },
  ]).toArray());
});

JUDUL("C2. Durasi giliran per format: $avg, $min, $max");
printjson(D.draft_action.aggregate([
  { $match: { status: "Selesai" } },
  { $lookup: { from: "match", localField: "id_match", foreignField: "_id", as: "m" } },
  { $unwind: "$m" },
  { $group: { _id: "$m.id_format", rata2: { $avg: "$durasi_detik" }, tercepat: { $min: "$durasi_detik" }, terlama: { $max: "$durasi_detik" } } },
  { $project: { rata2: { $round: ["$rata2", 1] }, tercepat: 1, terlama: 1 } },
  { $sort: { _id: 1 } },
]).toArray());

JUDUL("C3. Win rate dan kategori hero: $addFields, $cond, $round");
printjson(D.player_hero_stat.aggregate([
  { $group: { _id: "$id_hero", main: { $sum: "$total_match_hero" }, menang: { $sum: "$total_menang" } } },
  { $addFields: { win_rate: { $round: [{ $multiply: [{ $divide: ["$menang", "$main"] }, 100] }, 1] } } },
  { $addFields: { kategori: { $cond: [{ $gte: ["$win_rate", 55] }, "Tinggi", { $cond: [{ $gte: ["$win_rate", 48] }, "Sedang", "Rendah"] }] } } },
  { $sort: { win_rate: -1 } }, { $limit: 5 },
]).toArray());

JUDUL("C4. Skin yang dimiliki tiap pemain: $lookup dua tingkat + $push");
printjson(D.punya_skin.aggregate([
  { $lookup: { from: "hero_skin", localField: "id_skin", foreignField: "_id", as: "s" } },
  { $unwind: "$s" },
  { $group: { _id: "$id_player", skin: { $push: "$s.nama_skin" }, jumlah: { $sum: 1 } } },
  { $lookup: { from: "player", localField: "_id", foreignField: "_id", as: "p" } },
  { $project: { _id: 0, pemain: { $first: "$p.nickname" }, jumlah: 1, skin: 1 } },
  { $sort: { jumlah: -1 } }, { $limit: 3 },
]).toArray());

JUDUL("C5. Jumlah match dan rata-rata durasi draft per format: $group + $lookup");
printjson(D.match.aggregate([
  { $match: { status: "Selesai" } },
  { $group: { _id: "$id_format", jumlah_match: { $sum: 1 }, rata2_detik: { $avg: "$durasi_draft_detik" } } },
  { $lookup: { from: "draft_format", localField: "_id", foreignField: "_id", as: "f" } },
  { $project: { _id: 0, format: { $first: "$f.nama_format" }, jumlah_match: 1, rata2_detik: { $round: ["$rata2_detik", 0] } } },
  { $sort: { jumlah_match: -1 } },
]).toArray());

JUDUL("C6. Jumlah match per bulan: $dateToString");
printjson(D.match.aggregate([
  { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$tanggal_match", timezone: "Asia/Jakarta" } }, jumlah: { $sum: 1 } } },
  { $sort: { _id: 1 } },
]).toArray());

JUDUL("C7. Ringkasan halaman statistik dalam satu query: $facet, $count");
printjson(D.draft_action.aggregate([
  {
    $facet: {
      total_ban: [{ $match: { tipe_aksi: "BAN", status: "Selesai" } }, { $count: "n" }],
      total_pick: [{ $match: { tipe_aksi: "PICK", status: "Selesai" } }, { $count: "n" }],
      total_timeout: [{ $match: { status: "Timeout" } }, { $count: "n" }],
      per_lane: [{ $match: { lane: { $exists: true } } }, { $group: { _id: "$lane", n: { $sum: 1 } } }, { $sort: { n: -1 } }],
    },
  },
]).toArray());

JUDUL("C8. Sebaran hero per role utama: $match, $group, $lookup");
printjson(D.hero_role.aggregate([
  { $match: { jenis_role: "Utama" } },
  { $group: { _id: "$id_role", jumlah: { $sum: 1 } } },
  { $lookup: { from: "role", localField: "_id", foreignField: "_id", as: "r" } },
  { $project: { _id: 0, role: { $first: "$r.nama_role" }, jumlah: 1 } },
  { $sort: { jumlah: -1 } },
]).toArray());

JUDUL("C9. Hero andalan pemain pertama (MMR di atas batas): $lookup dengan pipeline dan let");
printjson(D.player.aggregate([
  { $limit: 1 }, // pemain pertama yang ada (kosong bila belum ada pemain)
  {
    $lookup: {
      from: "player_hero_stat", let: { pid: "$_id", batas: 1800 },
      pipeline: [
        { $match: { $expr: { $and: [{ $eq: ["$id_player", "$$pid"] }, { $gte: ["$mmr_hero", "$$batas"] }] } } },
        { $lookup: { from: "hero", localField: "id_hero", foreignField: "_id", as: "h" } },
        { $project: { _id: 0, hero: { $first: "$h.nama_hero" }, mmr_hero: 1 } },
        { $sort: { mmr_hero: -1 } },
      ],
      as: "andalan",
    },
  },
  { $project: { nickname: 1, andalan: 1 } },
]).toArray());

JUDUL("C10. Battle spell dan emblem yang paling sering dipakai: $group + $lookup");
[["spell", "id_spell", "nama_spell"], ["emblem", "id_emblem", "nama_emblem"]].forEach(([koleksi, field, label]) => {
  print("-- " + koleksi);
  printjson(D.draft_action.aggregate([
    { $match: { [field]: { $exists: true } } },
    { $group: { _id: "$" + field, total: { $sum: 1 } } },
    { $lookup: { from: koleksi, localField: "_id", foreignField: "_id", as: "x" } },
    { $unwind: "$x" },
    { $project: { _id: 0, nama: "$x." + label, total: 1 } },
    { $sort: { total: -1, nama: 1 } },
    { $limit: 5 },
  ]).toArray());
});

JUDUL("C11. Roster tiap tim (pemain aktif): $lookup dengan pipeline, $count, $project");
printjson(D.tim_master.aggregate([
  {
    $lookup: {
      from: "player", let: { tid: "$_id" },
      pipeline: [
        { $match: { $expr: { $eq: ["$id_tim", "$$tid"] }, aktif: { $ne: false } } },
        { $sort: { nickname: 1 } },
        { $project: { _id: 0, nickname: 1, lane_utama: 1 } },
      ],
      as: "roster",
    },
  },
  { $project: { _id: 0, nama_tim: 1, jumlah_pemain: { $size: "$roster" }, roster: 1 } },
  { $sort: { nama_tim: 1 } },
]).toArray());

// =====================================================================
// D. VIEW
// =====================================================================
JUDUL("D1. v_draft_board: papan draft satu match (termasuk spell dan emblem)");
if (!ID_MATCH) print(TANPA_MATCH); else printjson(D.v_draft_board.find({ id_match: ID_MATCH }, { _id: 0, turn_number: 1, sisi: 1, tipe_aksi: 1, hero: 1, pemain: 1, lane: 1, spell: 1, emblem: 1 }).sort({ turn_number: 1 }).skip(6).limit(6).toArray());

JUDUL("D2. v_hero_stats: 5 hero dengan ban terbanyak");
printjson(D.v_hero_stats.find({}, { nama_hero: 1, total_ban: 1, total_pick: 1, win_rate: 1 }).sort({ total_ban: -1 }).limit(5).toArray());

JUDUL("D3. v_match_lengkap (embedding): format, tim, dan jumlah langkah satu match");
const lengkap = ID_MATCH && D.v_match_lengkap.findOne({ _id: ID_MATCH });
if (!lengkap) print(TANPA_MATCH); else printjson({ id: lengkap._id, format: lengkap.format.nama_format, tim: lengkap.tim.map((t) => t.warna_aksi + ": " + t.nama_tim), jumlah_langkah: lengkap.langkah.length });

// =====================================================================
// E. INDEX & EXPLAIN
// =====================================================================
function tahapan(plan) {
  // Telusuri winningPlan sampai ketemu IXSCAN/COLLSCAN
  let p = plan.queryPlanner.winningPlan, hasil = [];
  while (p) { hasil.push(p.stage + (p.indexName ? "(" + p.indexName + ")" : "")); p = p.inputStage || (p.inputStages && p.inputStages[0]); }
  return hasil.join(" -> ");
}

JUDUL("E1. explain(): pencarian langkah satu match memakai uq_match_turn");
const e1 = D.draft_action.find({ id_match: ID_MATCH || "-", turn_number: 5 }).explain("executionStats");
print("rencana: " + tahapan(e1) + " | dokumen diperiksa: " + e1.executionStats.totalDocsExamined);

JUDUL("E2. Bukti unique index: menyisipkan hero ganda ditolak MongoDB");
try {
  const sudah = ID_MATCH && D.draft_action.findOne({ id_match: ID_MATCH, id_hero: { $exists: true } });
  if (!sudah) throw { code: "LEWATI" };
  D.draft_action.insertOne({
    _id: "A99999", id_match: ID_MATCH, id_team: sudah.id_team, turn_number: 99, tipe_aksi: "BAN",
    status: "Selesai", id_hero: sudah.id_hero, durasi_detik: 1, waktu_aksi: new Date(),
  });
  print("TIDAK SEHARUSNYA SAMPAI SINI");
} catch (e) {
  if (e.code === "LEWATI") print("Hero ganda: " + TANPA_MATCH);
  else print("Ditolak seperti yang diharapkan: kode " + e.code + " (" + (e.message.match(/index: (\w+)/) || [])[1] + ")");
}
try {
  // Skin adalah milik pemain: PICK dengan skin tetapi tanpa pemain ditolak validator
  D.draft_action.insertOne({ _id: "A99998", id_match: "M001", id_team: "T0001", turn_number: 98, tipe_aksi: "PICK", status: "Selesai", id_hero: "H020", id_skin: "SK001", waktu_aksi: new Date() });
  print("TIDAK SEHARUSNYA SAMPAI SINI");
} catch (e) {
  print("PICK dengan skin tanpa pemain ditolak validator: kode " + e.code);
}
try {
  D.draft_action.insertOne({ _id: "A99997", id_match: "M001", id_team: "T0001", turn_number: 97, tipe_aksi: "BAN", status: "Selesai", id_hero: "H021", id_spell: "SP10", durasi_detik: 1, waktu_aksi: new Date() });
  print("TIDAK SEHARUSNYA SAMPAI SINI");
} catch (e) {
  print("BAN dengan battle spell ditolak validator: kode " + e.code);
}

// =====================================================================
// F. ANALISIS PER TIM, TURNAMEN, DAN PEMAIN (tahap 3)
//    Pipeline yang sama dipakai aplikasi (server/analisisService.js). Hanya match berstatus Selesai;
//    win rate = menang / match yang pemenangnya dicatat. Kosong bila belum ada match selesai.
// =====================================================================
const gabung = (from, localField, as) => [
  { $lookup: { from, localField, foreignField: "_id", as } },
  { $unwind: "$" + as },
];
const satu = (kondisi) => ({ $cond: [kondisi, 1, 0] });
const hitung = { n: { $sum: 1 }, dicatat: { $sum: "$dicatat" }, menang: { $sum: "$menang" } };
const PEMENANG_ADA = { $in: [{ $ifNull: ["$m.pemenang", ""] }, ["BLUE", "RED"]] };

const TIM_UJI = D.tim_master.find({}, { _id: 1 }).sort({ _id: 1 }).limit(1).toArray()[0];
JUDUL("F1. Analisis tim: $lookup, $unwind, $addFields, $cond, $facet (ringkasan, sisi, lawan, ban, pick)");
if (!TIM_UJI) print("(dilewati: belum ada tim. Buat tim dan match lewat aplikasi lalu jalankan ulang.)");
else {
  const milik = (tipe) => ({ milik: true, "a.tipe_aksi": tipe });
  const hero10 = (saring) => [
    { $match: saring },
    { $group: { _id: "$a.id_hero", n: { $sum: 1 } } },
    ...gabung("hero", "_id", "h"),
    { $project: { _id: 0, hero: "$h.nama_hero", n: 1 } },
    { $sort: { n: -1, hero: 1 } }, { $limit: 10 },
  ];
  printjson(D.team.aggregate([
    { $match: { id_tim_master: TIM_UJI._id } },
    ...gabung("match", "id_match", "m"),
    { $match: { "m.status": "Selesai" } },
    { $lookup: { from: "draft_action", localField: "id_match", foreignField: "id_match", as: "a" } },
    { $unwind: "$a" },
    { $match: { "a.status": "Selesai" } }, // langkah Timeout tidak punya hero
    {
      $addFields: {
        milik: { $eq: ["$a.id_team", "$_id"] }, // false = langkah milik lawan
        dicatat: satu(PEMENANG_ADA), menang: satu({ $eq: ["$m.pemenang", "$warna_aksi"] }),
      },
    },
    {
      $facet: {
        ban_sendiri: hero10(milik("BAN")),
        ban_lawan: hero10({ milik: false, "a.tipe_aksi": "BAN" }),
        pick_sendiri: [
          { $match: milik("PICK") },
          { $group: Object.assign({ _id: "$a.id_hero" }, hitung) },
          ...gabung("hero", "_id", "h"),
          { $project: { _id: 0, hero: "$h.nama_hero", n: 1, dicatat: 1, menang: 1 } },
          { $sort: { n: -1, hero: 1 } }, { $limit: 10 },
        ],
        per_lane: [
          { $match: Object.assign({ "a.lane": { $exists: true } }, milik("PICK")) },
          { $group: Object.assign({ _id: "$a.lane" }, hitung) }, { $sort: { n: -1 } },
        ],
      },
    },
  ]).toArray());
}

const TURNAMEN_UJI = D.turnamen.find({}, { _id: 1 }).sort({ _id: 1 }).limit(1).toArray()[0];
JUDUL("F2. Klasemen turnamen: $lookup ke team, $group per tim permanen, $lookup nama tim");
if (!TURNAMEN_UJI) print("(dilewati: belum ada turnamen.)");
else printjson(D.match.aggregate([
  { $match: { id_turnamen: TURNAMEN_UJI._id, status: "Selesai" } },
  { $lookup: { from: "team", localField: "_id", foreignField: "id_match", as: "t" } },
  { $unwind: "$t" },
  {
    $addFields: {
      dicatat: satu({ $in: [{ $ifNull: ["$pemenang", ""] }, ["BLUE", "RED"]] }),
      menang: satu({ $eq: ["$pemenang", "$t.warna_aksi"] }),
    },
  },
  { $group: Object.assign({ _id: "$t.id_tim_master" }, hitung) },
  ...gabung("tim_master", "_id", "tm"),
  { $project: { _id: 0, tim: "$tm.nama_tim", main: "$n", dicatat: 1, menang: 1, kalah: { $subtract: ["$dicatat", "$menang"] } } },
  { $sort: { menang: -1, main: -1, tim: 1 } },
]).toArray());

const PEMAIN_UJI = D.draft_action.find({ id_player: { $exists: true } }, { id_player: 1 }).limit(1).toArray()[0];
JUDUL("F3. Analisis pemain: hero pool dan pick per lane dalam satu $facet");
if (!PEMAIN_UJI) print("(dilewati: belum ada pick yang pemainnya diisi. Lengkapi pick lewat aplikasi.)");
else {
  const f3 = D.draft_action.aggregate([
    { $match: { id_player: PEMAIN_UJI.id_player, tipe_aksi: "PICK", status: "Selesai" } },
    ...gabung("match", "id_match", "m"),
    { $match: { "m.status": "Selesai" } },
    ...gabung("team", "id_team", "t"),
    { $addFields: { dicatat: satu(PEMENANG_ADA), menang: satu({ $eq: ["$m.pemenang", "$t.warna_aksi"] }) } },
    {
      $facet: {
        hero: [
          { $group: Object.assign({ _id: "$id_hero" }, hitung) },
          ...gabung("hero", "_id", "h"),
          { $project: { _id: 0, hero: "$h.nama_hero", n: 1, dicatat: 1, menang: 1 } },
          { $sort: { n: -1, hero: 1 } }, { $limit: 5 },
        ],
        lane: [
          { $match: { lane: { $exists: true } } },
          { $group: Object.assign({ _id: "$lane" }, hitung) }, { $sort: { n: -1 } },
        ],
      },
    },
  ]).toArray();
  printjson(f3);
  const e3 = D.draft_action.find({ id_player: PEMAIN_UJI.id_player, tipe_aksi: "PICK" }).explain("executionStats");
  print("explain F3: " + tahapan(e3) + " | dokumen diperiksa: " + e3.executionStats.totalDocsExamined + " (memakai idx_action_player)");
}

JUDUL("Pemeriksaan referensi");
cekReferensi();
