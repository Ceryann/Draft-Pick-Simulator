'use strict';
const path = require('path');
const express = require('express');
const { MongoClient } = require('mongodb');
const { loadEnv, samarkanUri } = require('./loadEnv');
const envInfo = loadEnv(); // harus dipanggil sebelum membaca process.env
const svc = require('./draftService');
const timSvc = require('./timService');
const analisisSvc = require('./analisisService');
const authSvc = require('./authService');
const akses = require('./akses');

const { AppError } = svc;
const URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';
const DB_NAME = process.env.DB_NAME || 'draft_pick';
const PORT = parseInt(process.env.PORT, 10) || 3000;
const SECURE = process.env.COOKIE_SECURE === 'true'; // true bila diakses lewat HTTPS

const h = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const angka = (v, def, min, max) => Math.min(max, Math.max(min, parseInt(v, 10) || def));
const tanggal = (s, akhir) => (/^\d{4}-\d{2}-\d{2}$/.test(s || '') ? new Date(s + (akhir ? 'T23:59:59.999+07:00' : 'T00:00:00+07:00')) : null);

// Konfigurasi CRUD data master (F1, F2)
const MASTER = {
  hero: { prefix: 'H', lebar: 3, field: ['nama_hero', 'harga_bp', 'aktif'], anak: [['draft_action', 'id_hero'], ['player_hero_stat', 'id_hero']] },
  role: { prefix: 'R', lebar: 2, field: ['nama_role'], anak: [['hero_role', 'id_role']] },
  server: { prefix: 'S', lebar: 2, field: ['nama_server'], anak: [['player', 'id_server']] },
  hero_skin: { prefix: 'SK', lebar: 4, field: ['id_hero', 'nama_skin', 'tier', 'harga_diamond'], anak: [['punya_skin', 'id_skin'], ['draft_action', 'id_skin']] },
  spell: { prefix: 'SP', lebar: 2, field: ['nama_spell', 'cooldown_detik', 'level_unlock', 'deskripsi'], anak: [['draft_action', 'id_spell']] },
  emblem: { prefix: 'E', lebar: 2, field: ['nama_emblem'], anak: [['draft_action', 'id_emblem']] },
  draft_format: { prefix: 'F', lebar: 2, field: ['aktif'], anak: [['match', 'id_format']] },
};
const ANGKA = ['harga_bp', 'harga_diamond', 'cooldown_detik', 'level_unlock'];

function ambilField(cfg, body) {
  const out = {};
  cfg.field.forEach((f) => {
    if (body[f] === undefined) return;
    if (ANGKA.includes(f)) {
      if (body[f] === '' || body[f] === null) return; // kosong = tidak diisi (harga bersifat opsional)
      out[f] = Number(body[f]);
    } else if (f === 'aktif') out[f] = body[f] === true || body[f] === 'true';
    else out[f] = typeof body[f] === 'string' ? body[f].trim() : body[f];
  });
  return out;
}

function buatApp(db, { secure = SECURE, trustProxy = process.env.TRUST_PROXY === 'true' } = {}) {
  svc.init(db);
  timSvc.init(db);
  analisisSvc.init(db);
  authSvc.init(db);
  akses.init(db);
  const c = (n) => db.collection(n);

  const app = express();
  app.disable('x-powered-by');
  if (trustProxy) app.set('trust proxy', 1); // di belakang proxy HTTPS: req.ip dan cookie Secure
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'same-origin');
    next();
  });
  app.use(express.json({ limit: '100kb' }));
  app.use(express.static(path.join(__dirname, '..', 'public')));

  // ---------------- Autentikasi (tahap 5) ----------------
  // Urutan penting: rute publik (setup, login, logout) didaftarkan SEBELUM wajibMasuk; semua rute /api setelahnya
  // hanya bisa diakses setelah login. Halaman statis (layar login) tetap terbuka.
  const wajibAdmin = authSvc.wajibAdmin;
  const wajibAnalis = authSvc.wajibAnalis;
  app.use('/api', authSvc.periksaAsal);
  app.get('/api/auth/status', h(async (req, res) => res.json(await authSvc.status())));
  app.post('/api/auth/setup', h(async (req, res) => {
    const r = await authSvc.setupAdmin(req.body);
    const sesi = await authSvc.login({ username: r.pengguna.username, sandi: req.body.sandi }, req.ip);
    res.setHeader('Set-Cookie', authSvc.cookieMasuk(sesi.token, sesi.maxAgeMs, secure));
    res.status(201).json({ pengguna: sesi.pengguna, diserahkan: r.diserahkan });
  }));
  app.post('/api/auth/register', h(async (req, res) => {
    const p = await authSvc.daftarAkun(req.body);
    const sesi = await authSvc.login({ username: p.username, sandi: req.body.sandi }, req.ip);
    res.setHeader('Set-Cookie', authSvc.cookieMasuk(sesi.token, sesi.maxAgeMs, secure));
    res.status(201).json({ pengguna: sesi.pengguna });
  }));
  app.post('/api/auth/login', h(async (req, res) => {
    const sesi = await authSvc.login(req.body, req.ip);
    res.setHeader('Set-Cookie', authSvc.cookieMasuk(sesi.token, sesi.maxAgeMs, secure));
    res.json({ pengguna: sesi.pengguna });
  }));
  app.post('/api/auth/logout', h(async (req, res) => {
    await authSvc.logout(authSvc.tokenDari(req));
    res.setHeader('Set-Cookie', authSvc.cookieHapus(secure));
    res.json({ keluar: true });
  }));

  app.use('/api', authSvc.wajibMasuk({ secure }));
  app.get('/api/auth/saya', (req, res) => res.json({ pengguna: req.pelaku }));
  app.post('/api/auth/sandi', h(async (req, res) => res.json(await authSvc.gantiSandi(req.pelaku, req.idSesi, req.body))));
  app.get('/api/pengguna', wajibAdmin, h(async (req, res) => res.json(await authSvc.daftarPengguna())));
  app.post('/api/pengguna', wajibAdmin, h(async (req, res) => res.status(201).json(await authSvc.buatPengguna(req.body))));
  app.put('/api/pengguna/:id', wajibAdmin, h(async (req, res) => res.json(await authSvc.ubahPengguna(req.pelaku, req.params.id, req.body))));
  app.delete('/api/pengguna/:id', wajibAdmin, h(async (req, res) => res.json(await authSvc.hapusPengguna(req.pelaku, req.params.id))));

  // Pemeriksaan kepemilikan per rute: analis hanya boleh menyentuh data miliknya (lihat akses.js).
  const cek = (fn) => h(async (req, res, next) => { await fn(req.pelaku, req.params.id); next(); });
  const cekTim = cek(akses.pastikanTim), cekTurnamen = cek(akses.pastikanTurnamen);
  const cekMatch = cek(akses.pastikanMatch), cekPemain = cek(akses.pastikanPemain);

  // ---------------- Data referensi ----------------
  app.get('/api/formats', h(async (req, res) => {
    const filter = req.query.semua ? {} : { aktif: true };
    res.json(await c('draft_format').find(filter).sort({ _id: 1 }).toArray());
  }));
  app.get('/api/roles', h(async (req, res) => res.json(await c('role').find().sort({ _id: 1 }).toArray())));
  app.get('/api/servers', h(async (req, res) => res.json(await c('server').find().sort({ _id: 1 }).toArray())));
  app.get('/api/spells', h(async (req, res) => res.json(await c('spell').find().sort({ _id: 1 }).toArray())));
  app.get('/api/emblems', h(async (req, res) => res.json(await c('emblem').find().sort({ _id: 1 }).toArray())));
  app.get('/api/lanes', (req, res) => res.json(svc.LANES));

  // F8: cari dan filter hero berdasarkan nama dan role
  app.get('/api/heroes', h(async (req, res) => {
    const filter = req.query.semua ? {} : { aktif: true };
    if (req.query.q) filter.nama_hero = { $regex: esc(req.query.q), $options: 'i' };
    if (req.query.role) {
      const ids = await c('hero_role').distinct('id_hero', { id_role: req.query.role });
      filter._id = { $in: ids };
    }
    const data = await c('hero').aggregate([
      { $match: filter },
      { $lookup: { from: 'hero_role', localField: '_id', foreignField: 'id_hero', as: 'hr' } },
      { $lookup: { from: 'role', localField: 'hr.id_role', foreignField: '_id', as: 'rl' } },
      { $sort: { nama_hero: 1 } },
    ]).toArray();
    res.json(data.map((x) => {
      const roles = x.hr.map((r) => ({ id_role: r.id_role, jenis_role: r.jenis_role, nama_role: (x.rl.find((l) => l._id === r.id_role) || {}).nama_role }))
        .sort((a, b) => (a.jenis_role === 'Utama' ? -1 : 1) - (b.jenis_role === 'Utama' ? -1 : 1));
      return { _id: x._id, nama_hero: x.nama_hero, harga_bp: x.harga_bp, aktif: x.aktif, roles };
    }));
  }));

  // ---------------- Admin: CRUD data master ----------------
  app.get('/api/master/hero_skin', h(async (req, res) => {
    const f = req.query.id_hero ? { id_hero: req.query.id_hero } : {};
    res.json(await c('hero_skin').aggregate([
      { $match: f },
      { $lookup: { from: 'hero', localField: 'id_hero', foreignField: '_id', as: 'h' } },
      { $addFields: { nama_hero: { $first: '$h.nama_hero' } } }, { $project: { h: 0 } },
      { $sort: { nama_hero: 1, nama_skin: 1 } },
    ]).toArray());
  }));

  app.post('/api/master/:koleksi', wajibAdmin, h(async (req, res) => {
    const cfg = MASTER[req.params.koleksi];
    if (!cfg) throw new AppError(404, 'Koleksi tidak dikenal.');
    const doc = Object.assign({ _id: await svc.idBerikut(req.params.koleksi, cfg.prefix, cfg.lebar) }, ambilField(cfg, req.body));
    if (req.params.koleksi === 'hero' && doc.aktif === undefined) doc.aktif = true;
    await c(req.params.koleksi).insertOne(doc);
    if (req.params.koleksi === 'hero' && req.body.utama) await setRoleHero(doc._id, req.body.utama, req.body.sekunder);
    res.status(201).json(doc);
  }));

  app.put('/api/master/:koleksi/:id', wajibAdmin, h(async (req, res) => {
    const cfg = MASTER[req.params.koleksi];
    if (!cfg) throw new AppError(404, 'Koleksi tidak dikenal.');
    const set = ambilField(cfg, req.body);
    const r = Object.keys(set).length
      ? await c(req.params.koleksi).findOneAndUpdate({ _id: req.params.id }, { $set: set }, { returnDocument: 'after' })
      : await c(req.params.koleksi).findOne({ _id: req.params.id });
    if (!r) throw new AppError(404, 'Data tidak ditemukan.');
    if (req.params.koleksi === 'hero' && req.body.utama) await setRoleHero(req.params.id, req.body.utama, req.body.sekunder);
    res.json(r);
  }));

  app.delete('/api/master/:koleksi/:id', wajibAdmin, h(async (req, res) => {
    const nama = req.params.koleksi, id = req.params.id, cfg = MASTER[nama];
    if (!cfg) throw new AppError(404, 'Koleksi tidak dikenal.');
    // Pengganti FOREIGN KEY: periksa dulu apakah masih direferensikan.
    for (const [koleksi, field] of cfg.anak) {
      if (await c(koleksi).countDocuments({ [field]: id }, { limit: 1 })) {
        if (nama === 'hero') {
          await c('hero').updateOne({ _id: id }, { $set: { aktif: false } });
          return res.json({ dinonaktifkan: true, pesan: 'Hero sudah dipakai di draft atau statistik, jadi dinonaktifkan (tidak dihapus).' });
        }
        throw new AppError(409, 'Tidak bisa dihapus: masih dipakai di koleksi ' + koleksi + '.');
      }
    }
    if (nama === 'hero') {
      const skinIds = (await c('hero_skin').find({ id_hero: id }).toArray()).map((s) => s._id);
      if (skinIds.length && await c('punya_skin').countDocuments({ id_skin: { $in: skinIds } }, { limit: 1 })) {
        await c('hero').updateOne({ _id: id }, { $set: { aktif: false } });
        return res.json({ dinonaktifkan: true, pesan: 'Skin hero ini dimiliki pemain, jadi hero dinonaktifkan (tidak dihapus).' });
      }
      await c('hero_skin').deleteMany({ id_hero: id });
      await c('hero_role').deleteMany({ id_hero: id });
    }
    const r = await c(nama).deleteOne({ _id: id });
    if (!r.deletedCount) throw new AppError(404, 'Data tidak ditemukan.');
    res.json({ dihapus: true });
  }));

  // F2: atur role Utama dan Sekunder hero
  async function setRoleHero(idHero, utama, sekunder) {
    const ids = [utama, sekunder].filter(Boolean);
    if (sekunder && sekunder === utama) throw new AppError(400, 'Role sekunder harus berbeda dari role utama.');
    if (await c('role').countDocuments({ _id: { $in: ids } }) !== ids.length) throw new AppError(400, 'Role tidak ditemukan.');
    const dasar = parseInt((await svc.idBerikut('hero_role', 'HR', 4)).slice(2), 10);
    const ops = [{ deleteMany: { filter: { id_hero: idHero } } }];
    ids.forEach((r, i) => ops.push({ insertOne: { document: { _id: 'HR' + String(dasar + i).padStart(4, '0'), id_hero: idHero, id_role: r, jenis_role: i === 0 ? 'Utama' : 'Sekunder' } } }));
    await c('hero_role').bulkWrite(ops);
  }
  app.put('/api/heroes/:id/roles', wajibAdmin, h(async (req, res) => {
    if (!req.body.utama) throw new AppError(400, 'Role utama wajib dipilih.');
    if (!await c('hero').countDocuments({ _id: req.params.id })) throw new AppError(404, 'Hero tidak ditemukan.');
    await setRoleHero(req.params.id, req.body.utama, req.body.sekunder);
    res.json({ ok: true });
  }));

  // Role admin hanya mengelola data master dan pengguna; simulasi & rekap pertandingan khusus analis.
  app.use(['/api/players', '/api/tim', '/api/turnamen', '/api/matches', '/api/stats', '/api/analisis'], wajibAnalis);

  // ---------------- Pemain ----------------
  // ?id_tim= untuk satu roster; pemain nonaktif hanya muncul dengan ?semua=1
  app.get('/api/players', h(async (req, res) => {
    const filter = {};
    if (req.query.id_tim) {
      await akses.pastikanTim(req.pelaku, req.query.id_tim);
      filter.id_tim = req.query.id_tim;
    } else {
      const milikku = await akses.idTimMilik(req.pelaku); // null untuk admin
      if (milikku) filter.id_tim = { $in: milikku };
    }
    if (!req.query.semua) filter.aktif = { $ne: false };
    res.json(await c('player').aggregate([
      { $match: filter },
      { $lookup: { from: 'server', localField: 'id_server', foreignField: '_id', as: 's' } },
      { $lookup: { from: 'tim_master', localField: 'id_tim', foreignField: '_id', as: 't' } },
      { $addFields: { nama_server: { $first: '$s.nama_server' }, nama_tim: { $first: '$t.nama_tim' } } },
      { $project: { s: 0, t: 0 } },
      { $sort: { nickname: 1 } },
    ]).toArray());
  }));

  // Ubah dan hapus pemain (roster)
  app.put('/api/players/:id', cekPemain, h(async (req, res) => res.json(await timSvc.ubahPemain(req.params.id, req.body))));
  app.delete('/api/players/:id', cekPemain, h(async (req, res) => res.json(await timSvc.hapusPemain(req.params.id))));

  // ---------------- Tim permanen dan roster ----------------
  // Admin melihat tim dan turnamen semua analis, jadi tiap baris diberi nama pemiliknya (analis tidak perlu: semuanya miliknya).
  const beriPemilik = async (req, daftar) => {
    if (!akses.admin(req.pelaku)) return daftar;
    const nama = new Map((await authSvc.daftarPengguna()).map((u) => [u._id, u.username]));
    return daftar.map((d) => Object.assign({}, d, { pemilik: nama.get(d.id_pemilik) }));
  };
  app.get('/api/tim', h(async (req, res) => res.json(await beriPemilik(req, await timSvc.daftarTim(akses.lingkup(req.pelaku))))));
  app.post('/api/tim', h(async (req, res) => res.status(201).json(await timSvc.buatTim(req.body, req.pelaku._id))));
  app.get('/api/tim/:id', cekTim, h(async (req, res) => res.json(await timSvc.ambilTim(req.params.id))));
  app.put('/api/tim/:id', cekTim, h(async (req, res) => res.json(await timSvc.ubahTim(req.params.id, req.body))));
  app.delete('/api/tim/:id', cekTim, h(async (req, res) => res.json(await timSvc.hapusTim(req.params.id))));
  app.post('/api/tim/:id/pemain', cekTim, h(async (req, res) => res.status(201).json(await timSvc.tambahPemain(req.params.id, req.body))));
  app.post('/api/tim/:id/pemain/tempel', cekTim, h(async (req, res) => res.json(await timSvc.tempelPemain(req.params.id, req.body.teks))));

  // ---------------- Turnamen ----------------
  app.get('/api/turnamen', h(async (req, res) => res.json(await beriPemilik(req, await timSvc.daftarTurnamen(akses.lingkup(req.pelaku))))));
  app.post('/api/turnamen', h(async (req, res) => res.status(201).json(await timSvc.buatTurnamen(req.body, req.pelaku._id))));
  app.put('/api/turnamen/:id', cekTurnamen, h(async (req, res) => res.json(await timSvc.ubahTurnamen(req.params.id, req.body))));
  app.delete('/api/turnamen/:id', cekTurnamen, h(async (req, res) => res.json(await timSvc.hapusTurnamen(req.params.id))));

  // F10: profil pemain
  app.get('/api/players/:id', cekPemain, h(async (req, res) => {
    const p = (await c('player').aggregate([
      { $match: { _id: req.params.id } },
      { $lookup: { from: 'server', localField: 'id_server', foreignField: '_id', as: 's' } },
      { $lookup: { from: 'tim_master', localField: 'id_tim', foreignField: '_id', as: 't' } },
      { $addFields: { nama_server: { $first: '$s.nama_server' }, nama_tim: { $first: '$t.nama_tim' } } },
      { $project: { s: 0, t: 0 } },
    ]).toArray())[0];
    if (!p) throw new AppError(404, 'Pemain tidak ditemukan.');
    const skin = await c('punya_skin').aggregate([
      { $match: { id_player: p._id } },
      { $lookup: { from: 'hero_skin', localField: 'id_skin', foreignField: '_id', as: 'k' } }, { $unwind: '$k' },
      { $lookup: { from: 'hero', localField: 'k.id_hero', foreignField: '_id', as: 'h' } },
      { $project: { _id: 0, id_skin: '$k._id', nama_skin: '$k.nama_skin', tier: '$k.tier', hero: { $first: '$h.nama_hero' } } },
      { $sort: { hero: 1 } },
    ]).toArray();
    const stat = await c('player_hero_stat').aggregate([
      { $match: { id_player: p._id } },
      { $lookup: { from: 'hero', localField: 'id_hero', foreignField: '_id', as: 'h' } },
      { $addFields: { hero: { $first: '$h.nama_hero' }, win_rate: { $round: [{ $multiply: [{ $divide: ['$total_menang', '$total_match_hero'] }, 100] }, 1] } } },
      { $project: { h: 0 } }, { $sort: { mmr_hero: -1 } },
    ]).toArray();
    res.json({ player: p, skin, stat });
  }));

  // F13: skin yang dimiliki pemain untuk satu hero
  app.get('/api/players/:id/skins', cekPemain, h(async (req, res) => {
    res.json(await c('punya_skin').aggregate([
      { $match: { id_player: req.params.id } },
      { $lookup: { from: 'hero_skin', localField: 'id_skin', foreignField: '_id', as: 'k' } }, { $unwind: '$k' },
      { $match: req.query.id_hero ? { 'k.id_hero': req.query.id_hero } : {} },
      { $project: { _id: '$k._id', nama_skin: '$k.nama_skin', tier: '$k.tier' } },
    ]).toArray());
  }));

  // Beri dan cabut skin milik pemain (punya_skin)
  app.post('/api/players/:id/skins', cekPemain, h(async (req, res) => res.status(201).json(await timSvc.tambahSkinPemain(req.params.id, req.body.id_skin))));
  app.delete('/api/players/:id/skins/:idSkin', cekPemain, h(async (req, res) => res.json(await timSvc.cabutSkinPemain(req.params.id, req.params.idSkin))));

  // ---------------- Match dan draft ----------------
  // analis: pemilik = dirinya; admin: pemilik mengikuti tim yang dipilih (lihat buatMatch)
  app.post('/api/matches', h(async (req, res) => res.status(201).json(await svc.buatMatch(req.body, akses.lingkup(req.pelaku)))));

  // F9: daftar match (filter tanggal dan format, paginasi dengan $facet)
  app.get('/api/matches', h(async (req, res) => {
    const filter = akses.filterPemilik(req.pelaku);
    const dari = tanggal(req.query.dari), sampai = tanggal(req.query.sampai, true);
    if (dari || sampai) filter.tanggal_match = Object.assign(dari ? { $gte: dari } : {}, sampai ? { $lte: sampai } : {});
    if (req.query.id_format) filter.id_format = req.query.id_format;
    if (['Terjadwal', 'Berlangsung', 'Selesai'].includes(req.query.status)) filter.status = req.query.status;
    if (req.query.id_turnamen) filter.id_turnamen = req.query.id_turnamen;
    if (req.query.id_tim) filter._id = { $in: await c('team').distinct('id_match', { id_tim_master: req.query.id_tim }) };
    const limit = angka(req.query.limit, 10, 1, 50), halaman = angka(req.query.halaman, 1, 1, 100000);
    const [r] = await c('match').aggregate([
      { $match: filter },
      { $sort: { game_ke: 1, tanggal_match: 1 } },
      {
        $group: {
          _id: { $ifNull: ['$id_seri', '$_id'] },
          match_id: { $first: '$_id' },
          id_format: { $first: '$id_format' },
          tanggal_match: { $max: '$tanggal_match' },
          status: { $first: '$status' },
          pemenang: { $first: '$pemenang' },
          durasi_draft_detik: { $sum: '$durasi_draft_detik' },
          nama_match: { $first: '$nama_match' },
          tahap: { $first: '$tahap' },
          game_ke: { $first: '$game_ke' },
          id_seri: { $first: '$id_seri' },
          bo: { $first: '$bo' },
          id_turnamen: { $first: '$id_turnamen' },
        },
      },
      { $sort: { tanggal_match: -1 } },
      {
        $facet: {
          data: [
            { $skip: (halaman - 1) * limit }, { $limit: limit },
            { $lookup: { from: 'draft_format', localField: 'id_format', foreignField: '_id', as: 'f' } },
            { $lookup: { from: 'team', localField: 'match_id', foreignField: 'id_match', as: 't' } },
            { $lookup: { from: 'turnamen', localField: 'id_turnamen', foreignField: '_id', as: 'tr' } },
            { $project: { _id: '$match_id', id_format: 1, tanggal_match: 1, status: 1, pemenang: 1, durasi_draft_detik: 1, nama_match: 1, tahap: 1, game_ke: 1, id_seri: 1, bo: 1, id_turnamen: 1, turnamen: { $first: '$tr.nama_turnamen' }, format: { $first: '$f.nama_format' }, tim: { $map: { input: '$t', as: 'x', in: { warna: '$$x.warna_aksi', nama: '$$x.nama_tim' } } } } },
          ],
          total: [{ $count: 'n' }],
        },
      },
    ]).toArray();
    for (const m of r.data) {
      if (!m.id_seri) continue;
      const seri = await svc.infoSeri(m.id_seri);
      if (!seri) continue;
      m.seri = seri;
      const aktif = seri.games.find((g) => g.status === 'Berlangsung') || seri.games.find((g) => g.status === 'Terjadwal');
      m.status = aktif ? aktif.status : 'Selesai';
      if (aktif) m.id_lanjut = aktif._id;
    }
    res.json({ data: r.data, total: r.total.length ? r.total[0].n : 0, halaman, limit });
  }));

  // Detail match = view v_match_lengkap (embedding) + info seri BO bila ada
  app.get('/api/matches/:id', cekMatch, h(async (req, res) => {
    const m = await c('v_match_lengkap').findOne({ _id: req.params.id });
    if (!m) throw new AppError(404, 'Match tidak ditemukan.');
    const [board, seri] = await Promise.all([
      c('v_draft_board').find({ id_match: req.params.id }).sort({ turn_number: 1 }).toArray(),
      m.id_seri ? svc.infoSeri(m.id_seri) : null,
    ]);
    res.json({ match: m, board, seri });
  }));

  app.get('/api/matches/:id/state', cekMatch, h(async (req, res) => res.json(await svc.getState(req.params.id))));
  app.post('/api/matches/:id/next', cekMatch, h(async (req, res) => res.status(201).json(await svc.buatGameBerikutnya(req.params.id, req.body))));
  app.post('/api/matches/:id/actions', cekMatch, h(async (req, res) => res.status(201).json(await svc.lakukanAksi(req.params.id, req.body))));
  app.put('/api/matches/:id/actions/:turn', cekMatch, h(async (req, res) => res.json(await svc.ubahAksi(req.params.id, req.params.turn, req.body))));
  app.post('/api/matches/:id/start', cekMatch, h(async (req, res) => res.json(await svc.mulaiMatch(req.params.id))));
  app.post('/api/matches/:id/cancel', cekMatch, h(async (req, res) => res.json(await svc.batalkanMatch(req.params.id))));
  app.delete('/api/matches/:id/riwayat', cekMatch, h(async (req, res) => res.json(await svc.hapusRiwayat(req.params.id, { seri: req.query.seri === '1' }))));
  app.delete('/api/matches/:id', cekMatch, h(async (req, res) => res.json(await svc.batalkanJadwal(req.params.id))));
  app.delete('/api/matches/:id/actions/last', cekMatch, h(async (req, res) => res.json(await svc.batalkanAksiTerakhir(req.params.id))));
  app.post('/api/matches/:id/finish', cekMatch, h(async (req, res) => res.json(await svc.tutupMatch(req.params.id, req.body.pemenang || null))));

  // ---------------- Statistik (aggregation pipeline) ----------------
  // Statistik analis hanya mencakup match miliknya (idMatchMilik = null untuk admin: semua match).
  app.get('/api/stats/ringkasan', h(async (req, res) => {
    const ids = await akses.idMatchMilik(req.pelaku);
    const [f] = await c('draft_action').aggregate([...akses.sebatas(ids, 'id_match'), {
      $facet: {
        ban: [{ $match: { tipe_aksi: 'BAN', status: 'Selesai' } }, { $count: 'n' }],
        pick: [{ $match: { tipe_aksi: 'PICK', status: 'Selesai' } }, { $count: 'n' }],
        timeout: [{ $match: { status: 'Timeout' } }, { $count: 'n' }],
        lane: [{ $match: { lane: { $exists: true } } }, { $group: { _id: '$lane', n: { $sum: 1 } } }, { $sort: { n: -1 } }],
      },
    }]).toArray();
    const n = (a) => (a.length ? a[0].n : 0);
    res.json({
      total_match: await c('match').countDocuments(Object.assign({ status: 'Selesai' }, akses.filterPemilik(req.pelaku))),
      total_ban: n(f.ban), total_pick: n(f.pick), total_timeout: n(f.timeout), per_lane: f.lane,
    });
  }));

  app.get('/api/stats/hero', h(async (req, res) => {
    const tipe = req.query.tipe === 'PICK' ? 'PICK' : 'BAN';
    res.json(await c('draft_action').aggregate([
      ...akses.sebatas(await akses.idMatchMilik(req.pelaku), 'id_match'),
      { $match: { tipe_aksi: tipe, id_hero: { $exists: true } } },
      { $group: { _id: '$id_hero', total: { $sum: 1 } } },
      { $lookup: { from: 'hero', localField: '_id', foreignField: '_id', as: 'h' } }, { $unwind: '$h' },
      { $project: { _id: 1, hero: '$h.nama_hero', total: 1 } },
      { $sort: { total: -1, hero: 1 } }, { $limit: angka(req.query.limit, 10, 1, 50) },
    ]).toArray());
  }));

  // Pemakaian battle spell dan emblem pada pick
  const pemakaian = (koleksi, field, label) => h(async (req, res) => {
    res.json(await c('draft_action').aggregate([
      ...akses.sebatas(await akses.idMatchMilik(req.pelaku), 'id_match'),
      { $match: { [field]: { $exists: true } } },
      { $group: { _id: '$' + field, total: { $sum: 1 } } },
      { $lookup: { from: koleksi, localField: '_id', foreignField: '_id', as: 'x' } }, { $unwind: '$x' },
      { $project: { _id: 1, nama: '$x.' + label, total: 1 } },
      { $sort: { total: -1, nama: 1 } }, { $limit: angka(req.query.limit, 12, 1, 50) },
    ]).toArray());
  });
  app.get('/api/stats/spell', pemakaian('spell', 'id_spell', 'nama_spell'));
  app.get('/api/stats/emblem', pemakaian('emblem', 'id_emblem', 'nama_emblem'));

  app.get('/api/stats/winrate', h(async (req, res) => {
    const min = angka(req.query.min, 10, 0, 100000);
    if (!akses.admin(req.pelaku)) { // v_hero_stats menjumlah semua pemilik; analis memakai versi yang dibatasi
      return res.json(await analisisSvc.winrateHero({
        idPemain: await akses.idPemainMilik(req.pelaku), idMatch: await akses.idMatchMilik(req.pelaku),
        min: Math.max(1, min), limit: angka(req.query.limit, 15, 1, 100),
      }));
    }
    res.json(await c('v_hero_stats').find({ total_match: { $gte: Math.max(1, min) } }, { projection: { nama_hero: 1, total_match: 1, total_menang: 1, win_rate: 1, avg_mmr: 1, total_ban: 1, total_pick: 1 } })
      .sort({ win_rate: -1 }).limit(angka(req.query.limit, 15, 1, 100)).toArray());
  }));

  app.get('/api/stats/bulanan', h(async (req, res) => {
    res.json(await c('match').aggregate([
      { $match: akses.filterPemilik(req.pelaku) },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$tanggal_match', timezone: 'Asia/Jakarta' } }, jumlah: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]).toArray());
  }));

  app.get('/api/stats/durasi', h(async (req, res) => {
    res.json(await c('draft_action').aggregate([
      ...akses.sebatas(await akses.idMatchMilik(req.pelaku), 'id_match'),
      { $match: { status: 'Selesai', durasi_detik: { $exists: true } } },
      { $lookup: { from: 'match', localField: 'id_match', foreignField: '_id', as: 'm' } }, { $unwind: '$m' },
      { $group: { _id: '$m.id_format', rata2: { $avg: '$durasi_detik' }, tercepat: { $min: '$durasi_detik' }, terlama: { $max: '$durasi_detik' } } },
      { $lookup: { from: 'draft_format', localField: '_id', foreignField: '_id', as: 'f' } },
      { $project: { _id: 1, format: { $first: '$f.nama_format' }, rata2: { $round: ['$rata2', 1] }, tercepat: 1, terlama: 1 } },
      { $sort: { _id: 1 } },
    ]).toArray());
  }));

  // ---------------- Analisis per tim, turnamen, dan pemain (tahap 3) ----------------
  app.get('/api/analisis/tim/:id', cekTim, h(async (req, res) => res.json(await analisisSvc.analisisTim(req.params.id))));
  app.get('/api/analisis/turnamen/:id', cekTurnamen, h(async (req, res) => res.json(await analisisSvc.analisisTurnamen(req.params.id))));
  app.get('/api/analisis/pemain/:id', cekPemain, h(async (req, res) => res.json(await analisisSvc.analisisPemain(req.params.id))));

  require('./rutaUx').pasang(app, { db, h, cekMatch, wajibAnalis });

  // ---------------- Galat ----------------
  app.use('/api', (req, res) => res.status(404).json({ galat: 'Endpoint tidak ditemukan.' }));

  const PESAN_UNIK = {
    uq_match_hero: 'Hero ini sudah dipakai (ban atau pick) di match ini. Ditolak oleh unique index uq_match_hero.',
    uq_match_turn: 'Nomor giliran ini sudah terisi. Ditolak oleh unique index uq_match_turn.',
    uq_match_sisi: 'Match ini sudah punya tim untuk sisi tersebut. Ditolak oleh unique index uq_match_sisi.',
    uq_tim_nama: 'Nama tim sudah ada. Ditolak oleh unique index uq_tim_nama.',
    uq_turnamen_nama: 'Nama turnamen sudah ada. Ditolak oleh unique index uq_turnamen_nama.',
    uq_player_tim_nickname: 'Nickname sudah ada di tim ini. Ditolak oleh unique index uq_player_tim_nickname.',
    uq_hero_nama: 'Nama hero sudah ada.',
    uq_role_nama: 'Nama role sudah ada.',
    uq_server_nama: 'Nama server sudah ada.',
    uq_spell_nama: 'Nama battle spell sudah ada.',
    uq_emblem_nama: 'Nama emblem sudah ada.',
  };
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    let status = err.status || 500, galat = err.message;
    if (err.code === 11000) {
      status = 409;
      const idx = (String(err.message).match(/index: (\w+)/) || [])[1];
      galat = PESAN_UNIK[idx] || 'Data ganda ditolak oleh unique index' + (idx ? ' ' + idx : '') + '.';
    } else if (err.code === 121) {
      status = 422;
      galat = 'Ditolak oleh validator skema MongoDB: data tidak memenuhi aturan koleksi.';
    } else if (!err.status) {
      console.error(err);
      galat = 'Terjadi galat pada server.';
    }
    res.status(status).json({ galat });
  });

  return app;
}

async function pastikanSkemaBo(db) {
  const info = await db.listCollections({ name: 'match' }).toArray();
  const val = info[0] && info[0].options && info[0].options.validator;
  const schema = val && ((val.$and && val.$and[0] && val.$and[0].$jsonSchema) || val.$jsonSchema);
  const props = schema && schema.properties;
  if (!props) return;
  let ubah = false;
  if (!props.id_seri || !props.bo) {
    props.id_seri = { bsonType: 'string', minLength: 1 };
    props.bo = { enum: [1, 3, 5, 7] };
    ubah = true;
  }
  if (!props.nama_match) {
    props.nama_match = { bsonType: 'string', minLength: 1, maxLength: 80 };
    ubah = true;
  }
  if (Array.isArray(schema.required) && schema.required.includes('mode')) {
    schema.required = schema.required.filter((x) => x !== 'mode');
    ubah = true;
  }
  if (ubah) {
    await db.command({ collMod: 'match', validator: val, validationLevel: 'strict', validationAction: 'error' });
    await db.collection('match').createIndex({ id_seri: 1, game_ke: 1 }, { name: 'idx_match_seri', partialFilterExpression: { id_seri: { $type: 'string' } } });
  }
}

async function main() {
  const client = new MongoClient(URI);
  await client.connect();
  const db = client.db(DB_NAME);

  const names = (await db.listCollections({}, { nameOnly: true }).toArray()).map((x) => x.name);
  if (!['draft_format', 'v_draft_board', 'spell', 'emblem', 'tim_master', 'turnamen'].every((n) => names.includes(n))) {
    console.error('Database "' + DB_NAME + '" belum diisi atau belum diperbarui. Jalankan dulu: npm run seed');
    process.exit(1);
  }
  if (!['pengguna', 'sesi'].every((n) => names.includes(n))) {
    console.error('Database "' + DB_NAME + '" belum punya koleksi pengguna dan sesi (tahap 5). Jalankan: npm run seed (database baru) atau npm run migrasi (database yang sudah berisi data).');
    process.exit(1);
  }
  await pastikanSkemaBo(db);

  const app = buatApp(db);
  app.listen(PORT, () => {
    console.log(envInfo.dimuat ? 'Konfigurasi dimuat dari .env' : '.env tidak ditemukan, memakai nilai bawaan');
    console.log('MongoDB : ' + samarkanUri(URI) + ' (database: ' + DB_NAME + ')');
    console.log('Aplikasi: http://localhost:' + PORT);
  });
}

if (require.main === module) {
  main().catch((e) => { console.error('Gagal memulai server:', e.message); process.exit(1); });
}

module.exports = { buatApp, pastikanSkemaBo };