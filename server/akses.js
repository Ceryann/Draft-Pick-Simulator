'use strict';
/*
 * Tahap 5: pemisahan data per analis.
 *
 * Pemilik tercatat di tiga dokumen "akar": tim_master, turnamen, dan match (field id_pemilik = _id pengguna).
 * Data lain mengikuti akarnya: pemain lewat id_tim, langkah draft lewat id_match, statistik lewat pemain.
 * Admin melihat semuanya; analis hanya miliknya. Dokumen milik orang lain dijawab 404 (bukan 403),
 * supaya keberadaannya tidak bisa ditebak dari kode galat.
 *
 * Fungsi lingkup() mengembalikan id pemilik untuk dipakai sebagai filter, atau undefined untuk admin (tanpa filter).
 */

const { AppError } = require('./draftService');

let db;
const init = (d) => { db = d; };
const c = (nama) => db.collection(nama);

const admin = (pelaku) => pelaku.peran === 'admin';
const lingkup = (pelaku) => (admin(pelaku) ? undefined : pelaku._id);
// Filter Mongo untuk koleksi akar: {} bagi admin, { id_pemilik } bagi analis.
const filterPemilik = (pelaku) => (admin(pelaku) ? {} : { id_pemilik: pelaku._id });
const milik = (pelaku, doc) => Boolean(doc) && (admin(pelaku) || doc.id_pemilik === pelaku._id);

async function ambilMilik(pelaku, koleksi, id, pesan) {
  const d = await c(koleksi).findOne({ _id: String(id) });
  if (!milik(pelaku, d)) throw new AppError(404, pesan);
  return d;
}
const pastikanTim = (pelaku, id) => ambilMilik(pelaku, 'tim_master', id, 'Tim tidak ditemukan.');
const pastikanTurnamen = (pelaku, id) => ambilMilik(pelaku, 'turnamen', id, 'Turnamen tidak ditemukan.');
const pastikanMatch = (pelaku, id) => ambilMilik(pelaku, 'match', id, 'Match tidak ditemukan.');

async function pastikanPemain(pelaku, id) {
  const p = await c('player').findOne({ _id: String(id) });
  if (!p) throw new AppError(404, 'Pemain tidak ditemukan.');
  if (!admin(pelaku)) {
    const t = p.id_tim ? await c('tim_master').findOne({ _id: p.id_tim }) : null;
    if (!milik(pelaku, t)) throw new AppError(404, 'Pemain tidak ditemukan.');
  }
  return p;
}

// id tim, pemain, dan match milik seorang analis (null untuk admin = tanpa batas)
async function idTimMilik(pelaku) {
  if (admin(pelaku)) return null;
  return (await c('tim_master').find({ id_pemilik: pelaku._id }).toArray()).map((t) => t._id);
}
async function idPemainMilik(pelaku) {
  if (admin(pelaku)) return null;
  const tim = await idTimMilik(pelaku);
  return (await c('player').find({ id_tim: { $in: tim } }).toArray()).map((p) => p._id);
}
async function idMatchMilik(pelaku) {
  if (admin(pelaku)) return null;
  return (await c('match').find({ id_pemilik: pelaku._id }).toArray()).map((m) => m._id);
}

// Tahap $match pembuka untuk statistik berbasis draft_action; kosong bagi admin.
const sebatas = (ids, field) => (ids ? [{ $match: { [field]: { $in: ids } } }] : []);

module.exports = {
  init, admin, lingkup, filterPemilik, milik,
  pastikanTim, pastikanTurnamen, pastikanMatch, pastikanPemain,
  idTimMilik, idPemainMilik, idMatchMilik, sebatas,
};
