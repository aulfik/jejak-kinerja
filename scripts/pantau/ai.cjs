// Bagian bersama alat AI lokal (pantau:ulang, skill:uji, skill:usul): env, pemuat modul TS, peta fitur → skill.
const fs = require("node:fs");
const path = require("node:path");
const readline = require("node:readline/promises");
const { REPO } = require("./data.cjs");

function siapkanEnv() {
  const berkasEnv = path.join(REPO, ".env.local");
  if (fs.existsSync(berkasEnv)) {
    for (const baris of fs.readFileSync(berkasEnv, "utf8").split("\n")) {
      if (!baris.includes("=") || baris.trim().startsWith("#")) continue;
      const k = baris.slice(0, baris.indexOf("=")).trim();
      if (!(k in process.env)) process.env[k] = baris.slice(baris.indexOf("=") + 1).trim();
    }
  }
  process.env.AI_JEJAK = "1";
  process.chdir(REPO);
}

// fitur rekaman → [skill, nama konstanta system, nama skema, modul, fitur dasar]
const FITUR = {
  log: ["log-harian", "SYSTEM_LOG", "SkemaDrafLog", "log", "log"],
  realisasi: ["realisasi-periode", "SYSTEM_REALISASI_RHK", "SkemaItemRealisasi", "realisasi", "realisasi"],
  impor: ["impor-rencana-skp", "SYSTEM_IMPOR", "SkemaDrafRencana", "impor", "impor"],
  revisi_rencana: ["revisi-rencana", "SYSTEM_REVISI_RENCANA", "SkemaRevisiRencana", "revisi", "impor"],
  revisi_log: ["revisi-log", "SYSTEM_REVISI_LOG", "SkemaRevisiLog", "revisi", "log"],
  revisi_realisasi: ["revisi-realisasi", "SYSTEM_REVISI_REALISASI", "SkemaRevisiRealisasi", "revisi", "realisasi"],
  petakan_log: ["petakan-log", "SYSTEM_PETAKAN_LOG", "SkemaPetakanLog", "revisi", "log"],
  impor_log: ["impor-log", "SYSTEM_IMPOR_LOG", "SkemaImporLog", "revisi", "log"],
  rencana_aksi: ["rencana-aksi", "SYSTEM_RENCANA_AKSI", "SkemaDrafRencanaAksi", "rencana-aksi", "rencana_aksi"],
};
const fiturDariSkill = (skill) => Object.keys(FITUR).find((f) => FITUR[f][0] === skill);

async function muatModul() {
  const { createJiti } = require("jiti");
  const jiti = createJiti(__filename, {
    alias: { "server-only": path.join(__dirname, "kosong.cjs"), "@": path.join(REPO, "src") },
    moduleCache: true,
  });
  const klien = await jiti.import(path.join(REPO, "src/lib/ai/klien.ts"));
  const m = {};
  for (const nama of ["log", "realisasi", "impor", "revisi", "rencana-aksi"]) m[nama] = await jiti.import(path.join(REPO, `src/lib/ai/${nama}.ts`));
  const PROMPT = {};
  for (const [f, [, sys, skema, modul, dasar]] of Object.entries(FITUR)) PROMPT[f] = [m[modul][sys], m[modul][skema], dasar];
  return { klien, PROMPT };
}

// Masukan percobaan kedua memuat umpan balik pengulangan otomatis; buang supaya sama dengan aslinya.
const PENANDA_ULANG = "\n\nJawaban sebelumnya tidak lengkap:";
function masukanAsli(r) {
  const i = r.masukan.lastIndexOf(PENANDA_ULANG);
  return r.percobaan > 1 && i >= 0 ? r.masukan.slice(0, i) : r.masukan;
}

// Pengganti Supabase: alat lokal tidak mencatat pemakaian atau kuota.
const supabasePalsu = {
  from: () => ({ insert: async () => ({ error: null }) }),
  rpc: async () => ({ data: null, error: null }),
};

/** Jalankan ulang satu rekaman dengan prompt terkini. Mengembalikan hasil atau melempar galat. */
async function ulangi({ klien, PROMPT }, r) {
  const [system, skema, fiturDasar] = PROMPT[r.fitur] || [];
  if (!system) throw new Error(`fitur ${r.fitur} tidak dikenal`);
  return klien.panggilTerstruktur({
    fitur: fiturDasar,
    fiturCatat: r.fitur !== fiturDasar ? r.fitur : undefined,
    effort: r.effort ?? undefined,
    system,
    konten: [{ type: "text", text: masukanAsli(r) }],
    skema,
    supabase: supabasePalsu,
    userId: r.userId,
    periode: r.periode ?? undefined,
    maxTokens: fiturDasar === "impor" ? 32000 : undefined,
    ulangDari: r.id,
  });
}

/** Panggilan AI bantu (juri, pengusul) yang tidak direkam di pemantau. */
async function panggilBantu({ klien }, opsi) {
  const sebelum = process.env.AI_JEJAK;
  process.env.AI_JEJAK = "0";
  try {
    return await klien.panggilTerstruktur({ fitur: "log", supabase: supabasePalsu, userId: null, ...opsi });
  } finally {
    process.env.AI_JEJAK = sebelum;
  }
}

async function konfirmasi(args, pesan) {
  if (args.includes("--ya")) return true;
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const jawab = await rl.question(`${pesan} Ini memakai kredit AI. Lanjut? (y/T) `);
  rl.close();
  return /^y/i.test(jawab);
}

const potong = (s, n) => (s && s.length > n ? `${s.slice(0, n)}… [dipotong ${s.length - n} karakter]` : (s ?? ""));

module.exports = { siapkanEnv, FITUR, fiturDariSkill, muatModul, masukanAsli, ulangi, panggilBantu, konfirmasi, potong };
