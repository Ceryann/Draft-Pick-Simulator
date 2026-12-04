'use strict';
/*
 * Database tiruan dalam memori, hanya untuk tes. Mendukung operasi yang dipakai timService,
 * draftService, dan idBerikut: find/findOne/countDocuments/insertOne/insertMany/updateOne (termasuk
 * $set, $unset, $inc, $setOnInsert, upsert)/deleteOne/deleteMany dan aggregate ($match + $group dengan
 * $sum). View v_draft_board dihitung dari koleksi dasarnya. Unique index ditiru lewat opsi
 * { unik: { koleksi: fn atau [fn, ...] } }; fn(doc) mengembalikan kunci keunikan, atau null bila tidak
 * berlaku. Pemeriksaan berlaku juga saat updateOne.
 */

function cocok(doc, filter) {
  return Object.entries(filter || {}).every(([k, v]) => {
    const nilai = doc[k];
    if (v && typeof v === 'object' && !(v instanceof Date)) {
      return Object.entries(v).every(([op, x]) => {
        if (op === '$ne') return nilai !== x;
        if (op === '$in') return x.includes(nilai);
        if (op === '$type') return x === 'string' && typeof nilai === 'string';
        if (op === '$exists') return (nilai !== undefined) === x;
        throw new Error('Operator tiruan belum didukung: ' + op);
      });
    }
    return nilai === v;
  });
}

const salin = (d) => JSON.parse(JSON.stringify(d), (k, v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v) ? new Date(v) : v));

function buatDb(opsi = {}) {
  const data = {};
  const unik = opsi.unik || {};
  const ambil = (n) => data[n] || (data[n] = []);

  function periksaUnik(nama, docs, doc) {
    [].concat(unik[nama] || []).forEach((kunciUnik) => {
      if (kunciUnik(doc) != null && docs.some((d) => kunciUnik(d) === kunciUnik(doc))) {
        const e = new Error('E11000 duplicate key'); e.code = 11000; throw e;
      }
    });
  }

  // View tiruan: dihitung ulang dari koleksi dasar setiap kali dibaca
  const vista = {
    v_draft_board: () => ambil('draft_action').map((a) => {
      const t = ambil('team').find((x) => x._id === a.id_team) || {};
      const h = ambil('hero').find((x) => x._id === a.id_hero);
      const p = ambil('player').find((x) => x._id === a.id_player);
      return Object.assign({}, a, { hero: h && h.nama_hero, tim: t.nama_tim, sisi: t.warna_aksi, pemain: p && p.nickname });
    }),
  };

  function koleksi(nama) {
    const docs = vista[nama] ? vista[nama]() : ambil(nama);
    const kursor = (hasil) => {
      const k = { sort: (s) => { const [f, arah] = Object.entries(s)[0]; hasil.sort((a, b) => (a[f] > b[f] ? 1 : -1) * arah); return k; },
        limit: (n) => { hasil.splice(n); return k; }, collation: () => k, toArray: async () => hasil.map(salin) };
      return k;
    };
    return {
      find: (filter) => kursor(docs.filter((d) => cocok(d, filter))),
      findOne: async (filter) => { const d = docs.find((x) => cocok(x, filter)); return d ? salin(d) : null; },
      countDocuments: async (filter, o) => { const n = docs.filter((d) => cocok(d, filter)).length; return o && o.limit ? Math.min(n, o.limit) : n; },
      insertOne: async (doc) => {
        if (docs.some((d) => d._id === doc._id)) { const e = new Error('E11000 duplicate key _id'); e.code = 11000; throw e; }
        periksaUnik(nama, docs, doc); docs.push(salin(doc)); return { insertedId: doc._id };
      },
      insertMany: async (baru, o = {}) => {
        const writeErrors = [];
        baru.forEach((doc, index) => {
          try { periksaUnik(nama, docs, doc); docs.push(salin(doc)); } catch (e) {
            if (o.ordered !== false) throw e;
            writeErrors.push({ index, code: e.code });
          }
        });
        if (writeErrors.length) { const e = new Error('bulk write error'); e.writeErrors = writeErrors; throw e; }
        return { insertedCount: baru.length };
      },
      updateOne: async (filter, upd, o = {}) => {
        let d = docs.find((x) => cocok(x, filter));
        if (!d) {
          if (!o.upsert) return { matchedCount: 0 };
          const dasar = Object.fromEntries(Object.entries(filter).filter(([, v]) => typeof v !== 'object'));
          d = Object.assign(dasar, salin(upd.$setOnInsert || {}));
          docs.push(d);
        }
        if (upd.$set || upd.$unset) { // unique index juga berlaku saat memperbarui
          const calon = Object.assign({}, d, salin(upd.$set || {}));
          Object.keys(upd.$unset || {}).forEach((k) => delete calon[k]);
          periksaUnik(nama, docs.filter((x) => x !== d), calon);
        }
        Object.entries(upd.$inc || {}).forEach(([k, v]) => { d[k] = (d[k] || 0) + v; });
        Object.assign(d, salin(upd.$set || {}));
        Object.keys(upd.$unset || {}).forEach((k) => delete d[k]);
        return { matchedCount: 1 };
      },
      deleteOne: async (filter) => { const i = docs.findIndex((x) => cocok(x, filter)); if (i >= 0) docs.splice(i, 1); return { deletedCount: i >= 0 ? 1 : 0 }; },
      deleteMany: async (filter) => { let n = 0; for (let i = docs.length - 1; i >= 0; i--) if (cocok(docs[i], filter)) { docs.splice(i, 1); n++; } return { deletedCount: n }; },
      aggregate: (pipa) => {
        let hasil = docs.map(salin);
        pipa.forEach((tahap) => {
          if (tahap.$match) hasil = hasil.filter((d) => cocok(d, tahap.$match));
          else if (tahap.$group) {
            const { _id: kunciGrup, ...jumlah } = tahap.$group, m = new Map();
            hasil.forEach((d) => {
              const k = typeof kunciGrup === 'string' ? d[kunciGrup.slice(1)] : null;
              const g = m.get(k) || Object.assign({ _id: k }, ...Object.keys(jumlah).map((n) => ({ [n]: 0 })));
              Object.entries(jumlah).forEach(([n, { $sum }]) => { g[n] += typeof $sum === 'string' ? (d[$sum.slice(1)] || 0) : $sum; });
              m.set(k, g);
            });
            hasil = [...m.values()];
          } else throw new Error('Tahap aggregate tiruan belum didukung');
        });
        return { toArray: async () => hasil };
      },
    };
  }
  return { collection: koleksi, data };
}

module.exports = { buatDb };
