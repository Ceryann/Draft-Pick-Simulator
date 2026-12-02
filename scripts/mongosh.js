'use strict';
/*
 * Menjalankan skrip mongosh dengan konfigurasi dari .env.
 * Pemakaian: node scripts/mongosh.js db/draft_pick_mongo.js
 * mongosh tidak membaca .env sendiri, jadi pembungkus ini memuat .env lalu memanggil mongosh
 * dengan MONGO_URI; DB_NAME diteruskan lewat lingkungan dan dibaca skrip lewat process.env.
 */
const path = require('path');
const { spawnSync } = require('child_process');
const { loadEnv, samarkanUri, ROOT } = require('../server/loadEnv');

const arg = process.argv[2];
if (!arg) { console.error('Pemakaian: node scripts/mongosh.js <file-skrip.js>'); process.exit(2); }

const env = loadEnv();
const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';
const dbName = process.env.DB_NAME || 'draft_pick';
const file = path.resolve(ROOT, arg);

console.log((env.dimuat ? 'Konfigurasi dari .env' : '.env tidak ditemukan, memakai nilai bawaan') + ' | server: ' + samarkanUri(uri) + ' | database: ' + dbName);

const win = process.platform === 'win32';
const hasil = spawnSync('mongosh', [uri, '--quiet', '--file', file], {
  stdio: 'inherit',
  env: Object.assign({}, process.env, { DB_NAME: dbName }),
  shell: false, // mongosh berupa .cmd di Windows
});

if (hasil.error) {
  console.error(hasil.error.code === 'ENOENT'
    ? 'mongosh tidak ditemukan. Pasang MongoDB Shell lebih dulu: https://www.mongodb.com/docs/mongodb-shell/install/'
    : 'Gagal menjalankan mongosh: ' + hasil.error.message);
  process.exit(1);
}
process.exit(hasil.status === null ? 1 : hasil.status);
