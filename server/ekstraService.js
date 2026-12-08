'use strict';
/*
 * Tambahan perbaikan UX:
 *  - setPemenang : mengisi, mengubah, atau mengosongkan pemenang match yang sudah ditutup.
 *                  Statistik pemain-hero ikut disesuaikan (cabut hasil lama, terapkan hasil baru).
 */

const { AppError, ubahStat } = require('./draftService');

let db;
const init = (d) => { db = d; };
const c = (nama) => db.collection(nama);

const SISI = ['BLUE', 'RED'];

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

module.exports = { init, setPemenang };
