'use strict';
/*
 * Evaluator aggregation pipeline tiruan, hanya untuk tes (bukan pengganti MongoDB).
 * Mendukung tahap: $match $lookup $unwind $addFields $project $group $sort $limit $skip $facet $count.
 * Mendukung ekspresi: "$path", $eq $ne $gt $and $or $cond $ifNull $in $add $divide $multiply $round $size $first $map.
 * Akumulator $group: $sum, $first, $max, dan $min. Tahap atau operator lain melempar galat, jadi pipeline yang memakai
 * fitur di luar daftar ini tidak lolos diam-diam.
 */

const ambilPath = (obj, path) => String(path).split('.').reduce((o, k) => (o === undefined || o === null ? undefined : o[k]), obj);
const atur = (obj, key, nilai) => { if (nilai === undefined) delete obj[key]; else obj[key] = nilai; };
const sama = (a, b) => (a instanceof Date && b instanceof Date ? a.getTime() === b.getTime() : a === b);
const adaOperator = (v) => v && typeof v === 'object' && !(v instanceof Date) && !Array.isArray(v) && Object.keys(v).some((k) => k.startsWith('$'));

// ---------------- Ekspresi ----------------
function ekspresi(e, doc) {
  if (typeof e === 'string') {
    if (e.startsWith('$$')) return ambilPath(doc, e.slice(2));
    return e.startsWith('$') ? ambilPath(doc, e.slice(1)) : e;
  }
  if (Array.isArray(e)) return e.map((x) => ekspresi(x, doc));
  if (!e || typeof e !== 'object' || e instanceof Date) return e;
  const kunci = Object.keys(e);
  if (kunci.length === 1 && kunci[0].startsWith('$')) {
    const op = kunci[0], a = e[op];
    const arg = () => (Array.isArray(a) ? a : [a]).map((x) => ekspresi(x, doc));
    switch (op) {
      case '$eq': { const [x, y] = arg(); return sama(x, y); }
      case '$ne': { const [x, y] = arg(); return !sama(x, y); }
      case '$gt': { const [x, y] = arg(); return x !== undefined && x !== null && x > y; }
      case '$and': return a.every((x) => Boolean(ekspresi(x, doc)));
      case '$or': return a.some((x) => Boolean(ekspresi(x, doc)));
      case '$cond': {
        const [k, y, t] = Array.isArray(a) ? a : [a.if, a.then, a.else];
        return ekspresi(k, doc) ? ekspresi(y, doc) : ekspresi(t, doc);
      }
      case '$ifNull': { const [x, y] = arg(); return x === undefined || x === null ? y : x; }
      case '$in': { const [x, daftar] = arg(); if (!Array.isArray(daftar)) throw new Error('$in butuh array'); return daftar.some((y) => sama(x, y)); }
      case '$add': return arg().reduce((s, x) => s + x, 0);
      case '$multiply': return arg().reduce((s, x) => s * x, 1);
      case '$divide': { const [x, y] = arg(); return x / y; }
      case '$round': { const [x, n = 0] = arg(); const f = 10 ** n; return Math.round(x * f) / f; }
      case '$size': return arg()[0].length;
      case '$first': { const [x] = arg(); return Array.isArray(x) ? x[0] : x; }
      case '$map': {
        const arr = ekspresi(a.input, doc) || [], namaVar = a.as || 'this';
        return arr.map((item) => ekspresi(a.in, Object.assign({}, doc, { [namaVar]: item })));
      }
      default: throw new Error('Ekspresi tiruan belum didukung: ' + op);
    }
  }
  const out = {};
  kunci.forEach((k) => atur(out, k, ekspresi(e[k], doc)));
  return out;
}

// ---------------- $match ----------------
function cocok(doc, filter) {
  return Object.entries(filter || {}).every(([k, v]) => {
    const nilai = ambilPath(doc, k);
    if (adaOperator(v)) {
      return Object.entries(v).every(([op, x]) => {
        if (op === '$ne') return !sama(nilai, x);
        if (op === '$in') return x.some((y) => sama(nilai, y));
        if (op === '$type') return x === 'string' && typeof nilai === 'string';
        if (op === '$exists') return (nilai !== undefined) === x;
        throw new Error('Operator $match tiruan belum didukung: ' + op);
      });
    }
    return sama(nilai, v);
  });
}

// Urutan BSON sederhana: tidak ada < null < angka < string < tanggal
const peringkat = (v) => (v === undefined ? 0 : v === null ? 1 : typeof v === 'number' ? 2 : typeof v === 'string' ? 3 : v instanceof Date ? 4 : 5);
function banding(a, b) {
  const pa = peringkat(a), pb = peringkat(b);
  if (pa !== pb) return pa - pb;
  if (pa <= 1) return 0;
  const x = a instanceof Date ? a.getTime() : a, y = b instanceof Date ? b.getTime() : b;
  return x < y ? -1 : x > y ? 1 : 0;
}

// ---------------- Pipeline ----------------
function jalankan(masuk, pipa, sumber) {
  let hasil = masuk;
  pipa.forEach((tahap) => {
    const nama = Object.keys(tahap)[0], p = tahap[nama];
    switch (nama) {
      case '$match':
        hasil = hasil.filter((d) => cocok(d, p));
        break;
      case '$lookup': {
        const asing = sumber(p.from);
        hasil = hasil.map((d) => {
          const lv = ambilPath(d, p.localField);
          // Seperti MongoDB: nilai kosong cocok dengan dokumen yang field-nya kosong atau tidak ada.
          const ketemu = asing.filter((x) => { const fv = ambilPath(x, p.foreignField); return lv == null ? fv == null : sama(lv, fv); });
          return Object.assign({}, d, { [p.as]: ketemu.map((x) => JSON.parse(JSON.stringify(x), (k, v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v) ? new Date(v) : v))) });
        });
        break;
      }
      case '$unwind': {
        const f = p.replace(/^\$/, '');
        hasil = hasil.flatMap((d) => {
          const arr = d[f];
          return Array.isArray(arr) ? arr.map((x) => Object.assign({}, d, { [f]: x })) : [];
        });
        break;
      }
      case '$addFields':
        hasil = hasil.map((d) => {
          const o = Object.assign({}, d);
          Object.entries(p).forEach(([k, e]) => atur(o, k, ekspresi(e, d)));
          return o;
        });
        break;
      case '$project':
        hasil = hasil.map((d) => {
          const o = {};
          if (p._id !== 0 && p._id !== false) atur(o, '_id', d._id);
          Object.entries(p).forEach(([k, e]) => {
            if (k === '_id') { if (e !== 1 && e !== true && e !== 0 && e !== false) atur(o, '_id', ekspresi(e, d)); return; }
            if (e === 1 || e === true) atur(o, k, ambilPath(d, k));
            else if (e !== 0 && e !== false) atur(o, k, ekspresi(e, d));
          });
          return o;
        });
        break;
      case '$group': {
        const { _id: kunciGrup, ...akum } = p, grup = new Map();
        hasil.forEach((d) => {
          const k = ekspresi(kunciGrup, d), s = JSON.stringify(k === undefined ? null : k);
          if (!grup.has(s)) grup.set(s, { _id: k === undefined ? null : k, _sudah: {} });
          const g = grup.get(s);
          Object.entries(akum).forEach(([n, spes]) => {
            const op = Object.keys(spes)[0], v = ekspresi(spes[op], d);
            if (op === '$sum') g[n] = (g[n] || 0) + (typeof v === 'number' ? v : 0);
            else if (op === '$first') { if (!g._sudah[n]) { g._sudah[n] = true; atur(g, n, v); } }
            else if (op === '$max') { if (!g._sudah[n] || banding(v, g[n]) > 0) { g._sudah[n] = true; atur(g, n, v); } }
            else if (op === '$min') { if (!g._sudah[n] || banding(v, g[n]) < 0) { g._sudah[n] = true; atur(g, n, v); } }
            else throw new Error('Akumulator tiruan belum didukung: ' + op);
          });
        });
        hasil = [...grup.values()].map(({ _sudah, ...g }) => g); // eslint-disable-line no-unused-vars
        break;
      }
      case '$sort': {
        const kunci = Object.entries(p);
        hasil = hasil.slice().sort((a, b) => {
          for (const [k, arah] of kunci) { const c = banding(ambilPath(a, k), ambilPath(b, k)); if (c) return c * arah; }
          return 0;
        });
        break;
      }
      case '$limit': hasil = hasil.slice(0, p); break;
      case '$skip': hasil = hasil.slice(p); break;
      case '$count': hasil = hasil.length ? [{ [p]: hasil.length }] : []; break;
      case '$facet': {
        const o = {};
        Object.entries(p).forEach(([n, sub]) => { o[n] = jalankan(hasil, sub, sumber); });
        hasil = [o];
        break;
      }
      default: throw new Error('Tahap aggregate tiruan belum didukung: ' + nama);
    }
  });
  return hasil;
}

module.exports = { jalankan, ekspresi, cocok };
