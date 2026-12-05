/*
 * migrasi_tahap5.js
 * Menyiapkan database tahap 1-4 yang SUDAH berisi data untuk autentikasi (tahap 5), tanpa menghapus apa pun.
 *
 * Jalankan (dari folder proyek):
 *   npm run migrasi
 *
 * Yang dilakukan (aman diulang):
 *   1. Membuat koleksi pengguna dan sesi (validator + index, termasuk TTL index sesi) bila belum ada.
 *   2. Menambah field opsional id_pemilik ke validator tim_master, turnamen, dan match.
 *   3. Mengganti unique index uq_tim_nama dan uq_turnamen_nama dari "nama" menjadi "pemilik + nama".
 *   4. Menambah index idx_match_pemilik.
 *
 * Data lama belum punya pemilik. Saat akun admin pertama dibuat (halaman login, setup awal), semua tim, turnamen,
 * dan match tanpa pemilik otomatis menjadi milik admin itu. Untuk database baru, cukup npm run seed.
 */

const NAMA_DB = (typeof process !== "undefined" && process.env && process.env.DB_NAME) || "draft_pick";
const D = db.getSiblingDB(NAMA_DB);
const BEDA_HURUF = { locale: "en", strength: 2 };
const ada = new Set(D.getCollectionNames());

if (!["tim_master", "turnamen", "match"].every((n) => ada.has(n))) {
  print('Database "' + NAMA_DB + '" belum diisi. Jalankan dulu: npm run seed');
  quit(1);
}

const str = { bsonType: "string" };
const bool = { bsonType: "bool" };

function buatKoleksi(nama, properties, required) {
  if (ada.has(nama)) { print("  " + nama.padEnd(12) + "sudah ada, dilewati"); return; }
  D.createCollection(nama, {
    validator: {
      $jsonSchema: {
        bsonType: "object", required: ["_id"].concat(required), additionalProperties: false,
        properties: Object.assign({ _id: str }, properties),
      },
    },
    validationLevel: "strict", validationAction: "error",
  });
  print("  " + nama.padEnd(12) + "dibuat");
}

print("Database: " + NAMA_DB);
print("\n1. Koleksi baru");
buatKoleksi("pengguna", {
  username: { bsonType: "string", pattern: "^[a-z0-9][a-z0-9_.-]{2,29}$" },
  nama: { bsonType: "string", minLength: 1, maxLength: 60 },
  sandi_hash: { bsonType: "string", minLength: 20 },
  peran: { enum: ["admin", "analis"] },
  aktif: bool,
  dibuat: { bsonType: "date" },
  terakhir_masuk: { bsonType: "date" },
}, ["username", "nama", "sandi_hash", "peran", "aktif", "dibuat"]);
buatKoleksi("sesi", {
  id_pengguna: str, dibuat: { bsonType: "date" }, kedaluwarsa: { bsonType: "date" },
}, ["id_pengguna", "dibuat", "kedaluwarsa"]);

print("\n2. Validator: tambah id_pemilik");
["tim_master", "turnamen", "match"].forEach((nama) => {
  const validator = D.getCollectionInfos({ name: nama })[0].options.validator;
  const skema = validator.$jsonSchema || validator.$and.find((x) => x.$jsonSchema).$jsonSchema;
  if (skema.properties.id_pemilik) { print("  " + nama.padEnd(12) + "sudah punya id_pemilik"); return; }
  skema.properties.id_pemilik = str;
  D.runCommand({ collMod: nama, validator, validationLevel: "strict", validationAction: "error" });
  print("  " + nama.padEnd(12) + "id_pemilik ditambahkan");
});

print("\n3. Index");
function gantiUnik(koleksi, nama, kunciBaru) {
  const lama = D.getCollection(koleksi).getIndexes().find((i) => i.name === nama);
  if (lama && lama.key.id_pemilik) { print("  " + nama.padEnd(18) + "sudah per pemilik"); return; }
  if (lama) D.getCollection(koleksi).dropIndex(nama);
  D.getCollection(koleksi).createIndex(kunciBaru, { unique: true, name: nama, collation: BEDA_HURUF });
  print("  " + nama.padEnd(18) + "diganti menjadi per pemilik");
}
gantiUnik("tim_master", "uq_tim_nama", { id_pemilik: 1, nama_tim: 1 });
gantiUnik("turnamen", "uq_turnamen_nama", { id_pemilik: 1, nama_turnamen: 1 });
D.pengguna.createIndex({ username: 1 }, { unique: true, name: "uq_pengguna_username" });
D.sesi.createIndex({ kedaluwarsa: 1 }, { expireAfterSeconds: 0, name: "idx_sesi_kedaluwarsa" });
D.sesi.createIndex({ id_pengguna: 1 }, { name: "idx_sesi_pengguna" });
D.match.createIndex({ id_pemilik: 1, tanggal_match: -1 }, { name: "idx_match_pemilik" });
print("  uq_pengguna_username, idx_sesi_kedaluwarsa (TTL), idx_sesi_pengguna, idx_match_pemilik: siap");

const tanpa = (n) => D.getCollection(n).countDocuments({ id_pemilik: { $exists: false } });
print("\nData lama tanpa pemilik: tim_master " + tanpa("tim_master") + ", turnamen " + tanpa("turnamen") + ", match " + tanpa("match"));
print("Selesai. Jalankan npm start, lalu buat akun admin pertama di halaman login; data lama otomatis menjadi miliknya.");
