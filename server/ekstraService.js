'use strict';
/*
 * Tambahan perbaikan UX:
 *  - setPemenang : mengisi, mengubah, atau mengosongkan pemenang match yang sudah ditutup.
 *                  Statistik pemain-hero ikut disesuaikan (cabut hasil lama, terapkan hasil baru).
 *  - tambahSkin  : membuat skin baru di data master oleh pengguna mana pun yang sudah masuk (sebelumnya hanya admin),
 *                  supaya analis bisa memberi skin ke pemain tanpa menunggu admin.
 */

const { AppError, idBerikut, ubahStat } = require('./draftService');

let db;
const init = (d) => { db = d; };
const c = (nama) => db.collection(nama);

const SISI = ['BLUE', 'RED'];
const TIER = ['Basic', 'Elite', 'Epic', 'Special', 'Legend', 'Collector'];
const rapikan = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const kunci = (s) => rapikan(s).toLowerCase();

async function setPemenang(idMatch, pemenang) {
  const m = await c('match').findOne({ _id: idMatch });
  if (!m) throw new AppError(404, 'Match tidak ditemukan.');
  if (m.status !== 'Selesai') throw new AppError(409, 'Pemenang bisa diubah setelah match ditutup. Saat match masih berjalan, pilih pemenang ketika menutupnya.');
  const baru = pemenang === undefined || pemenang === null || pemenang === '' ? null : String(pemenang);
  if (baru && !SISI.includes(baru)) throw new AppError(400, 'Pemenang harus BLUE atau RED.');
  const lama = m.pemenang || null;
  if (lama === baru) return { pemenang: baru, statistik_diperbarui: 0 };

  // Sisi tiap tim di match ini berasal dari koleksi team; hanya pick yang pemainnya terisi masuk statistik.
  const sisi = new Map((await c('team').find({ id_match: idMatch }).toArray()).map((t) => [t._id, t.warna_aksi]));
  const pick = (await c('draft_action').find({ id_match: idMatch, tipe_aksi: 'PICK' }).toArray()).filter((a) => a.id_hero && a.id_player);
  for (const a of pick) {
    const s = sisi.get(a.id_team);
    if (lama) await ubahStat(a.id_hero, a.id_player, s === lama, -1);
    if (baru) await ubahStat(a.id_hero, a.id_player, s === baru, 1);
  }
  await c('match').updateOne({ _id: idMatch }, baru ? { $set: { pemenang: baru } } : { $unset: { pemenang: '' } });
  return { pemenang: baru, statistik_diperbarui: pick.length };
}

async function tambahSkin(body) {
  const hero = await c('hero').findOne({ _id: String(body.id_hero || '') });
  if (!hero) throw new AppError(400, 'Pilih hero untuk skin ini.');
  const nama = rapikan(body.nama_skin);
  if (!nama) throw new AppError(400, 'Nama skin wajib diisi.');
  if ([...nama].length > 60) throw new AppError(400, 'Nama skin maksimal 60 karakter.');
  if (!TIER.includes(body.tier)) throw new AppError(400, 'Tier harus salah satu dari: ' + TIER.join(', ') + '.');
  const doc = { _id: await idBerikut('hero_skin', 'SK', 4), id_hero: hero._id, nama_skin: nama, tier: body.tier };
  if (body.harga_diamond !== undefined && body.harga_diamond !== null && body.harga_diamond !== '') {
    const h = Number(body.harga_diamond);
    if (!Number.isFinite(h) || h < 0) throw new AppError(400, 'Harga diamond harus angka 0 atau lebih.');
    doc.harga_diamond = h;
  }
  const ada = await c('hero_skin').find({ id_hero: hero._id }).toArray();
  if (ada.some((s) => kunci(s.nama_skin) === kunci(nama))) throw new AppError(409, 'Skin "' + nama + '" untuk ' + hero.nama_hero + ' sudah ada.');
  await c('hero_skin').insertOne(doc);
  return doc;
}

module.exports = { init, setPemenang, tambahSkin };
