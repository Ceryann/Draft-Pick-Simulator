'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { buatApp } = require('../server/server');
const draft = require('../server/draftService');
const auth = require('../server/authService');
const mplSeed = require('../server/mplSeedService');
const { ROSTER_MPL_S18, SEMUA_SERI_PLAYOFF, NAMA_TURNAMEN } = require('../server/mplS18Data');
const { buatDb } = require('./fakeDb');

function susun(...fase) {
  const out = [];
  fase.forEach(([nama, tipe, pola]) => {
    for (const c of pola) out.push({ turn: out.length + 1, sisi: c === 'B' ? 'BLUE' : 'RED', tipe, fase: nama });
  });
  return out;
}

const NAMA_HERO_LENGKAP = [
  'Miya', 'Balmond', 'Saber', 'Alice', 'Nana', 'Tigreal', 'Alucard', 'Karina',
  'Akai', 'Franco', 'Bane', 'Bruno', 'Clint', 'Rafaela', 'Eudora', 'Zilong',
  'Fanny', 'Layla', 'Minotaur', 'Lolita', 'Hayabusa', 'Freya', 'Gord', 'Natalia',
  'Kagura', 'Chou', 'Sun', 'Alpha', 'Ruby', 'Yi Sun-shin', 'Moskov', 'Johnson',
  'Cyclops', 'Estes', 'Hilda', 'Aurora', 'Lapu-Lapu', 'Vexana', 'Roger', 'Karrie',
  'Gatotkaca', 'Harley', 'Irithel', 'Grock', 'Argus', 'Odette', 'Lancelot', 'Diggie',
  'Hylos', 'Zhask', 'Helcurt', 'Pharsa', 'Lesley', 'Jawhead', 'Angela', 'Gusion',
  'Valir', 'Martis', 'Uranus', 'Hanabi', "Chang'e", 'Kaja', 'Selena', 'Aldous',
  'Claude', 'Vale', 'Leomord', 'Lunox', 'Hanzo', 'Belerick', 'Kimmy', 'Thamuz',
  'Harith', 'Minsitthar', 'Kadita', 'Faramis', 'Badang', 'Khufra', 'Granger',
  'Guinevere', 'Esmeralda', 'Terizla', 'X.Borg', 'Ling', 'Dyrroth', 'Lylia',
  'Baxia', 'Masha', 'Wanwan', 'Silvanna', 'Cecilion', 'Carmilla', 'Atlas',
  'Popol and Kupa', 'Yu Zhong', 'Luo Yi', 'Khaleed', 'Benedetta', 'Barats',
  'Brody', 'Mathilda', 'Yve', 'Paquito', 'Gloo', 'Beatrix', 'Phoveus', 'Natan',
  'Aulus', 'Aamon', 'Valentina', 'Edith', 'Floryn', 'Yin', 'Melissa', 'Xavier',
  'Julian', 'Fredrinn', 'Joy', 'Novaria', 'Arlott', 'Ixia', 'Nolan', 'Cici',
  'Chip', 'Zhuxin', 'Suyou', 'Lukas', 'Kalea', 'Zetian', 'Obsidia', 'Sora',
  'Marcel', 'Hirara',
];

function siapkanDbLengkap() {
  const db = buatDb({
    unik: {
      pengguna: (d) => String(d.username).toLowerCase(),
      tim_master: (d) => (d.id_pemilik || '') + '|' + String(d.nama_tim).toLowerCase(),
      turnamen: (d) => (d.id_pemilik || '') + '|' + String(d.nama_turnamen).toLowerCase(),
      player: (d) => (d.id_tim ? d.id_tim + '|' + String(d.nickname).toLowerCase() : null),
      player_hero_stat: (d) => d.id_hero + '|' + d.id_player,
      draft_action: [
        (d) => d.id_match + '|' + d.turn_number,
        (d) => (d.id_hero ? d.id_match + '|' + d.id_hero : null),
      ],
    },
  });
  db.data.role = [{ _id: 'R01', nama_role: 'Tank' }];
  db.data.server = [{ _id: 'S01', nama_server: 'Indonesia' }];
  db.data.spell = [{ _id: 'SP01', nama_spell: 'Execute', cooldown_detik: 90, level_unlock: 1 }];
  db.data.emblem = [{ _id: 'E01', nama_emblem: 'Common', atribut: [] }];
  db.data.hero = NAMA_HERO_LENGKAP.map((nama, i) => ({
    _id: 'H' + String(i + 1).padStart(3, '0'),
    nama_hero: nama,
    aktif: true,
  }));
  db.data.hero_role = [];
  db.data.draft_format = [{
    _id: 'F03',
    nama_format: 'Tournament',
    kategori: 'Tournament',
    durasi_giliran_detik: 30,
    total_ban: 10,
    total_pick: 10,
    aktif: true,
    urutan: susun(
      ['Ban 1', 'BAN', 'BRBRBR'],
      ['Pick 1', 'PICK', 'BRRBBR'],
      ['Ban 2', 'BAN', 'RBRB'],
      ['Pick 2', 'PICK', 'RBBR']
    ),
  }];
  return db;
}

async function req(baseUrl, method, path, { cookie, body } = {}) {
  const headers = {};
  if (cookie) headers.cookie = cookie;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const r = await fetch(baseUrl + path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  const setCookie = r.headers.get('set-cookie');
  return { status: r.status, data, cookie: setCookie ? setCookie.split(';')[0] : null };
}

test('register akun otomatis mengisi tim MPL ID S18 beserta seluruh pertandingan playoff & grand final secara terisolasi', async (t) => {
  auth.resetPercobaan();
  const db = siapkanDbLengkap();
  const app = buatApp(db, { secure: false, trustProxy: false });
  const srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  t.after(() => new Promise((ok) => srv.close(ok)));
  const base = 'http://127.0.0.1:' + srv.address().port;

  const setup = await req(base, 'POST', '/api/auth/setup', {
    body: { username: 'admin', nama: 'Admin', sandi: 'sandi-admin-1' },
  });
  assert.equal(setup.status, 201);

  const reg1 = await req(base, 'POST', '/api/auth/register', {
    body: { username: 'analis_a', nama: 'Analis A', sandi: 'sandi-analis-a' },
  });
  assert.equal(reg1.status, 201);
  const c1 = reg1.cookie;

  const expectedTeams = ROSTER_MPL_S18.length;
  const expectedPlayers = ROSTER_MPL_S18.reduce((s, x) => s + x.pemain.length, 0);
  const expectedMatches = SEMUA_SERI_PLAYOFF.reduce((s, x) => s + x.games.length, 0);

  // 1. Cek tim, pemain, turnamen, dan match milik analis A lewat HTTP API
  const tim1 = await req(base, 'GET', '/api/tim', { cookie: c1 });
  assert.equal(tim1.status, 200);
  assert.equal(tim1.data.length, expectedTeams);

  const players1 = await req(base, 'GET', '/api/players', { cookie: c1 });
  assert.equal(players1.status, 200);
  assert.equal(players1.data.length, expectedPlayers);

  const trn1 = await req(base, 'GET', '/api/turnamen', { cookie: c1 });
  assert.equal(trn1.status, 200);
  assert.equal(trn1.data.length, 1);
  assert.equal(trn1.data[0].nama_turnamen, NAMA_TURNAMEN);
  assert.equal(trn1.data[0].jumlah_match, expectedMatches);

  const matches1 = await req(base, 'GET', '/api/matches?limit=20', { cookie: c1 });
  assert.equal(matches1.status, 200);
  assert.equal(matches1.data.total, SEMUA_SERI_PLAYOFF.length); // 8 seri BO5/BO7
  assert.equal(matches1.data.data[0].tahap, 'Grand Final');
  assert.equal(matches1.data.data[0].seri.pemenang_seri.nama_tim, 'Bigetron by Vitality');
  assert.equal(matches1.data.data[0].seri.games.length, 7);

  const ring1 = await req(base, 'GET', '/api/stats/ringkasan', { cookie: c1 });
  assert.equal(ring1.status, 200);
  assert.equal(ring1.data.total_match, expectedMatches);
  assert.equal(ring1.data.total_ban, expectedMatches * 10);
  assert.equal(ring1.data.total_pick, expectedMatches * 10);
  assert.equal(ring1.data.total_timeout, 0);

  const analisisTrn1 = await req(base, 'GET', '/api/analisis/turnamen/' + trn1.data[0]._id, { cookie: c1 });
  assert.equal(analisisTrn1.status, 200);
  assert.equal(analisisTrn1.data.ringkasan.selesai, expectedMatches);
  assert.equal(analisisTrn1.data.per_tahap.length, 6);

  const btr1 = tim1.data.find((x) => x.nama_tim === 'Bigetron by Vitality');
  assert.ok(btr1);
  const analisisTim1 = await req(base, 'GET', '/api/analisis/tim/' + btr1._id, { cookie: c1 });
  assert.equal(analisisTim1.status, 200);
  assert.equal(analisisTim1.data.ringkasan.main, 28);
  assert.equal(analisisTim1.data.ringkasan.menang, 15);

  const winrate1 = await req(base, 'GET', '/api/stats/winrate?min=1', { cookie: c1 });
  assert.equal(winrate1.status, 200);
  assert.ok(winrate1.data.length > 0);

  // 2. Register user kedua dan ketiga secara bersamaan: ID tidak bentrok dan data terisolasi
  const [reg2, reg3] = await Promise.all([
    req(base, 'POST', '/api/auth/register', { body: { username: 'analis_b', sandi: 'sandi-analis-b' } }),
    req(base, 'POST', '/api/auth/register', { body: { username: 'analis_c', sandi: 'sandi-analis-c' } }),
  ]);
  assert.equal(reg2.status, 201);
  assert.equal(reg3.status, 201);

  const tim2 = await req(base, 'GET', '/api/tim', { cookie: reg2.cookie });
  const trn2 = await req(base, 'GET', '/api/turnamen', { cookie: reg2.cookie });
  const matches2 = await req(base, 'GET', '/api/matches?limit=20', { cookie: reg2.cookie });
  assert.equal(tim2.data.length, expectedTeams);
  assert.equal(trn2.data.length, 1);
  assert.equal(trn2.data[0].jumlah_match, expectedMatches);
  assert.equal(matches2.data.total, SEMUA_SERI_PLAYOFF.length);
  assert.notEqual(tim2.data[0]._id, tim1.data[0]._id);

  // Analis B tidak bisa melihat tim atau turnamen milik Analis A (404)
  assert.equal((await req(base, 'GET', '/api/tim/' + tim1.data[0]._id, { cookie: reg2.cookie })).status, 404);
  assert.equal((await req(base, 'GET', '/api/analisis/turnamen/' + trn1.data[0]._id, { cookie: reg2.cookie })).status, 404);

  // Total dokumen per koleksi konsisten untuk 3 akun analis
  assert.equal(db.data.tim_master.length, expectedTeams * 3);
  assert.equal(db.data.player.length, expectedPlayers * 3);
  assert.equal(db.data.match.length, expectedMatches * 3);
  assert.equal(db.data.team.length, expectedMatches * 2 * 3);
  assert.equal(db.data.draft_action.length, expectedMatches * 20 * 3);
  assert.equal(db.data.player_hero_stat.length, 181 * 3);
});

test('seedUntukPemilik idempoten dan daftarAkun melakukan rollback jika seeding gagal', async () => {
  auth.resetPercobaan();
  const db = siapkanDbLengkap();
  draft.init(db);
  auth.init(db);
  await auth.setupAdmin({ username: 'admin', sandi: 'sandi-admin-1' });

  const u = await auth.daftarAkun({ username: 'analis1', sandi: 'sandi-analis-1' });
  const ulang = await mplSeed.seedUntukPemilik(db, u._id);
  assert.deepEqual(ulang, {
    dilewati: false,
    turnamen: 'TRN001',
    tim: 0,
    pemain: 0,
    match: 0,
  });

  // Hapus satu hero wajib saat F03 ada: pendaftaran harus gagal dan akun dibersihkan
  db.data.hero = db.data.hero.filter((h) => h.nama_hero !== 'Fanny');
  await assert.rejects(
    auth.daftarAkun({ username: 'analis_gagal', sandi: 'sandi-gagal-1' }),
    /Hero "Fanny" tidak ditemukan/
  );
  assert.equal(await db.collection('pengguna').findOne({ username: 'analis_gagal' }), null);
  assert.equal(db.data.tim_master.filter((t) => t.id_pemilik !== u._id).length, 0);
  assert.equal(db.data.match.filter((m) => m.id_pemilik !== u._id).length, 0);
});
