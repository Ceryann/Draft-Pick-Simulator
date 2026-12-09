# Draft Pick Simulator (Mobile Legends)

Proyek mata kuliah Basis Data. Aplikasi web untuk mensimulasikan ban dan pick hero Mobile Legends,
dengan seluruh data disimpan dan diolah di **MongoDB** (15 koleksi).

Sebelum sesi draft dimulai, pengguna **memilih format pertandingan** (Ranked Legend, Ranked Mythic,
Tournament, Scrim Latihan). Urutan ban dan pick tiap format disimpan sebagai data di koleksi
`draft_format`, bukan ditulis di kode program, jadi format baru cukup ditambah sebagai dokumen baru.
Saat pick, pemain juga memilih **battle spell** dan **emblem** (koleksi `spell` dan `emblem`).

## Kebutuhan

- Node.js 18 atau lebih baru
- MongoDB 6 atau lebih baru berjalan di `mongodb://127.0.0.1:27017` (catat versi yang kamu pakai di laporan)
- `mongosh` (untuk menjalankan skrip database)

## Cara menjalankan

```bash
npm install            # pasang express dan driver mongodb
cp .env.example .env   # lalu sesuaikan isinya bila perlu (Windows: copy .env.example .env)
npm run seed           # buat koleksi, validator, index, view, dan data master (bisa diulang dari nol)
npm start              # buka http://localhost:3000
```

Untuk mencoba query dan bukti index tanpa aplikasi:

```bash
npm run queries        # menjalankan db/draft_pick_queries.js
```

Untuk **mengosongkan data log** (pemain, tim, match, langkah draft, statistik, kepemilikan skin) pada database
yang sudah terisi, tanpa menyentuh data master dan tanpa seed ulang:

```bash
npm run bersihkan      # menjalankan db/bersihkan_log.js
```

Data master yang dipertahankan: `server`, `role`, `hero`, `hero_role`, `hero_skin`, `spell`, `emblem`, `draft_format`.
Koleksi, validator, index, dan view tetap utuh. `npm run seed` sendiri sudah menghasilkan database yang bersih
seperti ini (data transaksi kosong).

Database lama perlu di-seed ulang (`npm run seed`) karena skema berubah: ada koleksi `spell` dan `emblem`,
field `id_spell` dan `id_emblem` di `draft_action`, serta `harga_bp` dan `harga_diamond` menjadi opsional.

## Konfigurasi (.env)

Semua perintah di atas membaca file `.env` di folder proyek, tanpa flag tambahan.

| Variabel | Bawaan | Fungsi |
| --- | --- | --- |
| `MONGO_URI` | `mongodb://127.0.0.1:27017` | Alamat server MongoDB (boleh memuat user dan sandi) |
| `DB_NAME` | `draft_pick` | Nama database untuk seed, query, dan server |
| `PORT` | `3000` | Port aplikasi web |

- Variabel yang sudah diset di terminal lebih diutamakan daripada `.env`, mis. `PORT=4000 npm start`.
- Jika `.env` tidak ada, nilai bawaan dipakai.
- `.env` masuk `.gitignore` supaya sandi tidak ikut ter-commit; yang dibagikan adalah `.env.example`.
- `mongosh` tidak membaca `.env` sendiri, jadi `npm run seed` dan `npm run queries` lewat `scripts/mongosh.js`
  yang memuat `.env` lebih dulu. Menjalankan `mongosh --file ...` langsung memakai `draft_pick` sebagai nama database.

## Struktur

```
.env.example               contoh konfigurasi (salin menjadi .env)
scripts/mongosh.js         pembungkus: memuat .env lalu menjalankan mongosh
server/loadEnv.js          pemuat .env tanpa dependensi
db/draft_pick_mongo.js     skema, validator $jsonSchema, unique index, view, seed data master
db/bersihkan_log.js        mengosongkan data transaksi, data master tetap
db/draft_pick_queries.js   contoh CRUD, operator, aggregation C1-C10, view, explain(), cekReferensi(), lakukanAksi()
server/server.js           endpoint Express (master, match, draft, riwayat, statistik)
server/draftService.js     logika draft: langkah berikutnya, undo, tutup match
public/                    antarmuka (HTML + Bootstrap + JavaScript biasa)
```

## Koleksi

| Koleksi | Isi |
| --- | --- |
| `hero`, `role`, `hero_role` | (master) 133 hero Mobile Legends, 6 role, dan role Utama/Sekunder tiap hero |
| `hero_skin` (master), `punya_skin` (log) | Skin hero dan kepemilikan skin pemain |
| `spell` (master) | 12 battle spell: cooldown, level unlock, dan deskripsi efek |
| `emblem` (master) | 7 set emblem (Common, Tank, Assassin, Mage, Fighter, Support, Marksman) beserta atribut dasar |
| `server` (master); `player`, `player_backup`, `player_hero_stat` (log) | Server, pemain, dan statistik pemain per hero |
| `draft_format` (master); `match`, `team`, `draft_action` (log) | Format, match, tim, dan tiap langkah ban/pick |

Koleksi **master** diisi oleh `npm run seed`. Koleksi **log** (transaksi) dimulai kosong dan terisi dari pemakaian aplikasi.

## Sumber data

Halaman resmi `mobilelegends.com/hero` dirender lewat JavaScript, sehingga isinya tidak bisa dibaca
otomatis. Data diambil dari sumber lain yang bisa dibaca:

- **Hero dan role**: daftar hero Joytify (123 hero, 2016-2023), esports.gg dan VCGamers (2024-2025),
  Playnews (Sora, Marcel, Hirara). Total 133 hero sampai Hirara (Juni 2026). Role Utama adalah role pertama
  di sumber, Sekunder adalah role kedua. Sumbernya situs panduan, bukan data resmi Moonton, sehingga
  sebagian role bisa berbeda dari tampilan di dalam game. Koreksi lewat halaman Admin.
- **Battle spell dan emblem**: mlbbhub.com (patch 2.1.90). Talent emblem belum dimasukkan.
- **Skin**: hanya 5 skin Legend yang terverifikasi (Conqueror Gord, Obsidian Blade Alucard, Cosmic Gleam Gusion,
  Infernal Blaze Valir, King of Hell Franco). Daftar skin lengkap tidak tersedia dari sumber yang bisa dibaca;
  tambahkan lewat `POST /api/master/hero_skin`.
- **Harga hero (BP) dan harga skin (diamond)**: tidak diisi karena sumber saling bertentangan. Field ini opsional.
- Hero Collie (hero ke-134) belum
  dimasukkan karena belum rilis di server utama pada sumber yang dipakai.

## Format pertandingan bawaan (data contoh, bisa diubah)

| Format | Ban | Pick | Urutan |
| --- | --- | --- | --- |
| Ranked Legend | 3 per tim | 5 per tim | ban B,R,B,R,B,R lalu pick B,R,R,B,B,R,R,B,B,R |
| Ranked Mythic | 5 per tim | 5 per tim | ban bergantian 10 langkah, lalu pick seperti di atas |
| Tournament | 5 per tim | 5 per tim | Ban 1 (6), Pick 1 (6), Ban 2 (4), Pick 2 (4) |
| Scrim Latihan | 3 per tim | 5 per tim | seperti Legend, waktu giliran 60 detik |

Urutan dan jumlah ban di atas adalah **contoh**. Cocokkan dengan aturan yang ingin kamu tiru
dengan mengedit bagian `FORMAT` di `db/draft_pick_mongo.js` lalu menjalankan `npm run seed` lagi.

## Aturan yang ditegakkan database

| Aturan | Penegak |
| --- | --- |
| Satu hero hanya sekali per match (ban atau pick) | unique index `uq_match_hero` |
| Nomor giliran tidak boleh ganda | unique index `uq_match_turn` |
| Satu Blue dan satu Red per match | unique index `uq_match_sisi` |
| Nama hero, role, server, spell, emblem, dan format tidak boleh ganda | unique index `uq_*_nama` |
| Timeout tanpa hero; Selesai wajib hero; pick wajib lane dan pemain | validator `$jsonSchema` + `$or` |
| Skin, battle spell, dan emblem hanya untuk PICK | validator `$or` |
| `total_menang` tidak melebihi `total_match_hero` | validator `$expr` |
| Jumlah langkah format = total ban + total pick | validator `$expr` |
| Referensi antar koleksi | `cekReferensi()` (pengganti foreign key) |

## Fitur

Pilih format, setup tim dan pemain, giliran draft dengan timer dan Timeout otomatis (pick dilengkapi pilihan
skin, battle spell, dan emblem), batalkan langkah terakhir, pencarian dan filter hero, ringkasan dan tutup match,
riwayat dengan filter tanggal dan format, detail match, profil pemain, statistik (ban, pick, battle spell,
emblem, win rate, per lane, per bulan, durasi), dan halaman Admin untuk hero, role, server, battle spell,
emblem, dan format.

## Catatan

- Skrip database dan logika backend sudah diuji dengan penguji tiruan, **belum dengan MongoDB sungguhan**.
  Jalankan `npm run seed` dan `npm run queries` lebih dulu dan perhatikan galat apa pun.
- Statistik win rate dan MMR berasal dari `player_hero_stat`. Koleksi ini kosong pada awalnya dan terisi
  saat match ditutup dengan pemenang dicatat.
- Setelah seed atau `npm run bersihkan`, koleksi `player` kosong. Setup match butuh lima pemain per sisi, dan
  saat ini belum ada endpoint atau form untuk menambah pemain lewat aplikasi, jadi pemain harus dimasukkan
  langsung ke koleksi `player` (mis. lewat mongosh) agar match bisa dibuat.
