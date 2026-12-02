# Draft Pick Simulator (Mobile Legends)

Proyek mata kuliah Basis Data. Aplikasi web untuk mensimulasikan ban dan pick hero Mobile Legends,
dengan seluruh data disimpan dan diolah di **MongoDB** (13 koleksi = 13 tabel di ERD).

Sebelum sesi draft dimulai, pengguna **memilih format pertandingan** (Ranked Legend, Ranked Mythic,
Tournament, Scrim Latihan). Urutan ban dan pick tiap format disimpan sebagai data di koleksi
`draft_format`, bukan ditulis di kode program, jadi format baru cukup ditambah sebagai dokumen baru.

## Kebutuhan

- Node.js 18 atau lebih baru
- MongoDB 6 atau lebih baru berjalan di `mongodb://127.0.0.1:27017` (catat versi yang kamu pakai di laporan)
- `mongosh` (untuk menjalankan skrip database)

## Cara menjalankan

```bash
npm install            # pasang express dan driver mongodb
cp .env.example .env   # lalu sesuaikan isinya bila perlu (Windows: copy .env.example .env)
npm run seed           # buat koleksi, validator, index, view, dan data contoh (bisa diulang dari nol)
npm start              # buka http://localhost:3000
```

Untuk mencoba query dan bukti index tanpa aplikasi:

```bash
npm run queries        # menjalankan db/draft_pick_queries.js
```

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
db/draft_pick_mongo.js     skema, validator $jsonSchema, unique index, view, seed
db/draft_pick_queries.js   contoh CRUD, operator, aggregation C1-C9, view, explain(), cekReferensi(), lakukanAksi()
server/server.js           endpoint Express (master, match, draft, riwayat, statistik)
server/draftService.js     logika draft: langkah berikutnya, undo, tutup match
public/                    antarmuka (HTML + Bootstrap + JavaScript biasa)
```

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
| Timeout tanpa hero; Selesai wajib hero; pick wajib lane dan pemain | validator `$jsonSchema` + `$or` |
| `total_menang` tidak melebihi `total_match_hero` | validator `$expr` |
| Jumlah langkah format = total ban + total pick | validator `$expr` |
| Referensi antar koleksi | `cekReferensi()` (pengganti foreign key) |

## Fitur

Pilih format, setup tim dan pemain, giliran draft dengan timer dan Timeout otomatis, batalkan langkah
terakhir, pencarian dan filter hero, ringkasan dan tutup match, riwayat dengan filter tanggal dan format,
detail match, profil pemain, statistik (ban, pick, win rate, per lane, per bulan, durasi), dan halaman
Admin untuk hero, role, server, dan format.

## Catatan

- Skrip database dan logika backend sudah diuji dengan penguji tiruan, **belum dengan MongoDB sungguhan**.
  Jalankan `npm run seed` dan `npm run queries` lebih dulu dan perhatikan galat apa pun.
- Statistik win rate dan MMR berasal dari `player_hero_stat`. Seed memakai angka contoh, dan statistik
  bertambah saat match ditutup dengan pemenang dicatat.
- Nama hero, harga, skin, dan pemain di seed adalah data contoh, bukan data resmi Mobile Legends.
