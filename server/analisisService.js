'use strict';
/*
 * Tahap 3: analisis per tim, turnamen, dan pemain.
 *
 * Semua angka dihitung di MongoDB lewat aggregation pipeline ($lookup, $unwind, $addFields, $facet,
 * $group, $project, $sort, $limit). Backend hanya memilih pipeline dan merapikan hasilnya
 * (mis. menghitung persen), tanpa menarik seluruh data ke Node.
 *
 * Aturan hitung (sama untuk ketiga analisis):
 *  - Hanya match berstatus Selesai. Langkah Timeout tidak ikut (tidak punya hero).
 *  - "dicatat" = match yang pemenangnya sudah dicatat. Win rate = menang / dicatat, bukan menang / main,
 *    supaya match tanpa pemenang tidak dihitung sebagai kekalahan.
 *  - Sisi tim (BLUE/RED) berasal dari koleksi team (salinan per match), bukan dari tim permanen.
 */

const { AppError } = require('./draftService');

let db;
const init = (d) => { db = d; };

// ---------------------------------------------------------------------
// Pembantu pipeline
// ---------------------------------------------------------------------
// $lookup ke satu dokumen lain berdasarkan _id, lalu $unwind (dokumen yatim ikut tersaring).
const gabung = (from, localField, as) => [
  { $lookup: { from, localField, foreignField: '_id', as } },
  { $unwind: '$' + as },
];
const satu = (kondisi) => ({ $cond: [kondisi, 1, 0] });
const PEMENANG_ADA = { $in: [{ $ifNull: ['$m.pemenang', ''] }, ['BLUE', 'RED']] };
const MENANG = { $eq: ['$m.pemenang', '$warna_aksi'] };

// Jumlah dan hasil per kelompok: n = dipakai, dicatat = match yang pemenangnya tercatat, menang.
const hitung = () => ({ n: { $sum: 1 }, dicatat: { $sum: '$dicatat' }, menang: { $sum: '$menang' } });

// Sepuluh hero teratas dari satu cabang $facet (nama hero diambil setelah $group agar $lookup sedikit).
const topHero = (saring, { denganHasil = false, limit = 10 } = {}) => [
  { $match: saring },
  { $group: Object.assign({ _id: '$a.id_hero' }, denganHasil ? hitung() : { n: { $sum: 1 } }) },
  ...gabung('hero', '_id', 'h'),
  { $project: Object.assign({ hero: '$h.nama_hero', n: 1 }, denganHasil ? { dicatat: 1, menang: 1 } : {}) },
  { $sort: { n: -1, hero: 1 } },
  { $limit: limit },
];

// ---------------------------------------------------------------------
// Pipeline TIM (dimulai dari koleksi team: satu dokumen = satu keikutsertaan tim di satu match)
// ---------------------------------------------------------------------
function pipelineTimMatch(idTim) {
  return [
    { $match: { id_tim_master: idTim } },
    ...gabung('match', 'id_match', 'm'),
    { $match: { 'm.status': 'Selesai' } },
    { $addFields: { dicatat: satu(PEMENANG_ADA), menang: satu(MENANG) } },
    {
      $facet: {
        total: [{ $group: Object.assign({ _id: null }, hitung()) }],
        per_sisi: [{ $group: Object.assign({ _id: '$warna_aksi' }, hitung()) }, { $sort: { _id: 1 } }],
        lawan: [
          { $lookup: { from: 'team', localField: 'id_match', foreignField: 'id_match', as: 'semua' } },
          { $unwind: '$semua' },
          { $addFields: { bukan_saya: { $ne: ['$semua._id', '$_id'] } } },
          { $match: { bukan_saya: true } },
          { $group: Object.assign({ _id: '$semua.id_tim_master' }, hitung()) },
          ...gabung('tim_master', '_id', 'lw'),
          { $project: { nama_tim: '$lw.nama_tim', n: 1, dicatat: 1, menang: 1 } },
          { $sort: { n: -1, nama_tim: 1 } },
        ],
      },
    },
  ];
}

function pipelineTimDraft(idTim, limit = 10) {
  const milik = (tipe) => ({ milik: true, 'a.tipe_aksi': tipe });
  const lawan = (tipe) => ({ milik: false, 'a.tipe_aksi': tipe });
  return [
    { $match: { id_tim_master: idTim } },
    ...gabung('match', 'id_match', 'm'),
    { $match: { 'm.status': 'Selesai' } },
    { $lookup: { from: 'draft_action', localField: 'id_match', foreignField: 'id_match', as: 'a' } },
    { $unwind: '$a' },
    { $match: { 'a.status': 'Selesai' } },
    { $addFields: { milik: { $eq: ['$a.id_team', '$_id'] }, dicatat: satu(PEMENANG_ADA), menang: satu(MENANG) } },
    {
      $facet: {
        ban_sendiri: topHero(milik('BAN'), { limit }),
        ban_lawan: topHero(lawan('BAN'), { limit }), // hero yang dibuang lawan untuk melawan tim ini
        pick_sendiri: topHero(milik('PICK'), { denganHasil: true, limit }),
        pick_lawan: topHero(lawan('PICK'), { limit }),
        per_lane: [
          { $match: Object.assign({ 'a.lane': { $exists: true } }, milik('PICK')) },
          { $group: Object.assign({ _id: '$a.lane' }, hitung()) },
          { $sort: { n: -1, _id: 1 } },
        ],
        per_pemain: [
          { $match: Object.assign({ 'a.id_player': { $exists: true } }, milik('PICK')) },
          { $group: Object.assign({ _id: '$a.id_player' }, hitung()) },
          ...gabung('player', '_id', 'p'),
          { $project: { nickname: '$p.nickname', n: 1, dicatat: 1, menang: 1 } },
          { $sort: { n: -1, nickname: 1 } },
        ],
      },
    },
  ];
}

// ---------------------------------------------------------------------
// Pipeline TURNAMEN (dimulai dari koleksi match)
// ---------------------------------------------------------------------
function pipelineTurnamenMatch(idTurnamen) {
  return [
    { $match: { id_turnamen: idTurnamen } },
    {
      $facet: {
        per_status: [{ $group: { _id: '$status', n: { $sum: 1 } } }],
        per_tahap: [
          { $match: { status: 'Selesai' } },
          { $group: { _id: '$tahap', n: { $sum: 1 } } },
          { $sort: { n: -1, _id: 1 } },
        ],
        per_sisi: [
          { $match: { status: 'Selesai', pemenang: { $in: ['BLUE', 'RED'] } } },
          { $group: { _id: '$pemenang', n: { $sum: 1 } } },
          { $sort: { _id: 1 } },
        ],
        klasemen: [
          { $match: { status: 'Selesai' } },
          { $lookup: { from: 'team', localField: '_id', foreignField: 'id_match', as: 't' } },
          { $unwind: '$t' },
          {
            $addFields: {
              dicatat: satu({ $in: [{ $ifNull: ['$pemenang', ''] }, ['BLUE', 'RED']] }),
              menang: satu({ $eq: ['$pemenang', '$t.warna_aksi'] }),
            },
          },
          { $group: Object.assign({ _id: '$t.id_tim_master' }, hitung()) },
          ...gabung('tim_master', '_id', 'tm'),
          { $project: { nama_tim: '$tm.nama_tim', n: 1, dicatat: 1, menang: 1 } },
          { $sort: { menang: -1, n: -1, nama_tim: 1 } },
        ],
      },
    },
  ];
}

// Satu baris per hero: berapa kali di-ban, di-pick, dan hasilnya saat di-pick. Presence dihitung di JS.
function pipelineTurnamenHero(idTurnamen, limit = 200) {
  const adalah = (tipe) => ({ $eq: ['$a.tipe_aksi', tipe] });
  return [
    { $match: { id_turnamen: idTurnamen, status: 'Selesai' } },
    { $lookup: { from: 'draft_action', localField: '_id', foreignField: 'id_match', as: 'a' } },
    { $unwind: '$a' },
    { $match: { 'a.status': 'Selesai' } },
    ...gabung('team', 'a.id_team', 't'),
    {
      $addFields: {
        ban: satu(adalah('BAN')),
        pick: satu(adalah('PICK')),
        pick_dicatat: satu({ $and: [adalah('PICK'), { $in: [{ $ifNull: ['$pemenang', ''] }, ['BLUE', 'RED']] }] }),
        pick_menang: satu({ $and: [adalah('PICK'), { $eq: ['$pemenang', '$t.warna_aksi'] }] }),
      },
    },
    {
      $group: {
        _id: '$a.id_hero',
        ban: { $sum: '$ban' }, pick: { $sum: '$pick' },
        pick_dicatat: { $sum: '$pick_dicatat' }, pick_menang: { $sum: '$pick_menang' },
      },
    },
    ...gabung('hero', '_id', 'h'),
    { $project: { hero: '$h.nama_hero', ban: 1, pick: 1, pick_dicatat: 1, pick_menang: 1, total: { $add: ['$ban', '$pick'] } } },
    { $sort: { total: -1, hero: 1 } },
    { $limit: limit },
  ];
}

// ---------------------------------------------------------------------
// Pipeline PEMAIN (dimulai dari draft_action: pick yang pemainnya sudah diisi)
// ---------------------------------------------------------------------
function pipelinePemain(idPemain) {
  const favorit = (field, koleksi) => [
    { $match: { [field]: { $exists: true } } },
    { $group: { _id: '$' + field, n: { $sum: 1 } } },
    ...gabung(koleksi, '_id', 'x'),
    { $project: { nama: '$x.nama_' + koleksi, n: 1 } },
    { $sort: { n: -1, nama: 1 } },
    { $limit: 3 },
  ];
  return [
    { $match: { id_player: idPemain, tipe_aksi: 'PICK', status: 'Selesai' } },
    ...gabung('match', 'id_match', 'm'),
    { $match: { 'm.status': 'Selesai' } },
    ...gabung('team', 'id_team', 't'),
    {
      $addFields: {
        dicatat: satu({ $in: [{ $ifNull: ['$m.pemenang', ''] }, ['BLUE', 'RED']] }),
        menang: satu({ $eq: ['$m.pemenang', '$t.warna_aksi'] }),
      },
    },
    {
      $facet: {
        total: [{ $group: Object.assign({ _id: null }, hitung()) }],
        hero: [
          { $group: Object.assign({ _id: '$id_hero' }, hitung()) },
          ...gabung('hero', '_id', 'h'),
          { $project: { hero: '$h.nama_hero', n: 1, dicatat: 1, menang: 1 } },
          { $sort: { n: -1, hero: 1 } },
          { $limit: 10 },
        ],
        lane: [
          { $match: { lane: { $exists: true } } },
          { $group: Object.assign({ _id: '$lane' }, hitung()) },
          { $sort: { n: -1, _id: 1 } },
        ],
        spell: favorit('id_spell', 'spell'),
        emblem: favorit('id_emblem', 'emblem'),
        terbaru: [
          { $sort: { 'm.tanggal_match': -1, turn_number: 1 } },
          { $limit: 8 },
          ...gabung('hero', 'id_hero', 'h'),
          {
            $project: {
              id_match: 1, hero: '$h.nama_hero', lane: 1, sisi: '$t.warna_aksi', tim: '$t.nama_tim',
              tanggal: '$m.tanggal_match', dicatat: 1, menang: 1,
            },
          },
        ],
      },
    },
  ];
}

// ---------------------------------------------------------------------
// Merapikan hasil
// ---------------------------------------------------------------------
// Win rate dalam persen satu desimal; null bila belum ada match yang pemenangnya tercatat.
const persen = (menang, dicatat) => (dicatat > 0 ? Math.round((menang / dicatat) * 1000) / 10 : null);
const hasilRingkas = (r) => ({ main: r.n, dicatat: r.dicatat, menang: r.menang, kalah: r.dicatat - r.menang, win_rate: persen(r.menang, r.dicatat) });
const KOSONG = { n: 0, dicatat: 0, menang: 0 };
const facet = async (koleksi, pipa) => (await db.collection(koleksi).aggregate(pipa).toArray())[0] || {};

// ---------------------------------------------------------------------
// Win rate hero yang dibatasi pada data satu pemilik (tahap 5)
// ---------------------------------------------------------------------
// v_hero_stats menjumlah seluruh pemain dan seluruh match, jadi tidak bisa dipakai untuk analis yang hanya boleh
// melihat datanya sendiri. Fungsi ini menghasilkan bentuk yang sama (nama_hero, total_match, total_menang, win_rate,
// avg_mmr, total_ban, total_pick) dari pemain dan match milik analis itu. Penjumlahan dilakukan di MongoDB lewat
// $group; penggabungan hasil ban/pick dengan statistik pemain dilakukan di Node.
async function winrateHero({ idPemain, idMatch, min = 1, limit = 15 }) {
  const [stat, aksi, hero] = await Promise.all([
    db.collection('player_hero_stat').aggregate([
      { $match: { id_player: { $in: idPemain } } },
      { $group: { _id: '$id_hero', total_match: { $sum: '$total_match_hero' }, total_menang: { $sum: '$total_menang' }, mmr: { $sum: '$mmr_hero' }, n: { $sum: 1 } } },
    ]).toArray(),
    db.collection('draft_action').aggregate([
      { $match: { id_match: { $in: idMatch }, id_hero: { $type: 'string' } } },
      { $group: { _id: { hero: '$id_hero', tipe: '$tipe_aksi' }, n: { $sum: 1 } } },
    ]).toArray(),
    db.collection('hero').find({}).toArray(),
  ]);
  const nama = new Map(hero.map((h) => [h._id, h.nama_hero]));
  const jumlah = (id, tipe) => aksi.filter((x) => x._id.hero === id && x._id.tipe === tipe).reduce((s, x) => s + x.n, 0);
  return stat
    .filter((x) => x.total_match >= min && nama.has(x._id))
    .map((x) => ({
      _id: x._id, nama_hero: nama.get(x._id), total_match: x.total_match, total_menang: x.total_menang,
      win_rate: persen(x.total_menang, x.total_match), avg_mmr: Math.round(x.mmr / x.n),
      total_ban: jumlah(x._id, 'BAN'), total_pick: jumlah(x._id, 'PICK'),
    }))
    .sort((a, b) => b.win_rate - a.win_rate || a.nama_hero.localeCompare(b.nama_hero))
    .slice(0, limit);
}

// ---------------------------------------------------------------------
// Analisis
// ---------------------------------------------------------------------
async function analisisTim(id) {
  const tim = await db.collection('tim_master').findOne({ _id: id });
  if (!tim) throw new AppError(404, 'Tim tidak ditemukan.');
  const [m, d] = await Promise.all([facet('team', pipelineTimMatch(id)), facet('team', pipelineTimDraft(id))]);
  const sisi = (s) => hasilRingkas((m.per_sisi || []).find((x) => x._id === s) || KOSONG);
  const dgHasil = (x) => ({ hero: x.hero, n: x.n, dicatat: x.dicatat, menang: x.menang, win_rate: persen(x.menang, x.dicatat) });
  return {
    tim: { _id: tim._id, nama_tim: tim.nama_tim, singkatan: tim.singkatan, aktif: tim.aktif !== false },
    ringkasan: hasilRingkas((m.total || [])[0] || KOSONG),
    per_sisi: { BLUE: sisi('BLUE'), RED: sisi('RED') },
    lawan: (m.lawan || []).map((x) => Object.assign({ nama_tim: x.nama_tim }, hasilRingkas(x))),
    ban_sendiri: (d.ban_sendiri || []).map((x) => ({ hero: x.hero, n: x.n })),
    ban_lawan: (d.ban_lawan || []).map((x) => ({ hero: x.hero, n: x.n })),
    pick_sendiri: (d.pick_sendiri || []).map(dgHasil),
    pick_lawan: (d.pick_lawan || []).map((x) => ({ hero: x.hero, n: x.n })),
    per_lane: (d.per_lane || []).map((x) => ({ lane: x._id, n: x.n, dicatat: x.dicatat, menang: x.menang, win_rate: persen(x.menang, x.dicatat) })),
    per_pemain: (d.per_pemain || []).map((x) => ({ _id: x._id, nickname: x.nickname, n: x.n, dicatat: x.dicatat, menang: x.menang, win_rate: persen(x.menang, x.dicatat) })),
  };
}

async function analisisTurnamen(id) {
  const t = await db.collection('turnamen').findOne({ _id: id });
  if (!t) throw new AppError(404, 'Turnamen tidak ditemukan.');
  const [m, hero] = await Promise.all([
    facet('match', pipelineTurnamenMatch(id)),
    db.collection('match').aggregate(pipelineTurnamenHero(id)).toArray(),
  ]);
  const status = (s) => ((m.per_status || []).find((x) => x._id === s) || { n: 0 }).n;
  const selesai = status('Selesai');
  const sisiMenang = (s) => ((m.per_sisi || []).find((x) => x._id === s) || { n: 0 }).n;
  const kebanyakan = (kunci) => hero.filter((x) => x[kunci] > 0).sort((a, b) => b[kunci] - a[kunci] || a.hero.localeCompare(b.hero)).slice(0, 10);
  return {
    turnamen: { _id: t._id, nama_turnamen: t.nama_turnamen, tanggal_mulai: t.tanggal_mulai, tanggal_selesai: t.tanggal_selesai, aktif: t.aktif !== false },
    ringkasan: { total: status('Selesai') + status('Berlangsung') + status('Terjadwal'), selesai, berlangsung: status('Berlangsung'), terjadwal: status('Terjadwal') },
    per_tahap: (m.per_tahap || []).map((x) => ({ tahap: x._id || '(tanpa tahap)', n: x.n })),
    sisi: { BLUE: sisiMenang('BLUE'), RED: sisiMenang('RED'), dicatat: sisiMenang('BLUE') + sisiMenang('RED') },
    klasemen: (m.klasemen || []).map((x) => Object.assign({ _id: x._id, nama_tim: x.nama_tim }, hasilRingkas(x))),
    ban_teratas: kebanyakan('ban').map((x) => ({ hero: x.hero, n: x.ban })),
    pick_teratas: kebanyakan('pick').map((x) => ({ hero: x.hero, n: x.pick, dicatat: x.pick_dicatat, menang: x.pick_menang, win_rate: persen(x.pick_menang, x.pick_dicatat) })),
    // Presence: berapa persen match selesai yang memuat hero ini (ban atau pick). Satu hero maksimal sekali per match.
    presence: hero.slice(0, 10).map((x) => ({ hero: x.hero, ban: x.ban, pick: x.pick, presence: selesai ? Math.round(((x.ban + x.pick) / selesai) * 1000) / 10 : null })),
  };
}

async function analisisPemain(id) {
  const p = await db.collection('player').findOne({ _id: id });
  if (!p) throw new AppError(404, 'Pemain tidak ditemukan.');
  const tim = p.id_tim ? await db.collection('tim_master').findOne({ _id: p.id_tim }) : null;
  const r = await facet('draft_action', pipelinePemain(id));
  const total = (r.total || [])[0] || KOSONG;
  const dg = (x) => ({ n: x.n, dicatat: x.dicatat, menang: x.menang, win_rate: persen(x.menang, x.dicatat) });
  return {
    pemain: { _id: p._id, nickname: p.nickname, lane_utama: p.lane_utama, id_tim: p.id_tim, nama_tim: tim ? tim.nama_tim : null, aktif: p.aktif !== false },
    ringkasan: hasilRingkas(total),
    hero: (r.hero || []).map((x) => Object.assign({ hero: x.hero }, dg(x))),
    lane: (r.lane || []).map((x) => Object.assign({ lane: x._id }, dg(x))),
    spell: (r.spell || []).map((x) => ({ nama: x.nama, n: x.n })),
    emblem: (r.emblem || []).map((x) => ({ nama: x.nama, n: x.n })),
    terbaru: (r.terbaru || []).map((x) => ({
      id_match: x.id_match, hero: x.hero, lane: x.lane, sisi: x.sisi, tim: x.tim, tanggal: x.tanggal,
      hasil: x.dicatat ? (x.menang ? 'Menang' : 'Kalah') : null,
    })),
  };
}

module.exports = {
  init, analisisTim, analisisTurnamen, analisisPemain, winrateHero, persen,
  pipelineTimMatch, pipelineTimDraft, pipelineTurnamenMatch, pipelineTurnamenHero, pipelinePemain,
};
