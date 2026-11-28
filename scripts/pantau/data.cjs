// Data bersama untuk pemantau keluaran AI: rekaman panggilan, catatan penguji, dan perbandingan
// draf AI dengan yang akhirnya disimpan pengguna di database lokal.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const REPO = path.resolve(__dirname, "..", "..");
const DIR = process.env.AI_JEJAK_DIR || path.join(REPO, "jejak-ai");
const DIR_PANGGILAN = path.join(DIR, "panggilan");
const DIR_PROMPT = path.join(DIR, "prompt");
const BERKAS_CATATAN = path.join(DIR, "catatan.jsonl");
const KONTAINER_DB = process.env.KONTAINER_DB || "supabase_db_jejak-kinerja";

const LABEL_TAG = [
  "RHK salah",
  "Mengarang fakta",
  "Tanggal salah",
  "Angka salah",
  "Kurang lengkap",
  "Bukti salah",
  "Pertanyaan tidak perlu",
  "Seharusnya bertanya",
  "Bahasa/gaya",
  "Terlalu panjang",
  "Lambat",
];

function bacaJsonl(berkas) {
  if (!fs.existsSync(berkas)) return [];
  return fs
    .readFileSync(berkas, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((b) => {
      try {
        return JSON.parse(b);
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}

/** Semua rekaman, terbaru dulu. */
function bacaRekaman() {
  if (!fs.existsSync(DIR_PANGGILAN)) return [];
  const semua = fs
    .readdirSync(DIR_PANGGILAN)
    .filter((f) => f.endsWith(".jsonl"))
    .flatMap((f) => bacaJsonl(path.join(DIR_PANGGILAN, f)));
  return semua.sort((a, b) => (a.waktu < b.waktu ? 1 : -1));
}

/** Catatan penguji per id rekaman; baris terakhir menang. */
function bacaCatatan() {
  const peta = {};
  for (const c of bacaJsonl(BERKAS_CATATAN)) peta[c.id] = c;
  return peta;
}

function simpanCatatan(c) {
  fs.mkdirSync(DIR, { recursive: true });
  const baris = {
    id: String(c.id),
    nilai: ["bagus", "kurang", "salah"].includes(c.nilai) ? c.nilai : null,
    tag: Array.isArray(c.tag) ? c.tag.map(String).slice(0, 20) : [],
    komentar: String(c.komentar ?? "").slice(0, 5000),
    harapan: String(c.harapan ?? "").slice(0, 10000),
    waktu: new Date().toISOString(),
  };
  fs.appendFileSync(BERKAS_CATATAN, JSON.stringify(baris) + "\n");
  return baris;
}

function bacaPrompt(hash) {
  if (!/^[0-9a-f]{6,64}$/.test(hash)) return null;
  const f = path.join(DIR_PROMPT, `${hash}.txt`);
  return fs.existsSync(f) ? fs.readFileSync(f, "utf8") : null;
}

// ---------- Database lokal (lewat psql di kontainer Supabase) ----------

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function kueri(sql) {
  const keluaran = execFileSync(
    "docker",
    ["exec", "-i", KONTAINER_DB, "psql", "-U", "postgres", "-At", "-v", "ON_ERROR_STOP=1"],
    { input: sql, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"], timeout: 15000 },
  ).trim();
  return keluaran ? JSON.parse(keluaran) : null;
}

function daftarUuid(ids) {
  const bersih = [...new Set(ids)].filter((x) => typeof x === "string" && UUID.test(x));
  return bersih.length ? bersih.map((x) => `'${x}'`).join(",") : null;
}

/** Ambil data pembanding untuk sekumpulan pengguna. Null bila database tidak berjalan. */
function ambilDataDb(userIds) {
  const daftar = daftarUuid(userIds);
  if (!daftar) return { chat: [], logs: [], realisasi: [], rencana: [] };
  try {
    return kueri(`
      select json_build_object(
        'chat', (select coalesce(json_agg(json_build_object('id', id, 'userId', user_id, 'waktu', created_at, 'draf', draf)), '[]')
                 from chat_messages where role = 'assistant' and draf is not null and user_id in (${daftar})),
        'logs', (select coalesce(json_agg(json_build_object(
                   'id', l.id, 'tanggal', l.tanggal, 'rhkCode', r.code, 'namaAktivitas', l.nama_aktivitas,
                   'deskripsi', l.deskripsi, 'kuantitas', l.kuantitas, 'satuan', l.satuan,
                   'dokumenPendukung', l.dokumen_pendukung, 'isHoliday', l.is_holiday, 'sumberChatId', l.sumber_chat_id)), '[]')
                 from logs l left join rhk r on r.id = l.rhk_id
                 where l.user_id in (${daftar}) and l.sumber_chat_id is not null),
        'realisasi', (select coalesce(json_agg(json_build_object(
                   'userId', x.user_id, 'rhkCode', r.code, 'periode', x.periode, 'tahun', x.tahun,
                   'teks', x.teks, 'waktu', x.updated_at)), '[]')
                 from realisasi x join rhk r on r.id = x.rhk_id where x.user_id in (${daftar})),
        'rencana', (select coalesce(json_agg(json_build_object(
                   'id', p.id, 'userId', p.user_id, 'waktu', p.created_at,
                   'rhk', (select coalesce(json_agg(json_build_object(
                       'code', r.code, 'jenis', r.jenis, 'title', r.title, 'shortTitle', r.short_title,
                       'defaultSatuan', r.default_satuan, 'targetDeskripsi', r.target_deskripsi,
                       'indikator', r.indikator_terstruktur) order by r.urutan), '[]')
                     from rhk r where r.rencana_id = p.id and not r.sementara))), '[]')
                 from rencana_skp p where p.user_id in (${daftar}))
      );`);
  } catch (e) {
    return { galat: `Database lokal tidak terbaca (${String(e.message).split("\n")[0]}). Jalankan npm run db:start.` };
  }
}

// ---------- Perbandingan draf AI dengan hasil simpanan ----------

const normal = (x) =>
  x === null || x === undefined ? "" : Array.isArray(x) ? x.map((s) => String(s).trim()).join(" | ") : String(x).trim();

function bandingField(draf, simpan, field) {
  const a = normal(draf);
  const b = normal(simpan);
  return a === b ? null : { field, draf: a, simpan: b };
}

function bandingLog(rek, db) {
  const hasil = rek.hasil;
  if (!hasil || !Array.isArray(hasil.entri)) return null;
  const pesan = db.chat.find(
    (c) =>
      c.userId === rek.userId &&
      c.draf?.balasan === hasil.balasan &&
      (c.draf?.entri?.length ?? 0) === hasil.entri.length,
  );
  if (!pesan) return { status: "draf tidak ditampilkan", entri: [] };
  const tersimpan = pesan.draf.tersimpan ?? {};
  const entri = hasil.entri.map((e, i) => {
    const logId = tersimpan[i];
    const log = logId ? db.logs.find((l) => l.id === logId) : null;
    if (!log) return { indeks: i, status: "tidak disimpan", perubahan: [] };
    const perubahan = [
      bandingField(e.tanggal, log.tanggal, "tanggal"),
      bandingField(e.isHoliday ? "LIBUR" : e.rhkCode, log.isHoliday ? "LIBUR" : log.rhkCode, "rhk"),
      bandingField(e.namaAktivitas, log.namaAktivitas, "namaAktivitas"),
      bandingField(e.deskripsi, log.deskripsi, "deskripsi"),
      bandingField(e.kuantitas, log.kuantitas, "kuantitas"),
      bandingField(e.satuan, log.satuan, "satuan"),
      bandingField(e.dokumenPendukung, log.dokumenPendukung, "dokumenPendukung"),
    ].filter(Boolean);
    return { indeks: i, status: perubahan.length ? "diubah" : "sama", perubahan };
  });
  return { status: "ditampilkan", pesanId: pesan.id, entri };
}

// Sama dengan rapikanItem di src/lib/narasi.ts: bagian "belum jatuh tempo" dipindah dari narasi.
const rapikanNarasi = (n) =>
  n
    .split(";")
    .filter((b) => !/belum jatuh tempo/i.test(b))
    .join(";")
    .trim();

function bandingRealisasi(rek, db, semuaRekaman) {
  const h = rek.hasil;
  if (!h || typeof h.narasi !== "string") return null;
  const simpan = db.realisasi.find(
    (r) => r.userId === rek.userId && r.rhkCode === h.rhkCode && r.periode === rek.periode,
  );
  if (!simpan) return { status: "tidak disimpan" };
  // Hanya draf terakhir sebelum disimpan yang menjadi asal teks tersimpan.
  const lebihBaru = semuaRekaman.some(
    (x) =>
      x !== rek &&
      x.sumber === "aplikasi" &&
      x.fitur === "realisasi" &&
      x.userId === rek.userId &&
      x.periode === rek.periode &&
      x.hasil?.rhkCode === h.rhkCode &&
      x.waktu > rek.waktu &&
      x.waktu <= simpan.waktu,
  );
  if (lebihBaru) return { status: "diganti draf lebih baru" };
  if (simpan.waktu < rek.waktu) return { status: "tidak disimpan" };
  const draf = rapikanNarasi(h.narasi);
  return draf.trim() === simpan.teks.trim()
    ? { status: "sama" }
    : { status: "diubah", draf, simpan: simpan.teks, kemiripan: kemiripan(draf, simpan.teks) };
}

// jsonb di Postgres mengubah urutan kunci; urutkan dulu supaya perbandingan tidak salah.
const jsonStabil = (x) =>
  JSON.stringify(x, (_, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]]))
      : v,
  );

function bandingImpor(rek, db) {
  const h = rek.hasil;
  if (!h || !Array.isArray(h.rhk)) return null;
  const rencana = db.rencana
    .filter((p) => p.userId === rek.userId && p.waktu >= rek.waktu)
    .sort((a, b) => (a.waktu < b.waktu ? -1 : 1))[0];
  if (!rencana) return { status: "tidak disimpan", rhk: [] };
  const kode = new Set([...h.rhk.map((r) => r.code), ...rencana.rhk.map((r) => r.code)]);
  const rhk = [...kode].map((c) => {
    const a = h.rhk.find((r) => r.code === c);
    const b = rencana.rhk.find((r) => r.code === c);
    if (!a) return { code: c, status: "ditambah pengguna", perubahan: [] };
    if (!b) return { code: c, status: "dihapus pengguna", perubahan: [] };
    const perubahan = [
      bandingField(a.title, b.title, "title"),
      bandingField(a.shortTitle, b.shortTitle, "shortTitle"),
      bandingField(a.defaultSatuan, b.defaultSatuan, "defaultSatuan"),
      bandingField(a.targetDeskripsi, b.targetDeskripsi, "targetDeskripsi"),
      bandingField(jsonStabil(a.indikator), jsonStabil(b.indikator), "indikator"),
    ].filter(Boolean);
    return { code: c, status: perubahan.length ? "diubah" : "sama", perubahan };
  });
  return { status: "disimpan", rhk };
}

/** Kemiripan kata (0–100) dengan LCS; cukup untuk teks sepanjang narasi. */
function kemiripan(a, b) {
  const x = a.split(/\s+/).filter(Boolean);
  const y = b.split(/\s+/).filter(Boolean);
  if (!x.length && !y.length) return 100;
  const dp = Array(y.length + 1).fill(0);
  for (let i = 1; i <= x.length; i++) {
    let kiri = 0;
    for (let j = 1; j <= y.length; j++) {
      const atas = dp[j];
      dp[j] = x[i - 1] === y[j - 1] ? kiri + 1 : Math.max(dp[j], dp[j - 1]);
      kiri = atas;
    }
  }
  return Math.round((200 * dp[y.length]) / (x.length + y.length));
}

/** Tempelkan perbandingan ke setiap rekaman. */
function lengkapiPerbandingan(rekaman) {
  const db = ambilDataDb(rekaman.map((r) => r.userId));
  if (db.galat) return { galatDb: db.galat, banding: {} };
  const banding = {};
  for (const r of rekaman) {
    if (r.sumber !== "aplikasi" || !r.hasil) continue;
    const b =
      r.fitur === "log"
        ? bandingLog(r, db)
        : r.fitur === "realisasi"
          ? bandingRealisasi(r, db, rekaman)
          : r.fitur === "impor"
            ? bandingImpor(r, db)
            : null;
    if (b) banding[r.id] = b;
  }
  return { galatDb: null, banding };
}

/** Status singkat untuk daftar: apakah pengguna mengubah draf. */
function ringkasBanding(b) {
  if (!b) return null;
  if (b.entri) {
    const diubah = b.entri.filter((e) => e.status === "diubah").length;
    const tidak = b.entri.filter((e) => e.status === "tidak disimpan").length;
    if (b.status !== "ditampilkan") return b.status;
    if (!b.entri.length) return null;
    return diubah || tidak ? `${diubah} diubah, ${tidak} tidak disimpan` : "disimpan apa adanya";
  }
  if (b.rhk) {
    if (b.status !== "disimpan") return b.status;
    const diubah = b.rhk.filter((r) => r.status !== "sama").length;
    return diubah ? `${diubah} RHK diubah` : "disimpan apa adanya";
  }
  return b.status === "diubah" ? `diubah (kemiripan ${b.kemiripan}%)` : b.status;
}

/** Jenis masalah teknis sebuah rekaman, untuk penanda dan laporan. */
function masalahTeknis(r) {
  const m = [];
  if (r.galatSkema) m.push("keluar skema");
  else if (r.finishReason === "length") m.push("terpotong");
  else if (r.galat) m.push("galat");
  if (r.masalahPeriksa) m.push("tidak lengkap");
  if (r.percobaan > 1) m.push("diulang otomatis");
  return m;
}

module.exports = {
  REPO,
  DIR,
  LABEL_TAG,
  bacaRekaman,
  bacaCatatan,
  simpanCatatan,
  bacaPrompt,
  lengkapiPerbandingan,
  ringkasBanding,
  masalahTeknis,
  kemiripan,
};
