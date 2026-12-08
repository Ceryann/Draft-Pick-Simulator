# Draft Pick Simulator (Mobile Legends)

Proyek mata kuliah Basis Data. Aplikasi web untuk mensimulasikan ban dan pick hero Mobile Legends,
dengan seluruh data disimpan dan diolah di **MongoDB** (19 koleksi).

Sebelum sesi draft dimulai, pengguna **memilih format pertandingan** (Ranked Legend, Ranked Mythic,
Tournament, Scrim Latihan). Urutan ban dan pick tiap format disimpan sebagai data di koleksi
`draft_format`, bukan ditulis di kode program, jadi format baru cukup ditambah sebagai dokumen baru.
Saat pick, pemain juga memilih **battle spell** dan **emblem** (koleksi `spell` dan `emblem`).

Untuk analis turnamen, **tim dan roster dibuat sekali** (halaman Tim & Roster, bisa tempel banyak nama sekaligus)
dan dikelompokkan dalam **turnamen**. Pemain tidak perlu dimasukkan satu per satu untuk tiap match.
Pencatatan draft memakai satu alur terpadu: match bisa langsung dimulai (dengan tanggal hari ini atau tanggal lain
opsional) maupun **Terjadwal** lebih dulu, dan mendukung seri **BO1 / BO3 / BO5 / BO7** (non-Ranked) serta **nama match**
opsional (mis. `Sparing SMA 1 Vs SMA 2`). Timer dan detail pick (pemain, lane, spell, emblem, skin) boleh diisi langsung
saat draft maupun dilengkapi belakangan di halaman **Lengkapi pick**.

## Kebutuhan

- Node.js 18 atau lebih baru
- MongoDB 6 atau lebih baru berjalan di `mongodb://127.0.0.1:27017` (catat versi yang kamu pakai di laporan)
- `mongosh` (untuk menjalankan skrip database)

## Cara menjalankan

```bash
npm install            # pasang express dan driver mongodb
cp .env.example .env   # lalu sesuaikan isinya bila perlu (Windows: copy .env.example .env)
npm run seed           # buat koleksi, validator, index, view, dan data master (bisa diulang dari nol)
npm start              # halaman depan: http://localhost:3000 (aplikasi dan layar login: /app.html)
```

Untuk mencoba query dan bukti index tanpa aplikasi:

```bash
npm run queries        # menjalankan db/draft_pick_queries.js
```

Tes logika tim, roster, dan draft (tanpa MongoDB, memakai database tiruan di `test/`):

```bash
npm test
```

Untuk **mengosongkan data log** (turnamen, tim, pemain, match, langkah draft, statistik, kepemilikan skin) pada database
yang sudah terisi, tanpa menyentuh data master dan tanpa seed ulang:

```bash
npm run bersihkan      # menjalankan db/bersihkan_log.js
```

Data master yang dipertahankan: `server`, `role`, `hero`, `hero_role`, `hero_skin`, `spell`, `emblem`, `draft_format`.
Koleksi, validator, index, dan view tetap utuh. `npm run seed` sendiri sudah menghasilkan database yang bersih
seperti ini (data transaksi kosong).

Database lama perlu di-seed ulang (`npm run seed`) karena skema berubah: ada koleksi `spell` dan `emblem`,
field `id_spell` dan `id_emblem` di `draft_action`, serta `harga_bp` dan `harga_diamond` menjadi opsional.
Perubahan terbaru: koleksi `turnamen` dan `tim_master`, field `id_tim` dan `aktif` di `player` (rank, server, dan
lane utama menjadi opsional), serta `nama_match`, `id_seri`, `bo`, `id_turnamen`, `tahap`, `game_ke` di `match` dan `id_tim_master` di `team`.
Tahap 2 melonggarkan validator `draft_action` (pick tidak lagi wajib pemain dan lane) dan menambah turnamen ke view
`v_match_lengkap`, jadi **seed ulang** (`npm run seed`) juga perlu bila database dibuat sebelum tahap ini.
Tahap 3 (analisis) tidak mengubah skema; ia hanya menambah index `idx_action_player` di `draft_action`. Database tahap 2
tetap berjalan tanpa seed ulang, tetapi analisis pemain akan memindai seluruh `draft_action` sampai index itu dibuat
(`npm run seed` akan membuatnya, atau jalankan `db.draft_action.createIndex({ id_player: 1 }, { name: "idx_action_player", partialFilterExpression: { id_player: { $type: "string" } } })`).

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
db/draft_pick_queries.js   contoh CRUD, operator, aggregation C1-C11, view, explain(), cekReferensi(), lakukanAksi()
server/server.js           endpoint Express (master, match, draft, riwayat, statistik)
server/draftService.js     match (langsung/Terjadwal, BO1/BO3/BO5/BO7), langkah draft, lengkapi pick, undo, tutup match
server/timService.js       turnamen, tim permanen, roster (termasuk tempel banyak pemain)
server/analisisService.js  analisis per tim, turnamen, dan pemain (aggregation pipeline)
test/                      tes node:test, database tiruan dalam memori, dan evaluator aggregation kecil (miniAggregate.js)
public/                    antarmuka (HTML + Bootstrap + JavaScript biasa); index.html = halaman depan, app.html = aplikasi + layar login, logo.svg = logo
```

## Koleksi

| Koleksi | Isi |
| --- | --- |
| `hero`, `role`, `hero_role` | (master) 133 hero Mobile Legends, 6 role, dan role Utama/Sekunder tiap hero |
| `hero_skin` (master), `punya_skin` (log) | Skin hero dan kepemilikan skin pemain |
| `spell` (master) | 12 battle spell: cooldown, level unlock, dan deskripsi efek |
| `emblem` (master) | 7 set emblem (Common, Tank, Assassin, Mage, Fighter, Support, Marksman) beserta atribut dasar |
| `server` (master); `player`, `player_backup`, `player_hero_stat` (log) | Server, pemain (anggota roster tim), dan statistik pemain per hero |
| `turnamen`, `tim_master` (log) | Turnamen dan tim permanen. `player.id_tim` menunjuk ke tim; rank, server, dan lane utama pemain opsional |
| `draft_format` (master); `match`, `team`, `draft_action` (log) | Format, match, tim di dalam match (`team`, salinan nama saat match; `id_tim_master` ke tim permanen), dan tiap langkah ban/pick |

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
| Nama tim dan turnamen tidak boleh ganda, tanpa membedakan huruf besar/kecil ("ONIC" = "Onic") | unique index `uq_tim_nama`, `uq_turnamen_nama` (collation strength 2) |
| Nickname tidak boleh ganda di dalam satu tim | unique index `uq_player_tim_nickname` |
| Tanggal selesai turnamen tidak sebelum tanggal mulai | validator `$or` + `$expr` |
| Status match hanya Terjadwal, Berlangsung, atau Selesai; BO hanya 1, 3, 5, atau 7 | validator `$jsonSchema` (`enum`) |
| Timeout tanpa hero; Selesai wajib hero. Pick boleh hanya berisi hero (pemain dan lane menyusul) | validator `$jsonSchema` + `$or` |
| Pemain, lane, skin, battle spell, dan emblem hanya untuk PICK | validator `$or` |
| Skin hanya bila pemainnya sudah diisi | validator `$or` |
| `total_menang` tidak melebihi `total_match_hero` | validator `$expr` |
| Jumlah langkah format = total ban + total pick | validator `$expr` |
| Referensi antar koleksi | `cekReferensi()` (pengganti foreign key) |

`game_ke` adalah game ke-berapa dalam satu seri. Seri dikenali dari turnamen, tahap, dan pasangan tim yang sama
(sisi Blue/Red bisa bergantian antar game), bukan dari field khusus.

## Fitur

Match baru (nama match opsional, turnamen, tahap, game ke-, BO1/BO3/BO5/BO7, tanggal/jadwal opsional, format, tim Blue
dan Red dari daftar tim), giliran draft (timer dengan Jeda & Timeout otomatis opsional, detail pick boleh diisi langsung
atau menyusul), halaman Lengkapi pick, batalkan langkah terakhir, batalkan match, pencarian dan filter hero, ringkasan
dan tutup match, riwayat dengan filter tanggal, format, turnamen, tim, dan status (serta hapus riwayat), detail match,
profil pemain, statistik (ban, pick, battle spell, emblem, win rate, per lane, per bulan, durasi), dan halaman Admin
untuk hero, role, server, battle spell, emblem, skin, dan format.

**Tim & Roster**: buat tim, lalu tempel daftar pemain, satu per baris, mis. `Kairi, Jungle`. Lane boleh dikosongkan
dan hanya petunjuk (lane yang dimainkan tetap dipilih saat pick). Baris yang salah atau kembar dilewati dan
ditampilkan beserta alasannya. Pemain pengganti ditambah lewat form satu pemain. Pemain atau tim yang sudah
punya riwayat tidak dihapus, hanya dinonaktifkan. **Turnamen**: nama, format bawaan, dan tanggal (opsional).

**Alur match**: (1) isi nama match (opsional), turnamen (opsional), tahap, game ke-, BO (BO1/BO3/BO5/BO7 untuk non-Ranked),
format, dan tim; roster otomatis mengikuti tim. (2) Pilih **Mulai Draft** (bisa isi tanggal pertandingan bila mencatat
pertandingan lampau, atau kosongkan untuk hari ini) maupun **Simpan sebagai terjadwal** lalu **Mulai** saat pertandingan
dimulai (waktu mulai diganti waktu sebenarnya). (3) Pilih hero tiap giliran; tiap langkah langsung tersimpan, dengan timer
yang bisa dijeda serta isian detail pick opsional. (4) Lengkapi pick: pemain (dari roster tim), lane (tidak boleh sama
dalam satu tim), skin (harus milik pemain), battle spell, emblem; bisa juga setelah match ditutup. (5) Tutup match dan
catat pemenang; statistik pemain-hero dihitung dari pick yang pemainnya terisi, dan ikut disesuaikan bila pick
dilengkapi atau diubah setelahnya.
**Durasi** draft dan durasi per giliran dihitung bila dikirim saat draft. Match Terjadwal bisa dibatalkan (dihapus)
selama belum dimulai, match Berlangsung bisa dibatalkan lewat **Batalkan match**, dan riwayat match bisa dihapus.

## Analisis (tahap 3)

Menu **Analisis** punya tiga tampilan; tautannya juga ada di halaman Tim & Roster, Turnamen, dan Profil pemain.

| Tampilan | Isi | Endpoint |
| --- | --- | --- |
| Tim | match, menang-kalah, win rate (total dan per sisi Blue/Red), hasil melawan tiap tim, hero yang di-ban dan di-pick tim itu, hero yang di-ban dan di-pick lawan terhadapnya, win rate per lane dan per pemain | `GET /api/analisis/tim/:id` |
| Turnamen | status match, match per tahap, kemenangan Blue vs Red, klasemen, hero paling sering di-ban dan di-pick, win rate pick, presence hero | `GET /api/analisis/turnamen/:id` |
| Pemain | pick, menang-kalah, hero pool, lane, battle spell dan emblem favorit, pick terbaru beserta hasilnya | `GET /api/analisis/pemain/:id` |

Aturan hitung:

- Hanya match berstatus **Selesai**. Langkah Timeout tidak dihitung karena tidak punya hero.
- **Win rate = menang / match yang pemenangnya dicatat.** Match tanpa pemenang tidak dihitung sebagai kalah; jumlahnya
  ditampilkan sebagai "pemenang belum dicatat". Angka kecil di sebelah persen adalah jumlah match yang dicatat, supaya
  win rate dari 1 atau 2 match tidak terbaca seperti angka yang kuat.
- Detail per lane dan per pemain hanya mencakup pick yang lane atau pemainnya sudah diisi (lewat Lengkapi pick).
- Presence = persen match selesai di turnamen yang memuat hero itu, sebagai ban atau pick.

Semua angka dihitung di MongoDB, bukan di Node: `$lookup` + `$unwind`, `$addFields` dengan `$cond`, `$facet`
(satu join, banyak hasil), `$group`, dan `$project`. Versi mongosh-nya ada di `db/draft_pick_queries.js` bagian **F1-F3**,
lengkap dengan `explain()` yang membuktikan analisis pemain memakai `idx_action_player`.

## Poles antarmuka (tahap 4)
- **Skin**: tab *Skin hero* di Admin (tambah, ubah tier dan harga, hapus; skin yang masih dimiliki pemain tidak bisa dihapus).
  Di profil pemain, skin diberikan dan dilepas lewat `POST /api/players/:id/skins` dan
  `DELETE /api/players/:id/skins/:idSkin` (koleksi `punya_skin`). Hanya skin milik pemain yang bisa dipakai saat pick.
- **Layar draft**: kartu hero bisa dipilih dengan keyboard (Tab, Enter atau Spasi), Enter di kotak cari memilih bila
  hasilnya tinggal satu, giliran diumumkan ke pembaca layar (`aria-live`), dan banner giliran menempel di atas pada ponsel.
- **Statistik**: win rate punya pemilih minimal match (1, 3, 5, 10). Bawaannya **3**, sebelumnya 10, supaya data
  awal tidak tampak kosong. Daftar pemain bisa dicari dengan nickname atau nama tim.
- Perilaku diperiksa di browser (desktop 1280px dan ponsel 390px) dengan API tiruan di atas `fakeDb`. Tampilan visual
  dengan Bootstrap asli belum diperiksa karena CDN tidak terjangkau dari lingkungan pengembangan.

## Autentikasi dan data per analis (tahap 5)

Semua halaman dan endpoint `/api/*` (kecuali setup, login, dan logout) butuh login.

- **Setup awal**: saat database belum punya pengguna, membuka aplikasi menampilkan form *Buat akun admin*. Lakukan ini
  segera setelah `npm start`, sebab selama belum ada pengguna siapa pun yang bisa membuka alamat itu dapat membuat admin
  pertama. Setelah itu tidak ada pendaftaran terbuka: admin membuat akun analis di halaman **Pengguna**.
- **Peran**: `admin` mengelola data master (menu *Data Master*) dan akun, serta melihat data semua analis.
  `analis` hanya melihat dan mengubah tim, pemain, turnamen, match, dan statistik miliknya.
- **Kepemilikan**: field `id_pemilik` ada di tiga dokumen akar (`tim_master`, `turnamen`, `match`). Pemain mengikuti
  timnya, langkah draft mengikuti match-nya. Tim Blue, tim Red, dan turnamen dalam satu match harus satu pemilik.
  Data milik orang lain dijawab **404** (bukan 403) supaya keberadaannya tidak bisa ditebak. Nama tim dan turnamen
  unik **per pemilik** (index `uq_tim_nama` dan `uq_turnamen_nama` kini gabungan `id_pemilik` + nama).
- **Statistik**: ringkasan, hero, spell, emblem, durasi, bulanan, dan analisis hanya menghitung match milik analis.
  Win rate hero untuk admin memakai view `v_hero_stats` (semua data); untuk analis memakai `winrateHero` di
  `analisisService.js` yang bentuk hasilnya sama tetapi dibatasi pada pemain dan match miliknya.
- **Sandi dan sesi**: sandi disimpan sebagai hash **scrypt** dengan salt acak (modul `crypto` bawaan Node, tanpa paket
  tambahan). Login membuat sesi di koleksi `sesi`; yang disimpan hanya SHA-256 dari token, sedangkan token asli ada di
  cookie `HttpOnly` + `SameSite=Lax`. Sesi berlaku `SESI_HARI` hari (bawaan 7) dan dibersihkan otomatis oleh TTL index
  `idx_sesi_kedaluwarsa`. Ganti sandi, reset sandi, mengubah peran, dan menonaktifkan akun mencabut sesi terkait.
- **Perlindungan lain**: 5 kali gagal login (per username + IP) mengunci 5 menit; pesan galat login sama untuk
  username tidak ada dan sandi salah; permintaan pengubah data dari asal (`Origin`) lain ditolak; admin terakhir dan
  akun sendiri tidak bisa dinonaktifkan atau diturunkan.
- **Lewat HTTPS** (mis. dibuka dari luar komputer sendiri): isi `COOKIE_SECURE=true`, dan `TRUST_PROXY=true` bila di
  belakang proxy. Batas percobaan login disimpan di memori proses, jadi hilang bila server dihidupkan ulang.

**Database tahap 1-4 yang sudah berisi data**: jalankan `npm run migrasi` (tidak menghapus apa pun: membuat koleksi
`pengguna` dan `sesi`, menambah `id_pemilik` ke validator, dan mengganti dua unique index menjadi per pemilik), lalu
`npm start` dan buat admin pertama. Semua data lama otomatis menjadi milik admin itu. Database baru cukup `npm run seed`.
Perhatian: `npm run seed` ikut mengosongkan `pengguna` dan `sesi`; `npm run bersihkan` tidak menyentuh akun.

Pengujian: `test/authService.test.js` (hash, login, throttling, sesi, kelola akun, cookie, middleware) dan
`test/akses.test.js` (isolasi data antar analis). Alur layar login diperiksa di browser dengan API tiruan;
**Express dan MongoDB belum dijalankan** (jaringan pengembangan tertutup), jadi urutan middleware di `server.js` dan
validator `pengguna`/`sesi` baru terbukti saat dijalankan sungguhan.

## Catatan

- Skrip database dan logika backend sudah diuji dengan penguji tiruan, **belum dengan MongoDB sungguhan**.
  Jalankan `npm run seed` dan `npm run queries` lebih dulu dan perhatikan galat apa pun.
  Khusus analisis: pipeline dijalankan di tes oleh `test/miniAggregate.js`, evaluator kecil yang hanya
  memahami tahap dan operator yang dipakai. Ia memeriksa logika dan hasil hitungan, **bukan** sintaks atau perilaku
  MongoDB yang asli, jadi `npm run queries` (F1-F3) dan halaman Analisis tetap perlu dicoba di MongoDB sungguhan.
- Statistik win rate dan MMR berasal dari `player_hero_stat`. Koleksi ini kosong pada awalnya dan terisi
  saat match ditutup dengan pemenang dicatat.
- Setelah seed atau `npm run bersihkan`, koleksi `player` kosong. Isi roster lewat halaman Tim & Roster.
- Analisis belum punya filter periode atau tahap, dan belum membandingkan dua tim secara langsung.
