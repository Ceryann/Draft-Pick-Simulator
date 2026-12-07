'use strict';
/* Rute tambahan perbaikan UX. Dipasang dari server.js sebelum penangan galat: require('./rutaUx').pasang(...) */
const ekstra = require('./ekstraService');

function pasang(app, { db, h, cekMatch }) {
  ekstra.init(db);
  // Pemilik match (atau admin) saja yang lolos cekMatch
  app.put('/api/matches/:id/pemenang', cekMatch, h(async (req, res) => res.json(await ekstra.setPemenang(req.params.id, req.body.pemenang))));
  // Semua pengguna yang sudah masuk boleh membuat skin; mengubah dan menghapus skin tetap khusus admin
  app.post('/api/skins', h(async (req, res) => res.status(201).json(await ekstra.tambahSkin(req.body))));
}

module.exports = { pasang };
