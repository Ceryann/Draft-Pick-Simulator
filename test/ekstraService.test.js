'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const draft = require('../server/draftService');
const ekstra = require('../server/ekstraService');
const { buatDb } = require('./fakeDb');

const galat = async (p, status, pola) => {
  await assert.rejects(p, (e) => { assert.equal(e.status, status); if (pola) assert.match(e.message, pola); return true; });
};
const statDari = (db, h, p) => { const x = db.data.player_hero_stat.find((r) => r.id_hero === h && r.id_player === p); return x && [x.total_match_hero, x.total_menang]; };

// M001 Selesai, pemenang BLUE. H1 dipick P1 (Blue), H2 dipick P2 (Red), H3 dipick Blue tanpa pemain (tidak masuk statistik).
function siapkan(pemenang) {
  const db = buatDb();
  draft.init(db); ekstra.init(db);
  db.data.hero = [1, 2, 3].map((i) => ({ _id: 'H' + i, nama_hero: 'Hero' + i, aktif: true }));
  db.data.match = [
    Object.assign({ _id: 'M001', status: 'Selesai' }, pemenang ? { pemenang } : {}),
    { _id: 'M002', status: 'Berlangsung' },
  ];
  db.data.team = [
    { _id: 'T1', id_match: 'M001', warna_aksi: 'BLUE', nama_tim: 'A' }, { _id: 'T2', id_match: 'M001', warna_aksi: 'RED', nama_tim: 'B' },
  ];
  const aksi = (id, id_team, turn, tipe, id_hero, ekstraField) => Object.assign({ _id: id, id_match: 'M001', id_team, turn_number: turn, tipe_aksi: tipe, status: 'Selesai', id_hero }, ekstraField);
  db.data.draft_action = [
    aksi('A00001', 'T1', 1, 'PICK', 'H1', { id_player: 'P1' }),
    aksi('A00002', 'T2', 2, 'PICK', 'H2', { id_player: 'P2' }),
    aksi('A00003', 'T1', 3, 'PICK', 'H3'),
  ];
  const win = pemenang === 'BLUE';
  db.data.player_hero_stat = pemenang ? [
    { _id: 'PHS0001', id_hero: 'H1', id_player: 'P1', total_match_hero: 1, total_menang: win ? 1 : 0, mmr_hero: 1000 },
    { _id: 'PHS0002', id_hero: 'H2', id_player: 'P2', total_match_hero: 1, total_menang: win ? 0 : 1, mmr_hero: 1000 },
  ] : [];
  return db;
}

test('setPemenang: mengganti pemenang menukar menang dan kalah di statistik pemain-hero', async () => {
  const db = siapkan('BLUE');
  const r = await ekstra.setPemenang('M001', 'RED');
  assert.deepEqual(r, { pemenang: 'RED', statistik_diperbarui: 2 });
  assert.equal(db.data.match[0].pemenang, 'RED');
  assert.deepEqual(statDari(db, 'H1', 'P1'), [1, 0]);
  assert.deepEqual(statDari(db, 'H2', 'P2'), [1, 1]);
});

test('setPemenang: dikosongkan menarik statistik kembali, lalu diisi lagi dari nol (pemenang awalnya belum dicatat)', async () => {
  const db = siapkan('BLUE');
  await ekstra.setPemenang('M001', null);
  assert.equal('pemenang' in db.data.match[0], false);
  assert.deepEqual(statDari(db, 'H1', 'P1'), [0, 0]);
  assert.deepEqual(statDari(db, 'H2', 'P2'), [0, 0]);
  await ekstra.setPemenang('M001', 'BLUE');
  assert.deepEqual(statDari(db, 'H1', 'P1'), [1, 1]);
  assert.deepEqual(statDari(db, 'H2', 'P2'), [1, 0]);
});

test('setPemenang: match tanpa pemenang diisi membuat baris statistik baru dengan MMR awal', async () => {
  const db = siapkan(null);
  await ekstra.setPemenang('M001', 'RED');
  assert.equal(db.data.player_hero_stat.length, 2);
  assert.deepEqual(statDari(db, 'H2', 'P2'), [1, 1]);
  assert.deepEqual(statDari(db, 'H1', 'P1'), [1, 0]);
  assert.equal(db.data.player_hero_stat[0].mmr_hero, 1000);
});

test('setPemenang: nilai sama tidak mengubah apa pun; validasi dan status ditolak', async () => {
  const db = siapkan('BLUE');
  assert.deepEqual(await ekstra.setPemenang('M001', 'BLUE'), { pemenang: 'BLUE', statistik_diperbarui: 0 });
  assert.deepEqual(statDari(db, 'H1', 'P1'), [1, 1]);
  await galat(ekstra.setPemenang('M001', 'GREEN'), 400, /BLUE atau RED/);
  await galat(ekstra.setPemenang('M002', 'BLUE'), 409, /setelah match ditutup/);
  await galat(ekstra.setPemenang('M999', 'BLUE'), 404);
});

test('tambahSkin: membuat skin, id berurutan, nama kembar per hero ditolak tanpa membedakan huruf', async () => {
  const db = siapkan('BLUE');
  db.data.hero_skin = [{ _id: 'SK0001', id_hero: 'H1', nama_skin: 'Epic', tier: 'Epic' }];
  const s = await ekstra.tambahSkin({ id_hero: 'H1', nama_skin: '  Neon   Strike ', tier: 'Legend', harga_diamond: '799' });
  assert.deepEqual([s._id, s.nama_skin, s.tier, s.harga_diamond], ['SK0002', 'Neon Strike', 'Legend', 799]);
  await galat(ekstra.tambahSkin({ id_hero: 'H1', nama_skin: 'neon strike', tier: 'Epic' }), 409, /sudah ada/);
  assert.equal((await ekstra.tambahSkin({ id_hero: 'H2', nama_skin: 'neon strike', tier: 'Epic' }))._id, 'SK0003'); // hero lain boleh
  assert.equal('harga_diamond' in (await ekstra.tambahSkin({ id_hero: 'H3', nama_skin: 'Polos', tier: 'Basic', harga_diamond: '' })), false);
});

test('tambahSkin: hero, nama, tier, dan harga divalidasi', async () => {
  siapkan('BLUE');
  await galat(ekstra.tambahSkin({ id_hero: 'H99', nama_skin: 'X', tier: 'Epic' }), 400, /hero/i);
  await galat(ekstra.tambahSkin({ id_hero: 'H1', nama_skin: '  ', tier: 'Epic' }), 400, /wajib/);
  await galat(ekstra.tambahSkin({ id_hero: 'H1', nama_skin: 'X'.repeat(61), tier: 'Epic' }), 400, /maksimal 60/);
  await galat(ekstra.tambahSkin({ id_hero: 'H1', nama_skin: 'X', tier: 'Mitos' }), 400, /Tier/);
  await galat(ekstra.tambahSkin({ id_hero: 'H1', nama_skin: 'X', tier: 'Epic', harga_diamond: '-5' }), 400, /diamond/);
});
