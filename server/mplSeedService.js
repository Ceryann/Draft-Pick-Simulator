'use strict';
/*
 * Seeding otomatis data MPL Indonesia Season 18 (turnamen, 9 tim beserta roster,
 * 34 game Playoff, dan 7 game Grand Final) untuk setiap akun analis yang baru mendaftar.
 *
 * Operasi dijalankan melalui batch insert agar pendaftaran akun tetap cepat dan atomik-bersih
 * (disediakan hapusDataPemilik untuk rollback bila penulisan gagal di tengah jalan).
 */

const { parseTanggal } = require('./draftService');
const { TURNAMEN, ROSTER_MPL_S18, PEMAIN_TIM, SEMUA_SERI_PLAYOFF } = require('./mplS18Data');

const rapikan = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
const padId = (awalan, nomor, lebar) => awalan + String(nomor).padStart(lebar, '0');

// Antrean dalam satu proses agar dua pendaftaran bersamaan tidak berebut nomor ID berurutan.
let antrean = Promise.resolve();
function denganAntrean(fn) {
  const janji = antrean.then(fn, fn);
  antrean = janji.catch(() => {});
  return janji;
}

async function nomorBerikut(db, koleksi, field, awalan) {
  const filter = field === '_id' ? {} : { [field]: { $exists: true } };
  const t = await db.collection(koleksi)
    .find(filter, { projection: { [field]: 1 } })
    .collation({ locale: 'en_US', numericOrdering: true })
    .sort({ [field]: -1 })
    .limit(1)
    .toArray();
  const pola = new RegExp('^' + awalan + '(\\d+)$');
  const val = t.length ? t[0][field] : null;
  const m = typeof val === 'string' ? val.match(pola) : null;
  if (m) return parseInt(m[1], 10) + 1;
  if (!t.length) return 1;

  // Jika ada ID berawalan lain yang urutannya lebih besar, cari nomor terbesar untuk awalan ini.
  const semua = await db.collection(koleksi).find(filter, { projection: { [field]: 1 } }).toArray();
  let maks = 0;
  for (const doc of semua) {
    const v = doc[field];
    const cocokan = typeof v === 'string' ? v.match(pola) : null;
    if (cocokan) maks = Math.max(maks, parseInt(cocokan[1], 10));
  }
  return maks + 1;
}

const isDuplicateIdError = (err) => Boolean(
  err && err.code === 11000 && (
    (err.keyPattern && '_id' in err.keyPattern) ||
    /\b_id_?\b/.test(String(err.message || ''))
  )
);

function formatTournamentValid(format) {
  if (!format || !Array.isArray(format.urutan) || format.urutan.length !== 20) return false;
  const hit = { BAN: { BLUE: 0, RED: 0 }, PICK: { BLUE: 0, RED: 0 } };
  for (const u of format.urutan) {
    if (!hit[u.tipe] || !(u.sisi in hit[u.tipe])) return false;
    hit[u.tipe][u.sisi] += 1;
  }
  return hit.BAN.BLUE === 5 && hit.BAN.RED === 5 && hit.PICK.BLUE === 5 && hit.PICK.RED === 5;
}

async function siapkanMaster(db) {
  const format = await db.collection('draft_format').findOne({ _id: 'F03' });
  if (!formatTournamentValid(format)) return null;

  const heroes = await db.collection('hero').find().toArray();
  const heroMap = new Map(heroes.map((h) => [rapikan(h.nama_hero), h._id]));
  const idHero = (nama) => {
    const id = heroMap.get(rapikan(nama));
    if (!id) throw new Error('Hero "' + nama + '" tidak ditemukan di database.');
    return id;
  };

  // Validasi semua nama hero sebelum mulai menulis apa pun ke database.
  for (const seri of SEMUA_SERI_PLAYOFF) {
    for (const g of seri.games) {
      for (const sisi of ['BLUE', 'RED']) {
        for (const nama of g.bans[sisi]) if (nama) idHero(nama);
        for (const pick of g.picks[sisi]) idHero(pick.hero);
      }
    }
  }

  const urutan = [...format.urutan].sort((a, b) => a.turn - b.turn);
  return { format, urutan, idHero };
}

async function hapusDataPemilik(db, pemilikId) {
  const timIds = (await db.collection('tim_master').find({ id_pemilik: pemilikId }, { projection: { _id: 1 } }).toArray()).map((t) => t._id);
  if (timIds.length) {
    const playerIds = (await db.collection('player').find({ id_tim: { $in: timIds } }, { projection: { _id: 1 } }).toArray()).map((p) => p._id);
    if (playerIds.length) {
      await db.collection('player_hero_stat').deleteMany({ id_player: { $in: playerIds } });
      await db.collection('player').deleteMany({ _id: { $in: playerIds } });
    }
    await db.collection('tim_master').deleteMany({ id_pemilik: pemilikId });
  }

  const matchIds = (await db.collection('match').find({ id_pemilik: pemilikId }, { projection: { _id: 1 } }).toArray()).map((m) => m._id);
  if (matchIds.length) {
    await db.collection('draft_action').deleteMany({ id_match: { $in: matchIds } });
    await db.collection('team').deleteMany({ id_match: { $in: matchIds } });
    await db.collection('match').deleteMany({ id_pemilik: pemilikId });
  }
  await db.collection('turnamen').deleteMany({ id_pemilik: pemilikId });
}

async function bersihkanSisipan(db, sisipan) {
  if (sisipan.statIds.length) await db.collection('player_hero_stat').deleteMany({ _id: { $in: sisipan.statIds } }).catch(() => {});
  for (const [id, inc] of sisipan.statInc) {
    await db.collection('player_hero_stat').updateOne(
      { _id: id },
      { $inc: { total_match_hero: -inc.total_match_hero, total_menang: -inc.total_menang } }
    ).catch(() => {});
  }
  if (sisipan.actionIds.length) await db.collection('draft_action').deleteMany({ _id: { $in: sisipan.actionIds } }).catch(() => {});
  if (sisipan.teamIds.length) await db.collection('team').deleteMany({ _id: { $in: sisipan.teamIds } }).catch(() => {});
  if (sisipan.matchIds.length) await db.collection('match').deleteMany({ _id: { $in: sisipan.matchIds } }).catch(() => {});
  if (sisipan.playerIds.length) await db.collection('player').deleteMany({ _id: { $in: sisipan.playerIds } }).catch(() => {});
  if (sisipan.timIds.length) await db.collection('tim_master').deleteMany({ _id: { $in: sisipan.timIds } }).catch(() => {});
  if (sisipan.turnamenId) await db.collection('turnamen').deleteOne({ _id: sisipan.turnamenId }).catch(() => {});
}

async function seedUntukPemilikSekali(db, pemilikId, master) {
  const [trnAdaSemua, timAdaSemua] = await Promise.all([
    db.collection('turnamen').find({ id_pemilik: pemilikId }).toArray(),
    db.collection('tim_master').find({ id_pemilik: pemilikId }).toArray(),
  ]);

  let turnamen = trnAdaSemua.find((t) => rapikan(t.nama_turnamen) === rapikan(TURNAMEN.nama_turnamen));
  const existingTeamIds = timAdaSemua.map((t) => t._id);
  const [existingPlayers, matchAda] = await Promise.all([
    existingTeamIds.length
      ? db.collection('player').find({ id_tim: { $in: existingTeamIds } }).toArray()
      : Promise.resolve([]),
    turnamen
      ? db.collection('match').find({ id_pemilik: pemilikId, id_turnamen: turnamen._id }).toArray()
      : Promise.resolve([]),
  ]);
  const teamMatchAda = matchAda.length
    ? await db.collection('team').find({ id_match: { $in: matchAda.map((m) => m._id) } }).toArray()
    : [];

  const [trnNo, timNo, playerNo, matchNo, teamNo, actionNo, statNo, seriNo] = await Promise.all([
    nomorBerikut(db, 'turnamen', '_id', 'TRN'),
    nomorBerikut(db, 'tim_master', '_id', 'TIM'),
    nomorBerikut(db, 'player', '_id', 'P'),
    nomorBerikut(db, 'match', '_id', 'M'),
    nomorBerikut(db, 'team', '_id', 'T'),
    nomorBerikut(db, 'draft_action', '_id', 'A'),
    nomorBerikut(db, 'player_hero_stat', '_id', 'PHS'),
    nomorBerikut(db, 'match', 'id_seri', 'SR'),
  ]);

  const no = {
    trn: trnNo, tim: timNo, player: playerNo, match: matchNo,
    team: teamNo, action: actionNo, stat: statNo, seri: seriNo,
  };

  // 1. Turnamen
  let turnamenBaru = null;
  if (!turnamen) {
    turnamenBaru = {
      _id: padId('TRN', no.trn++, 3),
      nama_turnamen: TURNAMEN.nama_turnamen,
      id_pemilik: pemilikId,
      id_format: master.format._id,
      tanggal_mulai: parseTanggal(TURNAMEN.tanggal_mulai, 'Tanggal mulai'),
      tanggal_selesai: parseTanggal(TURNAMEN.tanggal_selesai, 'Tanggal selesai'),
      aktif: true,
    };
    turnamen = turnamenBaru;
  }

  // 2. Tim & Roster
  const timAdaMap = new Map(timAdaSemua.map((t) => [rapikan(t.nama_tim), t]));
  const playersByTeamId = new Map();
  for (const p of existingPlayers) {
    if (!playersByTeamId.has(p.id_tim)) playersByTeamId.set(p.id_tim, []);
    playersByTeamId.get(p.id_tim).push(p);
  }

  const timBaruDocs = [];
  const pemainBaruDocs = [];
  const timByName = new Map();
  const pemainByTim = new Map();

  for (const entri of ROSTER_MPL_S18) {
    let tim = timAdaMap.get(rapikan(entri.nama_tim));
    if (!tim) {
      tim = {
        _id: padId('TIM', no.tim++, 3),
        nama_tim: entri.nama_tim,
        id_pemilik: pemilikId,
        aktif: true,
      };
      if (entri.singkatan) tim.singkatan = entri.singkatan;
      timBaruDocs.push(tim);
    }

    const daftarPemain = playersByTeamId.get(tim._id) || [];
    const petaPemain = new Map(daftarPemain.map((p) => [rapikan(p.nickname), p._id]));
    for (const p of entri.pemain) {
      if (petaPemain.has(rapikan(p.nickname))) continue;
      const docPemain = {
        _id: padId('P', no.player++, 4),
        nickname: p.nickname,
        id_tim: tim._id,
        aktif: true,
      };
      if (p.lane_utama) docPemain.lane_utama = p.lane_utama;
      pemainBaruDocs.push(docPemain);
      petaPemain.set(rapikan(docPemain.nickname), docPemain._id);
    }

    timByName.set(rapikan(tim.nama_tim), tim);
    pemainByTim.set(rapikan(tim.nama_tim), petaPemain);
  }

  // 3. Pertandingan Playoff & Grand Final
  const teamIdsByMatch = new Map();
  for (const t of teamMatchAda) {
    if (!teamIdsByMatch.has(t.id_match)) teamIdsByMatch.set(t.id_match, new Set());
    if (t.id_tim_master) teamIdsByMatch.get(t.id_match).add(t.id_tim_master);
  }
  const cariMatchAda = (tahap, gameKe, idTimA, idTimB) => matchAda.find((m) => {
    if (m.tahap !== tahap || m.game_ke !== gameKe) return false;
    const ids = teamIdsByMatch.get(m._id);
    return ids && ids.size === 2 && ids.has(idTimA) && ids.has(idTimB);
  });

  const matchBaruDocs = [];
  const teamBaruDocs = [];
  const actionBaruDocs = [];
  const statDelta = new Map();
  const waktuDasar = Date.now();
  let waktuOffset = 0;

  for (const seri of SEMUA_SERI_PLAYOFF) {
    const timA = timByName.get(rapikan(seri.timA));
    const timB = timByName.get(rapikan(seri.timB));
    let idSeri = null;
    const gameBaru = [];

    for (const g of seri.games) {
      const sudah = cariMatchAda(seri.tahap, g.game_ke, timA._id, timB._id);
      if (sudah) {
        if (!idSeri && sudah.id_seri) idSeri = sudah.id_seri;
      } else {
        gameBaru.push(g);
      }
    }
    if (!gameBaru.length) continue;
    if (!idSeri) idSeri = padId('SR', no.seri++, 3);

    const tanggalMatch = parseTanggal(seri.tanggal, 'Tanggal pertandingan');
    for (const g of gameBaru) {
      const timBiru = timByName.get(rapikan(g.blue));
      const timMerah = timByName.get(rapikan(g.red));
      const idMatch = padId('M', no.match++, 3);
      const idTeamBiru = padId('T', no.team++, 4);
      const idTeamMerah = padId('T', no.team++, 4);

      matchBaruDocs.push({
        _id: idMatch,
        id_format: master.format._id,
        id_pemilik: pemilikId,
        id_turnamen: turnamen._id,
        id_seri: idSeri,
        bo: seri.bo,
        tahap: seri.tahap,
        game_ke: g.game_ke,
        tanggal_match: new Date(tanggalMatch.getTime()),
        status: 'Selesai',
        pemenang: g.pemenang,
      });

      teamBaruDocs.push(
        { _id: idTeamBiru, id_match: idMatch, id_tim_master: timBiru._id, nama_tim: timBiru.nama_tim, warna_aksi: 'BLUE' },
        { _id: idTeamMerah, id_match: idMatch, id_tim_master: timMerah._id, nama_tim: timMerah.nama_tim, warna_aksi: 'RED' }
      );

      const idTeamSisi = { BLUE: idTeamBiru, RED: idTeamMerah };
      const pemainSisi = { BLUE: PEMAIN_TIM[g.blue], RED: PEMAIN_TIM[g.red] };
      const idPemainSisi = { BLUE: pemainByTim.get(rapikan(g.blue)), RED: pemainByTim.get(rapikan(g.red)) };
      const idxBan = { BLUE: 0, RED: 0 };
      const idxPick = { BLUE: 0, RED: 0 };

      for (const u of master.urutan) {
        const docAksi = {
          _id: padId('A', no.action++, 5),
          id_match: idMatch,
          id_team: idTeamSisi[u.sisi],
          turn_number: u.turn,
          tipe_aksi: u.tipe,
          status: 'Selesai',
          waktu_aksi: new Date(waktuDasar + waktuOffset++),
        };

        if (u.tipe === 'BAN') {
          const heroNama = g.bans[u.sisi][idxBan[u.sisi]++];
          if (!heroNama) docAksi.status = 'Timeout';
          else docAksi.id_hero = master.idHero(heroNama);
        } else {
          const pick = g.picks[u.sisi][idxPick[u.sisi]++];
          const nick = pemainSisi[u.sisi][pick.lane];
          const idPlayer = idPemainSisi[u.sisi].get(rapikan(nick));
          if (!idPlayer) throw new Error('Pemain "' + nick + '" tidak ditemukan di tim ' + u.sisi);
          const idHero = master.idHero(pick.hero);

          docAksi.id_hero = idHero;
          docAksi.id_player = idPlayer;
          docAksi.lane = pick.lane;

          const key = idHero + '|' + idPlayer;
          let st = statDelta.get(key);
          if (!st) {
            st = { id_hero: idHero, id_player: idPlayer, total_match_hero: 0, total_menang: 0 };
            statDelta.set(key, st);
          }
          st.total_match_hero += 1;
          if (u.sisi === g.pemenang) st.total_menang += 1;
        }
        actionBaruDocs.push(docAksi);
      }
    }
  }

  // 4. Tulis ke MongoDB secara batch sesuai urutan dependensi.
  const sisipan = {
    turnamenId: null, timIds: [], playerIds: [], matchIds: [],
    teamIds: [], actionIds: [], statIds: [], statInc: [],
  };
  try {
    if (turnamenBaru) {
      await db.collection('turnamen').insertOne(turnamenBaru);
      sisipan.turnamenId = turnamenBaru._id;
    }
    if (timBaruDocs.length) {
      await db.collection('tim_master').insertMany(timBaruDocs);
      sisipan.timIds = timBaruDocs.map((d) => d._id);
    }
    if (pemainBaruDocs.length) {
      await db.collection('player').insertMany(pemainBaruDocs);
      sisipan.playerIds = pemainBaruDocs.map((d) => d._id);
    }
    if (matchBaruDocs.length) {
      await db.collection('match').insertMany(matchBaruDocs);
      sisipan.matchIds = matchBaruDocs.map((d) => d._id);
    }
    if (teamBaruDocs.length) {
      await db.collection('team').insertMany(teamBaruDocs);
      sisipan.teamIds = teamBaruDocs.map((d) => d._id);
    }
    if (actionBaruDocs.length) {
      await db.collection('draft_action').insertMany(actionBaruDocs);
      sisipan.actionIds = actionBaruDocs.map((d) => d._id);
    }

    if (statDelta.size) {
      const involvedPlayerIds = [...new Set([...statDelta.values()].map((s) => s.id_player))];
      const statAda = existingPlayers.length
        ? await db.collection('player_hero_stat').find({ id_player: { $in: involvedPlayerIds } }).toArray()
        : [];
      const statAdaMap = new Map(statAda.map((s) => [s.id_hero + '|' + s.id_player, s]));
      const statBaruDocs = [];

      for (const [key, delta] of statDelta.entries()) {
        const lama = statAdaMap.get(key);
        if (lama) {
          await db.collection('player_hero_stat').updateOne(
            { _id: lama._id },
            { $inc: { total_match_hero: delta.total_match_hero, total_menang: delta.total_menang } }
          );
          sisipan.statInc.push([lama._id, delta]);
        } else {
          statBaruDocs.push({
            _id: padId('PHS', no.stat++, 4),
            id_hero: delta.id_hero,
            id_player: delta.id_player,
            total_match_hero: delta.total_match_hero,
            total_menang: delta.total_menang,
            mmr_hero: 1000,
          });
        }
      }
      if (statBaruDocs.length) {
        await db.collection('player_hero_stat').insertMany(statBaruDocs);
        sisipan.statIds = statBaruDocs.map((d) => d._id);
      }
    }
  } catch (e) {
    await bersihkanSisipan(db, sisipan);
    throw e;
  }

  return {
    dilewati: false,
    turnamen: turnamen._id,
    tim: timBaruDocs.length,
    pemain: pemainBaruDocs.length,
    match: matchBaruDocs.length,
  };
}

async function seedUntukPemilikDalamAntrean(db, pemilikId) {
  const master = await siapkanMaster(db);
  if (!master) return { dilewati: true, turnamen: null, tim: 0, pemain: 0, match: 0 };

  for (let coba = 0; coba < 3; coba += 1) {
    try {
      return await seedUntukPemilikSekali(db, pemilikId, master);
    } catch (e) {
      if (isDuplicateIdError(e) && coba < 2) continue; // bentrok _id karena operasi pengguna lain yang bersamaan
      throw e;
    }
  }
}

const seedUntukPemilik = (db, pemilikId) => denganAntrean(() => seedUntukPemilikDalamAntrean(db, pemilikId));

module.exports = {
  seedUntukPemilik,
  hapusDataPemilik,
};
