/*
 * bersihkan_log.js
 * Mengosongkan data TRANSAKSI (log) tanpa menyentuh data MASTER.
 *
 * Jalankan (dari folder proyek):
 *   npm run bersihkan
 *
 * Yang dikosongkan (isi dokumennya saja):
 *   turnamen, tim_master, player (roster), player_backup, player_hero_stat, punya_skin,
 *   match, team, draft_action
 *
 * Yang TIDAK disentuh (data master):
 *   server, role, hero, hero_role, hero_skin, spell, emblem, draft_format
 *
 * Koleksi, validator, index, dan view tetap utuh (hanya deleteMany, bukan drop),
 * jadi aplikasi bisa langsung dipakai lagi tanpa seed ulang.
 */

// Nama database dari .env (DB_NAME) lewat scripts/mongosh.js; bawaan: draft_pick
const NAMA_DB = (typeof process !== "undefined" && process.env && process.env.DB_NAME) || "draft_pick";
const D = db.getSiblingDB(NAMA_DB);

// Urutan: anak dulu, induk belakangan (referensi tidak dicek MongoDB, tapi urutan ini tetap rapi).
const TRANSAKSI = [
  "draft_action", "team", "match", "punya_skin", "player_hero_stat", "player_backup", "player",
  "tim_master", "turnamen",
];
const MASTER = ["server", "role", "hero", "hero_role", "hero_skin", "spell", "emblem", "draft_format"];

const ada = new Set(D.getCollectionNames());
const hitung = (n) => (ada.has(n) ? D.getCollection(n).countDocuments() : null);

if (!MASTER.every((n) => ada.has(n))) {
  print('Database "' + NAMA_DB + '" belum berisi data master lengkap. Jalankan dulu: npm run seed');
  quit(1);
}

print('Database: ' + NAMA_DB);
print("\nMengosongkan data transaksi:");
TRANSAKSI.forEach((n) => {
  if (!ada.has(n)) { print("  " + n.padEnd(18) + "(koleksi tidak ada, dilewati)"); return; }
  const sebelum = hitung(n);
  const hapus = D.getCollection(n).deleteMany({}).deletedCount;
  print("  " + n.padEnd(18) + sebelum + " -> " + D.getCollection(n).countDocuments() + "  (dihapus " + hapus + ")");
});

print("\nData master (tidak diubah):");
MASTER.forEach((n) => print("  " + n.padEnd(18) + hitung(n)));
print("\nSelesai. Struktur, validator, index, dan view tetap utuh.");
