'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const draft = require('../server/draftService');
const tim = require('../server/timService');
const { buatDb } = require('./fakeDb');

const urutan = [
  { turn: 1, sisi: 'BLUE', tipe: 'BAN', fase: 'Ban' }, { turn: 2, sisi: 'RED', tipe: 'BAN', fase: 'Ban' },
  { turn: 3, sisi: 'BLUE', tipe: 'PICK', fase: 'Pick' }, { turn: 4, sisi: 'RED', tipe: 'PICK', fase: 'Pick' },
  { turn: 5, sisi: 'BLUE', tipe: 'PICK', fase: 'Pick' }, { turn: 6, sisi: 'RED', tipe: 'PICK', fase: 'Pick' },
];

// Basis data kecil: 2 tim beranggota, 10 hero, 1 format, spell, emblem, dan satu skin milik Kairi.
async function siapkan() {
  const db = buatDb({
    unik: {
      tim_master: (d) => String(d.nama_tim).toLowerCase(),
      player: (d) => (d.id_tim ? d.id_tim + '|' + String(d.nickname).toLowerCase() : null),
      draft_action: [(d) => (d.id_hero ? d.id_match + '|' + d.id_hero : null), (d) => d.id_match + '|' + d.turn_number],
    },
  });
  draft.init(db); tim.init(db);
  for (let i = 1; i <= 10; i++) db.data.hero = (db.data.hero || []).concat({ _id: 'H' + String(i).padStart(3, '0'), nama_hero: 'Hero' + i, aktif: true });
  db.data.draft_format = [{ _id: 'F01', nama_format: 'Mini', aktif: true, durasi_giliran_detik: 30, urutan }, { _id: 'F02', nama_format: 'Lain', aktif: false, urutan }];
  db.data.spell = [{ _id: 'SP01', nama_spell: 'Retribution' }];
  db.data.emblem = [{ _id: 'EM01', nama_emblem: 'Assassin' }];
  db.data.hero_skin = [{ _id: 'SK01', id_hero: 'H003', nama_skin: 'Epic' }];
  const a = await tim.buatTim({ nama_tim: 'ONIC' });
  const b = await tim.buatTim({ nama_tim: 'RRQ' });
  await tim.tempelPemain(a._id, 'Kairi, Jungle\nRexy\nDhika'); // P0001..P0003
  await tim.tempelPemain(b._id, 'Zoro\nLuffy');                // P0004, P0005
  db.data.punya_skin = [{ _id: 'PS1', id_player: 'P0001', id_skin: 'SK01' }];
  return { db, a: a._id, b: b._id };
}
const galat = async (p, status, pola) => {
  await assert.rejects(p, (e) => { assert.equal(e.status, status); if (pola) assert.match(e.message, pola); return true; });
};
const dasar = (s, tambah) => Object.assign({ id_format: 'F01', id_tim_biru: s.a, id_tim_merah: s.b }, tambah);
const dekat = (d, detik = 5) => Math.abs(d.getTime() - Date.now()) < detik * 1000;
const langkah = (id, turn, hero, tambah) => draft.lakukanAksi(id, Object.assign({ turn, id_hero: hero, durasi_detik: 4 }, tambah));

// Draft Live sampai selesai: dua ban lalu empat pick (hanya hero)
async function drafLive(s, tambah) {
  const m = (await draft.buatMatch(dasar(s, tambah))).match._id;
  for (let i = 1; i <= 6; i++) await langkah(m, i, 'H00' + i);
  return m;
}

// ---------------- buatMatch ----------------
test('buatMatch Live: tim dari daftar, roster otomatis, mode dan waktu terisi', async () => {
  const s = await siapkan();
  const st = await draft.buatMatch(dasar(s));
  assert.equal(st.match._id, 'M001');
  assert.deepEqual([st.match.mode, st.match.status], ['Live', 'Berlangsung']);
  assert.ok(dekat(st.match.tanggal_match));
  assert.deepEqual([st.teams.BLUE.nama_tim, st.teams.BLUE.id_tim_master, st.teams.RED.nama_tim], ['ONIC', s.a, 'RRQ']);
  assert.deepEqual(st.roster.BLUE.map((p) => p.nickname), ['Dhika', 'Kairi', 'Rexy']);
  assert.deepEqual(st.roster.RED.map((p) => p.nickname), ['Luffy', 'Zoro']);
  assert.equal(st.langkah_berikut.turn, 1);
});

test('buatMatch: validasi tim, format, tahap, dan game ke-', async () => {
  const s = await siapkan();
  await galat(draft.buatMatch(dasar(s, { id_tim_biru: '' })), 400, /Pilih tim/);
  await galat(draft.buatMatch(dasar(s, { id_tim_merah: s.a })), 400, /tidak boleh sama/);
  await galat(draft.buatMatch(dasar(s, { id_tim_merah: 'TIM999' })), 400, /tidak ditemukan/);
  await galat(draft.buatMatch(dasar(s, { mode: 'Nonton' })), 400, /Live atau Replay/);
  await galat(draft.buatMatch(dasar(s, { id_format: 'F02' })), 400, /Format/);
  await galat(draft.buatMatch(dasar(s, { id_format: '' })), 400, /Format/);
  await galat(draft.buatMatch(dasar(s, { tahap: 'Playoff' })), 400, /hanya untuk match yang masuk turnamen/);
  const t = await tim.buatTurnamen({ nama_turnamen: 'MPL', id_format: 'F01' });
  await galat(draft.buatMatch(dasar(s, { id_turnamen: t._id, game_ke: 0 })), 400, /Game ke-/);
  await galat(draft.buatMatch(dasar(s, { id_turnamen: t._id, game_ke: 1.5 })), 400, /Game ke-/);
  await galat(draft.buatMatch(dasar(s, { id_turnamen: 'TRN999' })), 400, /Turnamen/);
  await tim.ubahTim(s.b, { aktif: false });
  await galat(draft.buatMatch(dasar(s)), 409, /nonaktif/);
});

test('buatMatch: format bawaan turnamen dipakai, tahap dan game ke- tersimpan', async () => {
  const s = await siapkan();
  const t = await tim.buatTurnamen({ nama_turnamen: 'MPL', id_format: 'F01' });
  const st = await draft.buatMatch({ id_tim_biru: s.a, id_tim_merah: s.b, id_turnamen: t._id, tahap: '  Playoff ', game_ke: '3' });
  assert.deepEqual([st.match.id_format, st.match.id_turnamen, st.match.tahap, st.match.game_ke], ['F01', t._id, 'Playoff', 3]);
  assert.equal(st.turnamen.nama_turnamen, 'MPL');
  await tim.ubahTurnamen(t._id, { aktif: false });
  await galat(draft.buatMatch({ id_tim_biru: s.a, id_tim_merah: s.b, id_turnamen: t._id }), 409, /nonaktif/);
});

test('buatMatch Replay: tanggal pertandingan wajib dan valid, tidak bisa dijadwalkan', async () => {
  const s = await siapkan();
  await galat(draft.buatMatch(dasar(s, { mode: 'Replay' })), 400, /tanggal pertandingan/);
  await galat(draft.buatMatch(dasar(s, { mode: 'Replay', tanggal_match: '2026-02-31' })), 400, /tanggal yang valid/);
  await galat(draft.buatMatch(dasar(s, { mode: 'Replay', tanggal_match: '2026-11-20', terjadwal: true })), 400, /tidak bisa dijadwalkan/);
  const st = await draft.buatMatch(dasar(s, { mode: 'Replay', tanggal_match: '2026-11-20' }));
  assert.deepEqual([st.match.mode, st.match.status], ['Replay', 'Berlangsung']);
  assert.equal(st.match.tanggal_match.toISOString(), '2026-11-19T17:00:00.000Z');
});

// ---------------- Terjadwal ----------------
test('match Terjadwal: jadwal wajib, belum bisa didraft, lalu dimulai dengan waktu sebenarnya', async () => {
  const s = await siapkan();
  await galat(draft.buatMatch(dasar(s, { terjadwal: true })), 400, /waktu jadwal/);
  await galat(draft.buatMatch(dasar(s, { terjadwal: true, jadwal: '05/12/2030 19:00' })), 400, /tanggal dan jam/);
  const st = await draft.buatMatch(dasar(s, { terjadwal: true, jadwal: '2030-12-05T19:00' }));
  const id = st.match._id;
  assert.equal(st.match.status, 'Terjadwal');
  assert.equal(st.match.tanggal_match.toISOString(), '2030-12-05T12:00:00.000Z');
  await galat(langkah(id, 1, 'H001'), 409, /belum dimulai/);
  await galat(draft.batalkanAksiTerakhir(id), 409);
  await galat(draft.tutupMatch(id, null), 409, /belum dimulai/);

  const mulai = await draft.mulaiMatch(id);
  assert.equal(mulai.match.status, 'Berlangsung');
  assert.ok(dekat(mulai.match.tanggal_match));
  await galat(draft.mulaiMatch(id), 409, /Terjadwal/);
  await galat(draft.mulaiMatch('M999'), 404);
  await langkah(id, 1, 'H001');
});

test('batalkanJadwal: hanya Terjadwal, ikut menghapus kedua tim di match', async () => {
  const s = await siapkan();
  const jadwal = (await draft.buatMatch(dasar(s, { terjadwal: true, jadwal: '2030-12-05T19:00' }))).match._id;
  const jalan = (await draft.buatMatch(dasar(s))).match._id;
  await galat(draft.batalkanJadwal(jalan), 409, /Terjadwal/);
  assert.deepEqual(await draft.batalkanJadwal(jadwal), { dihapus: true });
  assert.deepEqual(s.db.data.match.map((m) => m._id), [jalan]);
  assert.equal(s.db.data.team.filter((t) => t.id_match === jadwal).length, 0);
  assert.equal(s.db.data.team.length, 2);
  await galat(draft.batalkanJadwal(jadwal), 404);
});

// ---------------- Langkah draft: Live dan Replay ----------------
test('Live: durasi giliran dicatat, pick cukup hero, detail menyusul', async () => {
  const s = await siapkan();
  const id = (await draft.buatMatch(dasar(s))).match._id;
  await langkah(id, 1, 'H001'); await langkah(id, 2, 'H002');
  const st = await langkah(id, 3, 'H003');
  const pick = st.aksi[2];
  assert.deepEqual([pick.status, pick.durasi_detik, pick.id_player, pick.lane], ['Selesai', 4, undefined, undefined]);
  assert.equal(st.pick_belum_lengkap, 1);
  assert.deepEqual(st.terpakai, ['H001', 'H002', 'H003']);
  assert.equal((await draft.lakukanAksi(id, { turn: 4, timeout: true, durasi_detik: 30 })).aksi[3].status, 'Timeout');
});

test('Replay: tanpa durasi, pick boleh langsung lengkap', async () => {
  const s = await siapkan();
  const id = (await draft.buatMatch(dasar(s, { mode: 'Replay', tanggal_match: '2026-11-20' }))).match._id;
  await langkah(id, 1, 'H001'); await langkah(id, 2, 'H002');
  const st = await langkah(id, 3, 'H003', { id_player: 'P0001', lane: 'Jungle', id_skin: 'SK01', id_spell: 'SP01', id_emblem: 'EM01' });
  assert.equal('durasi_detik' in st.aksi[0], false);
  assert.deepEqual(['id_player', 'lane', 'id_skin', 'id_spell', 'id_emblem'].map((k) => st.aksi[2][k]), ['P0001', 'Jungle', 'SK01', 'SP01', 'EM01']);
  assert.equal(st.pick_belum_lengkap, 0);
});

test('lakukanAksi: giliran harus sesuai, hero valid, hero ganda ditolak unique index', async () => {
  const s = await siapkan();
  const id = (await draft.buatMatch(dasar(s))).match._id;
  await galat(langkah(id, 2, 'H001'), 409, /Giliran sudah berubah/);
  await galat(langkah(id, 1, ''), 400, /Pilih hero/);
  await galat(langkah(id, 1, 'H999'), 400, /Hero/);
  await langkah(id, 1, 'H001');
  await assert.rejects(langkah(id, 2, 'H001'), (e) => e.code === 11000);
});

test('detail pick: pemain harus dari roster timnya, tidak ganda, lane tidak ganda per sisi', async () => {
  const s = await siapkan();
  const id = (await draft.buatMatch(dasar(s))).match._id;
  await langkah(id, 1, 'H001'); await langkah(id, 2, 'H002');
  await galat(langkah(id, 3, 'H003', { id_player: 'P0004' }), 409, /bukan anggota roster ONIC/);
  await galat(langkah(id, 3, 'H003', { id_player: 'P9999' }), 400, /Pemain/);
  await galat(langkah(id, 3, 'H003', { lane: 'Top' }), 400, /Lane/);
  await galat(langkah(id, 3, 'H003', { id_skin: 'SK01' }), 422, /Pilih pemain dulu/);
  await galat(langkah(id, 3, 'H003', { id_player: 'P0002', id_skin: 'SK01' }), 422, /belum memiliki/);
  await galat(langkah(id, 3, 'H003', { id_spell: 'SP99' }), 422, /spell/);
  await langkah(id, 3, 'H003', { id_player: 'P0001', lane: 'Jungle' });
  await langkah(id, 4, 'H004', { id_player: 'P0004', lane: 'Jungle' }); // lane yang sama di sisi lain: boleh
  await galat(langkah(id, 5, 'H005', { id_player: 'P0001' }), 409, /sudah memilih hero/);
  await galat(langkah(id, 5, 'H005', { lane: 'Jungle' }), 409, /sudah dipakai tim BLUE/);
});

test('batalkanAksiTerakhir: menghapus langkah terakhir saja', async () => {
  const s = await siapkan();
  const id = (await draft.buatMatch(dasar(s))).match._id;
  await galat(draft.batalkanAksiTerakhir(id), 409, /Belum ada langkah/);
  await langkah(id, 1, 'H001'); await langkah(id, 2, 'H002');
  const st = await draft.batalkanAksiTerakhir(id);
  assert.deepEqual(st.aksi.map((a) => a.turn_number), [1]);
  assert.equal(st.langkah_berikut.turn, 2);
});

// ---------------- ubahAksi (lengkapi pick dan koreksi) ----------------
test('ubahAksi: melengkapi pick Live setelah draft, kosongkan isian dengan nilai kosong', async () => {
  const s = await siapkan();
  const id = await drafLive(s);
  assert.equal((await draft.getState(id)).pick_belum_lengkap, 4);
  let st = await draft.ubahAksi(id, 3, { id_player: 'P0001', lane: 'Jungle', id_skin: 'SK01', id_spell: 'SP01', id_emblem: 'EM01' });
  assert.deepEqual([st.aksi[2].pemain, st.aksi[2].lane, st.aksi[2].id_skin], ['Kairi', 'Jungle', 'SK01']);
  assert.equal(st.pick_belum_lengkap, 3);
  st = await draft.ubahAksi(id, 3, { id_skin: '', id_spell: null });
  assert.deepEqual([st.aksi[2].id_skin, st.aksi[2].id_spell, st.aksi[2].id_emblem, st.aksi[2].lane], [undefined, undefined, 'EM01', 'Jungle']);
  await galat(draft.ubahAksi(id, 5, { id_player: 'P0001' }), 409, /sudah memilih hero/);
  await galat(draft.ubahAksi(id, 5, { lane: 'Jungle' }), 409, /sudah dipakai/);
  await galat(draft.ubahAksi(id, 5, { id_player: 'P0004' }), 409, /bukan anggota roster/);
  assert.equal((await draft.ubahAksi(id, 5, { id_player: 'P0002', lane: 'Roam' })).aksi[4].pemain, 'Rexy');
  await galat(draft.ubahAksi(id, 99, { lane: 'Roam' }), 404, /Langkah/);
  // memindahkan pemain yang sama dari langkahnya sendiri tidak dianggap ganda
  assert.equal((await draft.ubahAksi(id, 3, { id_player: 'P0001', lane: 'Mid Lane' })).aksi[2].lane, 'Mid Lane');
});

test('ubahAksi: mengganti hero (Replay) menghapus skin lama, hero ganda ditolak, ban tidak punya detail', async () => {
  const s = await siapkan();
  const id = (await draft.buatMatch(dasar(s, { mode: 'Replay', tanggal_match: '2026-11-20' }))).match._id;
  await langkah(id, 1, 'H001'); await langkah(id, 2, 'H002');
  await langkah(id, 3, 'H003', { id_player: 'P0001', id_skin: 'SK01', lane: 'Jungle' });
  const st = await draft.ubahAksi(id, 3, { id_hero: 'H009' });
  assert.deepEqual([st.aksi[2].hero, st.aksi[2].id_skin, st.aksi[2].pemain], ['Hero9', undefined, 'Kairi']);
  await assert.rejects(draft.ubahAksi(id, 3, { id_hero: 'H001' }), (e) => e.code === 11000);
  await galat(draft.ubahAksi(id, 3, { id_hero: '' }), 400, /tidak boleh dikosongkan/);
  await galat(draft.ubahAksi(id, 3, { id_hero: 'H999' }), 400, /Hero/);
  assert.equal((await draft.ubahAksi(id, 1, { id_hero: 'H010', lane: 'Roam' })).aksi[0].hero, 'Hero10'); // detail diabaikan untuk BAN
  assert.equal(s.db.data.draft_action[0].lane, undefined);
});

test('ubahAksi: langkah Timeout diisi hero menjadi Selesai; detail tanpa hero ditolak', async () => {
  const s = await siapkan();
  const id = (await draft.buatMatch(dasar(s))).match._id;
  await langkah(id, 1, 'H001'); await langkah(id, 2, 'H002');
  await draft.lakukanAksi(id, { turn: 3, timeout: true, durasi_detik: 30 });
  await galat(draft.ubahAksi(id, 3, { lane: 'Jungle' }), 409, /Isi hero dulu/);
  const st = await draft.ubahAksi(id, 3, { id_hero: 'H003', id_player: 'P0001' });
  assert.deepEqual([st.aksi[2].status, st.aksi[2].hero, st.aksi[2].pemain], ['Selesai', 'Hero3', 'Kairi']);
});

// ---------------- tutupMatch dan statistik ----------------
test('tutupMatch Live: durasi dijumlahkan; draft belum selesai ditolak; pemenang divalidasi', async () => {
  const s = await siapkan();
  const id = (await draft.buatMatch(dasar(s))).match._id;
  await langkah(id, 1, 'H001');
  await galat(draft.tutupMatch(id, null), 409, /belum selesai/);
  for (let i = 2; i <= 6; i++) await langkah(id, i, 'H00' + i);
  await galat(draft.tutupMatch(id, 'GREEN'), 400, /BLUE atau RED/);
  const st = await draft.tutupMatch(id, 'BLUE');
  assert.deepEqual([st.match.status, st.match.durasi_draft_detik, st.match.pemenang], ['Selesai', 24, 'BLUE']);
  await galat(draft.tutupMatch(id, 'BLUE'), 409, /sudah ditutup/);
  await galat(langkah(id, 7, 'H007'), 409, /sudah ditutup/);
  await galat(draft.batalkanAksiTerakhir(id), 409);
});

test('tutupMatch Replay: tidak ada durasi draft', async () => {
  const s = await siapkan();
  const id = (await draft.buatMatch(dasar(s, { mode: 'Replay', tanggal_match: '2026-11-20' }))).match._id;
  for (let i = 1; i <= 6; i++) await langkah(id, i, 'H00' + i);
  const st = await draft.tutupMatch(id, null);
  assert.equal(st.match.status, 'Selesai');
  assert.equal('durasi_draft_detik' in st.match, false);
  assert.equal('pemenang' in st.match, false);
});

test('statistik pemain-hero: hanya pick berpemain, disesuaikan saat pick dilengkapi setelah match ditutup', async () => {
  const s = await siapkan();
  const id = await drafLive(s);
  await draft.ubahAksi(id, 3, { id_player: 'P0001', lane: 'Jungle' });  // Blue: H003
  await draft.ubahAksi(id, 4, { id_player: 'P0004', lane: 'Roam' });    // Red: H004
  await draft.tutupMatch(id, 'BLUE');
  const stat = (h, p) => { const x = s.db.data.player_hero_stat.find((r) => r.id_hero === h && r.id_player === p); return x && [x.total_match_hero, x.total_menang, x.mmr_hero]; };
  assert.deepEqual(stat('H003', 'P0001'), [1, 1, 1000]);
  assert.deepEqual(stat('H004', 'P0004'), [1, 0, 1000]);
  assert.equal(s.db.data.player_hero_stat.length, 2); // pick tanpa pemain tidak dihitung

  await draft.ubahAksi(id, 5, { id_player: 'P0002', lane: 'Gold Lane' }); // dilengkapi setelah ditutup
  assert.deepEqual(stat('H005', 'P0002'), [1, 1, 1000]);
  await draft.ubahAksi(id, 3, { id_player: 'P0003' });                    // pemain diganti
  assert.deepEqual(stat('H003', 'P0001'), [0, 0, 1000]);
  assert.deepEqual(stat('H003', 'P0003'), [1, 1, 1000]);
  await draft.ubahAksi(id, 5, { id_player: '' });                         // pemain dikosongkan
  assert.deepEqual(stat('H005', 'P0002'), [0, 0, 1000]);
  await draft.ubahAksi(id, 6, { id_player: 'P0005' });                    // pemain Red kalah
  assert.deepEqual(stat('H006', 'P0005'), [1, 0, 1000]);

  await galat(draft.ubahAksi(id, 3, { id_hero: 'H010' }), 409, /sudah ditutup/);
  assert.equal((await draft.ubahAksi(id, 3, { id_hero: 'H003', lane: 'EXP Lane' })).aksi[2].lane, 'EXP Lane'); // detail tetap bisa
});

test('match ditutup tanpa pemenang: tidak ada statistik, melengkapi pick tidak mengubahnya', async () => {
  const s = await siapkan();
  const id = await drafLive(s);
  await draft.ubahAksi(id, 3, { id_player: 'P0001' });
  await draft.tutupMatch(id, null);
  await draft.ubahAksi(id, 4, { id_player: 'P0004' });
  assert.equal((s.db.data.player_hero_stat || []).length, 0);
});

// ---------------- Skin milik pemain (punya_skin) ----------------
test('tambahSkinPemain dan cabutSkinPemain: pick dengan skin hanya lolos selama skin dimiliki (F13)', async () => {
  const s = await siapkan();
  const id = (await draft.buatMatch(dasar(s))).match._id;
  await langkah(id, 1, 'H001'); await langkah(id, 2, 'H002');
  await galat(langkah(id, 3, 'H003', { id_player: 'P0002', id_skin: 'SK01' }), 422, /belum memiliki/); // Rexy belum punya skin

  const r = await tim.tambahSkinPemain('P0002', 'SK01');
  assert.deepEqual([r.id_player, r.id_skin, r.nama_skin], ['P0002', 'SK01', 'Epic']);
  assert.equal(s.db.data.punya_skin.filter((x) => x.id_player === 'P0002').length, 1);
  const st = await langkah(id, 3, 'H003', { id_player: 'P0002', id_skin: 'SK01' });
  assert.equal(st.aksi[2].id_skin, 'SK01');

  await tim.cabutSkinPemain('P0002', 'SK01');
  assert.equal(s.db.data.punya_skin.filter((x) => x.id_player === 'P0002').length, 0);
  assert.equal(s.db.data.draft_action.find((a) => a.turn_number === 3).id_skin, 'SK01'); // draft lama tidak berubah
});

test('tambahSkinPemain: skin ganda 409, pemain atau skin tak dikenal 404, tanpa skin 400', async () => {
  const s = await siapkan();
  await galat(tim.tambahSkinPemain('P0001', 'SK01'), 409, /sudah memiliki skin Epic/); // Kairi sudah punya
  await galat(tim.tambahSkinPemain('P9999', 'SK01'), 404, /Pemain/);
  await galat(tim.tambahSkinPemain('P0002', 'SK99'), 404, /Skin/);
  await galat(tim.tambahSkinPemain('P0002', ''), 400, /Pilih skin/);
  await galat(tim.tambahSkinPemain('P0002', undefined), 400, /Pilih skin/);
  assert.equal(s.db.data.punya_skin.length, 1);
});

test('cabutSkinPemain: skin yang tidak dimiliki 404; pemain tanpa skin lain bisa dihapus lagi', async () => {
  const s = await siapkan();
  await galat(tim.cabutSkinPemain('P0002', 'SK01'), 404, /tidak memiliki/);
  await tim.cabutSkinPemain('P0001', 'SK01');
  assert.deepEqual(await tim.hapusPemain('P0001'), { dihapus: true }); // tidak lagi "dipakai" setelah skin dicabut
});
