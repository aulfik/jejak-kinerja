import "server-only";
import crypto from "node:crypto";
import { skillDariSystem, systemBlok } from "./skill";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import OpenAI from "openai";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { kontenKeOpenAiParts, PdfTidakTerbaca, uraiJson, type BagianKontenOpenAi, type BlokKonten } from "./konversi";
import { buatKeluaranPalsu, modePalsuDiizinkan } from "./palsu";
import { rekamanBaru, simpanRekaman, type RekamanAI } from "./jejak";
import { BATAS_SPASI_MACET, spasiUjung } from "./macet";
import { serviceSupabase } from "@/lib/supabase/service";
import { redaksiSensitif } from "@/lib/privasi";
import { redaksiDenganGlinerOpsional } from "@/lib/privasi-gliner";
import { kirimAlertAdmin } from "@/lib/alert-admin";
import { MODEL_BAWAAN_OPENAI, type KunciAiAktif } from "@/lib/kunci-ai";
import { ambilKunciAiAktif } from "@/lib/kunci-ai-server";
import { lepasKreditTahan } from "@/lib/kredit-server";
import { BASE_URL_BAWAAN, MODEL_BAWAAN_PENYEDIA } from "@/lib/ai-penyedia";
import { buatFetchAmanTersemat } from "@/lib/ssrf-fetch";
import {
  ambilDariCacheKlien,
  ambilResolusiPenyediaAdmin,
  catatStatusRuntimePenyedia,
  verifikasiUrlDanDnsAman,
  type PenyediaTerpecahkan,
} from "@/lib/ai-penyedia-server";

export type Fitur = "log" | "impor" | "realisasi" | "rencana_aksi";
/** Pesan perbaikan lewat chat dan pemetaan log; dicatat dengan nama fitur sendiri di ai_usage. */
export type FiturRevisi = "revisi_rencana" | "revisi_log" | "revisi_realisasi" | "petakan_log" | "impor_log";
export type SaluranAi = "web" | "telegram" | "mcp" | "ekstensi" | "skrip";

/**
 * Penyedia AI dipilih dari konfigurasi admin (admin_penyedia_ai + ai_konfig_global)
 * dengan fallback ke env AI_PROVIDER:
 * - "anthropic": Claude lewat ANTHROPIC_API_KEY.
 * - "river": model terbuka di River AI (API kompatibel OpenAI) lewat RIVER_API_KEY.
 * - "openai_kompatibel": penyedia kompatibel OpenAI dengan Base URL kustom.
 * - "palsu": keluaran tetap tanpa jaringan, dilarang di lingkungan produksi.
 */
export type Penyedia = "anthropic" | "river" | "openai_kompatibel" | "palsu";

function pesanTolakPalsu(): string {
  return process.env.VERCEL
    ? "Penyedia AI palsu dilarang di lingkungan produksi Vercel."
    : "Penyedia AI palsu dilarang di lingkungan produksi.";
}

export function penyedia(): Penyedia {
  if (process.env.AI_PROVIDER === "palsu") {
    if (!modePalsuDiizinkan()) {
      throw new GalatAI(pesanTolakPalsu());
    }
    return "palsu";
  }
  if (process.env.AI_PROVIDER === "river") return "river";
  if (process.env.AI_PROVIDER === "openai_kompatibel") return "openai_kompatibel";
  return "anthropic";
}

// Model per fitur (keputusan P10): model murah untuk draf log, model kelas atas untuk impor dan realisasi.
const MODEL_ANTHROPIC: Record<Fitur, string> = {
  log: "claude-haiku-5-5",
  impor: "claude-sonnet-5-5",
  realisasi: "claude-sonnet-5-5",
  rencana_aksi: "claude-sonnet-5-5",
};

export class GalatAI extends Error {}

export class GalatDibatalkan extends Error {
  constructor(pesan = "Permintaan dibatalkan oleh pengguna.") {
    super(pesan);
  }
}

function adalahGalatAbort(e: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted) return true;
  if (e instanceof Error && (e.name === "AbortError" || e.name === "APIUserAbortError")) return true;
  return false;
}

class GalatValidasiHasil extends GalatAI {
  statusPanggilan: StatusPanggilan;
  constructor(pesan: string, statusPanggilan: StatusPanggilan) {
    super(pesan);
    this.statusPanggilan = statusPanggilan;
  }
}

class GalatFailover extends Error {
  galatAsli: GalatAI;
  constructor(pesanTeknis: string, galatAsli: GalatAI) {
    super(pesanTeknis);
    this.galatAsli = galatAsli;
  }
}

function hashKunciCache(kunci: string): string {
  return crypto.createHash("sha256").update(kunci).digest("hex").slice(0, 16);
}

function klienAnthropicDari(baseUrl: string | null, apiKey: string): Anthropic {
  const urlNormal = baseUrl && baseUrl !== BASE_URL_BAWAAN.anthropic ? baseUrl : undefined;
  const cacheKey = `anthropic|${urlNormal ?? BASE_URL_BAWAAN.anthropic}|${hashKunciCache(apiKey)}`;
  return ambilDariCacheKlien(
    cacheKey,
    () =>
      new Anthropic({
        apiKey,
        ...(urlNormal
          ? {
              baseURL: urlNormal,
              fetch: buatFetchAmanTersemat({
                timeoutMs: 10 * 60 * 1000,
                maksByteRespons: 16 * 1024 * 1024,
                izinQuery: false,
              }),
            }
          : {}),
      }),
  );
}

function klienOpenAiDari(baseUrl: string, apiKey: string): OpenAI {
  const cacheKey = `openai|${baseUrl}|${hashKunciCache(apiKey)}`;
  const urlKustom =
    baseUrl !== BASE_URL_BAWAAN.river && baseUrl !== BASE_URL_BAWAAN.openai_kompatibel;
  return ambilDariCacheKlien(
    cacheKey,
    () =>
      new OpenAI({
        apiKey,
        baseURL: baseUrl,
        timeout: 10 * 60 * 1000,
        ...(urlKustom
          ? {
              fetch: buatFetchAmanTersemat({
                timeoutMs: 10 * 60 * 1000,
                maksByteRespons: 16 * 1024 * 1024,
                izinQuery: false,
              }),
            }
          : {}),
      }),
  );
}

export const MAKS_KARAKTER_KELUARAN_AI = 250_000;
export const MAKS_CHUNK_STREAM_AI = 50_000;

type Opsi<S extends z.ZodType> = {
  fitur: Fitur;
  system: string;
  konten: BlokKonten[];
  skema: S;
  supabase: SupabaseClient;
  userId: string;
  maxTokens?: number;
  permintaanId?: string;
  /** Periode realisasi; dicatat di ai_usage untuk mengikat putaran kuota ke satu periode. */
  periode?: string;
  /** Pemeriksaan kelengkapan; mengembalikan pesan masalah bila hasil perlu disusun ulang sekali. */
  periksa?: (hasil: z.infer<S>) => string | null;
  /** true: bila ulangan tetap bermasalah, kembalikan hasilnya alih-alih galat (alur chat tidak berhenti). */
  periksaLunak?: boolean;
  /** Nama fitur di ai_usage dan jejak bila berbeda dari `fitur` (dipakai untuk revisi lewat chat). */
  fiturCatat?: FiturRevisi;
  /** Saluran asal panggilan AI untuk observabilitas dashboard token. */
  saluran?: SaluranAi;
  /** Sinyal pembatalan dari klien/permintaan HTTP agar stream AI upstream ikut berhenti. */
  signal?: AbortSignal;
  /** Ganti tingkat penalaran River untuk panggilan ini (mis. "low" untuk melengkapi draf). */
  effort?: "low" | "high";
  /** Keputusan BYOK terikat dari langkah pemeriksaan kredit (null berarti wajib tagih platform). */
  kunciAktifTerikat?: KunciAiAktif | null;
  /** Hanya untuk `npm run pantau:ulang`: id rekaman asal yang diuji ulang. */
  ulangDari?: string;
};

type Rekaman = RekamanAI & { system: string };

type StatusPanggilan = "sukses" | "gagal_skema" | "macet" | "gagal_api";

type Pemakaian = {
  model: string;
  input: number;
  output: number;
  cache: number;
  penyedia?: string | null;
  konfigPenyediaId?: string | null;
  providerRequestId?: string | null;
  statusPanggilan?: StatusPanggilan;
  durasiMs?: number | null;
};

function redaksiKonten(konten: BlokKonten[]): BlokKonten[] {
  return konten.map((b) => (b.type === "text" ? { ...b, text: redaksiSensitif(b.text) } : b));
}

async function redaksiKontenAman(konten: BlokKonten[]): Promise<BlokKonten[]> {
  const dasar = redaksiKonten(konten);
  if (!process.env.PII_GLINER_URL?.trim()) return dasar;
  return Promise.all(
    dasar.map(async (b) => {
      if (b.type !== "text") return b;
      const lanjut = await redaksiDenganGlinerOpsional(b.text);
      return { ...b, text: lanjut.teks };
    }),
  );
}

async function catatPemakaianAi<S extends z.ZodType>(
  opsi: Opsi<S> & { permintaanId?: string },
  pemakaian: Pemakaian,
  tagih: boolean,
): Promise<void> {
  const baris = {
    user_id: opsi.userId,
    fitur: opsi.fiturCatat ?? opsi.fitur,
    saluran: opsi.saluran ?? "web",
    model: pemakaian.model,
    input_tokens: pemakaian.input,
    output_tokens: pemakaian.output,
    cache_read_tokens: pemakaian.cache,
    permintaan_id: opsi.permintaanId ?? null,
    periode: opsi.periode ?? null,
    tagih,
    penyedia: pemakaian.penyedia ?? null,
    konfig_penyedia_id: pemakaian.konfigPenyediaId ?? null,
    provider_request_id: pemakaian.providerRequestId ?? null,
    status_panggilan: pemakaian.statusPanggilan ?? "sukses",
    durasi_ms: pemakaian.durasiMs != null ? Math.max(0, Math.round(pemakaian.durasiMs)) : null,
  };
  const targetClient = serviceSupabase() ?? opsi.supabase;
  let { error } = await targetClient.from("ai_usage").insert(baris);
  if (!error) return;
  if (!tagih) {
    console.error("Gagal mencatat pemakaian AI:", error.message);
    return;
  }
  if (!serviceSupabase() && opsi.supabase.auth?.refreshSession) {
    await opsi.supabase.auth.refreshSession().catch(() => null);
    ({ error } = await opsi.supabase.from("ai_usage").insert(baris));
    if (!error) return;
  }
  console.error("Gagal mencatat pemakaian AI:", error.message);
  throw new GalatAI("Pemakaian kredit gagal dicatat. Silakan muat ulang dan coba lagi.");
}

function ekstrakRequestIdGalat(e: unknown): string | null {
  if (!e || typeof e !== "object") return null;
  const obj = e as {
    requestID?: string | null;
    request_id?: string | null;
    headers?: Headers | { get?: (k: string) => string | null } | Record<string, string>;
  };
  if (obj.headers) {
    if (typeof (obj.headers as Headers).get === "function") {
      const h = obj.headers as Headers;
      const dariHeader = h.get("x-river-request-id") ?? h.get("request-id") ?? h.get("x-request-id");
      if (dariHeader) return dariHeader;
    } else if (typeof obj.headers === "object") {
      const rec = obj.headers as Record<string, string>;
      const dariRec = rec["x-river-request-id"] ?? rec["request-id"] ?? rec["x-request-id"];
      if (dariRec) return dariRec;
    }
  }
  return obj.requestID ?? obj.request_id ?? null;
}

function kandidatEnvFallback(preferensi?: "river" | "anthropic" | "openai_kompatibel" | null): PenyediaTerpecahkan {
  const p = preferensi ?? (process.env.AI_PROVIDER === "river" ? "river" : "anthropic");
  if (p === "river" || p === "openai_kompatibel") {
    const apiKey = process.env.RIVER_API_KEY?.trim();
    if (!apiKey) {
      console.error("Kunci API River belum diatur di server (RIVER_API_KEY).");
      throw new GalatAI("Layanan AI belum dapat digunakan. Silakan hubungi admin.");
    }
    return {
      id: null,
      sumber: "env",
      peran: "utama",
      label: "Env River AI",
      penyedia: "river",
      baseUrl: process.env.RIVER_BASE_URL ?? BASE_URL_BAWAAN.river,
      apiKey,
      modelLog: process.env.RIVER_MODEL_LOG ?? null,
      modelBerat: process.env.RIVER_MODEL_BERAT ?? null,
      reasoningEffort: (process.env.RIVER_REASONING_EFFORT as "low" | "high" | undefined) ?? null,
    };
  }
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) {
    console.error("Kunci API Anthropic belum diatur di server (ANTHROPIC_API_KEY).");
    throw new GalatAI("Layanan AI belum dapat digunakan. Silakan hubungi admin.");
  }
  return {
    id: null,
    sumber: "env",
    peran: "utama",
    label: "Env Anthropic",
    penyedia: "anthropic",
    baseUrl: BASE_URL_BAWAAN.anthropic,
    apiKey,
    modelLog: null,
    modelBerat: null,
    reasoningEffort: null,
  };
}

async function susunKandidatSistem(supabase: SupabaseClient): Promise<
  | { mode: "palsu" }
  | { mode: "kandidat"; daftar: PenyediaTerpecahkan[] }
> {
  if (process.env.AI_PROVIDER === "palsu") {
    if (!modePalsuDiizinkan()) {
      throw new GalatAI(pesanTolakPalsu());
    }
    return { mode: "palsu" };
  }

  const { global, daftar } = await ambilResolusiPenyediaAdmin(supabase);

  if (global.penyediaAktif === "palsu") {
    if (!modePalsuDiizinkan()) {
      throw new GalatAI(pesanTolakPalsu());
    }
    return { mode: "palsu" };
  }

  if (daftar.length > 0) {
    let terurut = daftar;
    if (global.penyediaAktif && daftar.some((d) => d.penyedia === global.penyediaAktif)) {
      const cocok = daftar.filter((d) => d.penyedia === global.penyediaAktif);
      const sisa = daftar.filter((d) => d.penyedia !== global.penyediaAktif);
      terurut = [...cocok, ...sisa];
    }
    // Maksimal 1 utama + 2 cadangan agar masih dalam batas durasi permintaan.
    const batas = global.failoverAktif ? terurut.slice(0, 3) : terurut.slice(0, 1);
    return { mode: "kandidat", daftar: batas };
  }

  return { mode: "kandidat", daftar: [kandidatEnvFallback(global.penyediaAktif)] };
}

/**
 * Panggil model dan kembalikan keluaran yang sudah divalidasi skema zod.
 * System prompt dibuat stabil supaya ter-cache; data pengguna diletakkan di pesan.
 * Pemakaian token dicatat ke tabel ai_usage milik pengguna (fail-closed saat ditagih).
 */
export async function panggilTerstruktur<S extends z.ZodType>(opsi: Opsi<S>): Promise<z.infer<S>> {
  if (opsi.signal?.aborted) {
    if (opsi.permintaanId && !opsi.kunciAktifTerikat) {
      await lepasKreditTahan(opsi.supabase, opsi.permintaanId, opsi.userId);
    }
    throw new GalatDibatalkan();
  }
  const permintaanId = opsi.permintaanId ?? crypto.randomUUID();
  const kunciAktif =
    opsi.kunciAktifTerikat !== undefined
      ? opsi.kunciAktifTerikat
      : await ambilKunciAiAktif(opsi.supabase, opsi.userId);
  const harusTagih = !kunciAktif;
  const opsiDenganId = { ...opsi, permintaanId };
  const pertama = await sekali(opsiDenganId, 1, null, kunciAktif).catch(async (e) => {
    if (harusTagih) await lepasKreditTahan(opsi.supabase, permintaanId, opsi.userId);
    throw e;
  });
  if (opsi.signal?.aborted) {
    if (harusTagih) await lepasKreditTahan(opsi.supabase, permintaanId, opsi.userId);
    throw new GalatDibatalkan();
  }
  const keluaran = pertama.keluaran;
  const masalah = opsi.periksa?.(keluaran) ?? null;
  pertama.rekaman.masalahPeriksa = masalah;
  simpanRekaman(pertama.rekaman);
  if (!masalah) {
    await catatPemakaianAi(opsiDenganId, pertama.pemakaian, harusTagih).catch(async (e) => {
      if (harusTagih) await lepasKreditTahan(opsi.supabase, permintaanId, opsi.userId);
      throw e;
    });
    return keluaran;
  }

  // Percobaan pertama dibuang, jadi tidak memotong kredit pengguna.
  await catatPemakaianAi(opsiDenganId, { ...pertama.pemakaian, statusPanggilan: "gagal_skema" }, false);
  if (opsi.signal?.aborted) {
    if (harusTagih) await lepasKreditTahan(opsi.supabase, permintaanId, opsi.userId);
    throw new GalatDibatalkan();
  }

  // Model kadang menjawab sah secara format tetapi tidak lengkap; ulangi sekali dengan umpan balik.
  console.warn(`AI ${opsi.fitur} tidak lengkap, diulang:`, masalah);
  const kedua = await sekali(
    {
      ...opsiDenganId,
      konten: [
        ...opsi.konten,
        {
          type: "text",
          text: `Jawaban sebelumnya tidak lengkap: ${masalah} Susun ulang jawaban secara lengkap dari masukan.`,
        },
      ],
    },
    2,
    masalah,
    kunciAktif,
  ).catch(async (e) => {
    if (harusTagih) await lepasKreditTahan(opsi.supabase, permintaanId, opsi.userId);
    throw e;
  });
  const ulang = kedua.keluaran;
  const masalahUlang = opsi.periksa?.(ulang) ?? null;
  kedua.rekaman.masalahPeriksa = masalahUlang;
  simpanRekaman(kedua.rekaman);
  if (masalahUlang && !opsi.periksaLunak) {
    await catatPemakaianAi(opsiDenganId, { ...kedua.pemakaian, statusPanggilan: "gagal_skema" }, false);
    if (harusTagih) await lepasKreditTahan(opsi.supabase, permintaanId, opsi.userId);
    throw new GalatAI(`Hasil AI belum lengkap (${masalahUlang}). Coba lagi, atau gunakan pilihan tempel teks.`);
  }
  await catatPemakaianAi(opsiDenganId, kedua.pemakaian, harusTagih).catch(async (e) => {
    if (harusTagih) await lepasKreditTahan(opsi.supabase, permintaanId, opsi.userId);
    throw e;
  });
  return ulang;
}

/**
 * Satu panggilan model. Rekaman jejak dikembalikan supaya pemanggil bisa menambah hasil pemeriksaan
 * kelengkapan sebelum menulisnya; bila panggilan gagal, rekaman ditulis di sini beserta galatnya.
 */
async function sekali<S extends z.ZodType>(
  opsi: Opsi<S> & { permintaanId: string },
  percobaan: number,
  alasanUlang: string | null,
  kunciAktif: KunciAiAktif | null,
): Promise<{ keluaran: z.infer<S>; pemakaian: Pemakaian; rekaman: Rekaman }> {
  const pAwal = kunciAktif ? kunciAktif.penyedia : penyedia();
  const rekaman = rekamanBaru({
    permintaanId: opsi.permintaanId,
    userId: opsi.userId,
    fitur: opsi.fiturCatat ?? opsi.fitur,
    periode: opsi.periode ?? null,
    penyedia: pAwal,
    system: opsi.system,
    percobaan,
    alasanUlang,
    ulangDari: opsi.ulangDari ?? null,
    skill: (() => {
      const s = skillDariSystem(opsi.system);
      return s ? `${s.nama}@${s.versi}` : null;
    })(),
  });
  const mulai = Date.now();
  try {
    const { keluaran, pemakaian } = await sekaliDenganFailover(opsi, rekaman, kunciAktif);
    rekaman.hasil = keluaran;
    rekaman.durasiMs = Date.now() - mulai;
    return { keluaran, pemakaian, rekaman };
  } catch (e) {
    rekaman.galat = e instanceof Error ? e.message : String(e);
    rekaman.durasiMs = Date.now() - mulai;
    simpanRekaman(rekaman);
    throw e;
  }
}

async function sekaliDenganFailover<S extends z.ZodType>(
  opsi: Opsi<S> & { permintaanId: string },
  rekaman: Rekaman,
  kunciAktif: KunciAiAktif | null,
): Promise<{ keluaran: z.infer<S>; pemakaian: Pemakaian }> {
  const opsiAman = { ...opsi, konten: await redaksiKontenAman(opsi.konten) };

  // BYOK pribadi pengguna (atau env palsu) tidak melewati jalur failover admin.
  if (kunciAktif) {
    if (process.env.AI_PROVIDER === "palsu") {
      if (!modePalsuDiizinkan()) throw new GalatAI(pesanTolakPalsu());
      const { hasil, pemakaian } = await lewatPalsu(opsiAman, rekaman, kunciAktif);
      return validasiHasil(opsi, hasil, pemakaian, rekaman);
    }
    try {
      const { hasil, pemakaian } =
        kunciAktif.penyedia === "openai" || kunciAktif.penyedia === "openai_kompatibel"
          ? await lewatOpenAiByok(opsiAman, rekaman, kunciAktif)
          : await lewatAnthropic(opsiAman, rekaman, kunciAktif, null);
      return validasiHasil(opsi, hasil, pemakaian, rekaman);
    } catch (e) {
      if (e instanceof GalatFailover) throw e.galatAsli;
      throw e;
    }
  }

  const resolusi = await susunKandidatSistem(opsi.supabase);
  if (resolusi.mode === "palsu") {
    rekaman.penyedia = "palsu";
    const { hasil, pemakaian } = await lewatPalsu(opsiAman, rekaman, null);
    return validasiHasil(opsi, hasil, pemakaian, rekaman);
  }

  const { daftar } = resolusi;
  for (let i = 0; i < daftar.length; i++) {
    const k = daftar[i];
    const masihAdaCadangan = i < daftar.length - 1;
    rekaman.penyedia = k.penyedia;

    try {
      const { hasil, pemakaian } =
        k.penyedia === "anthropic"
          ? await lewatAnthropic(opsiAman, rekaman, null, k)
          : await lewatOpenAiKompatibel(opsiAman, rekaman, k);
      const tervalidasi = await validasiHasil(opsi, hasil, pemakaian, rekaman);
      void catatStatusRuntimePenyedia(k.id, "sukses", null);
      return tervalidasi;
    } catch (e) {
      if (e instanceof GalatFailover) {
        void catatStatusRuntimePenyedia(k.id, "gagal", e.message);
        if (masihAdaCadangan) {
          console.warn(`AI ${opsi.fitur} gagal di ${k.label} (${e.message}), failover ke cadangan berikutnya.`);
          void kirimAlertAdmin({
            kunci: `failover:${k.id ?? k.label}`,
            judul: `Failover Penyedia AI (${k.label})`,
            detail: `Fitur ${opsi.fitur} mengalihkan panggilan dari ${k.label} (${k.penyedia}) karena: ${e.message}`,
          });
          continue;
        }
        void kirimAlertAdmin({
          kunci: `ai_gagal_total:${k.penyedia}`,
          judul: `Semua Penyedia AI Gagal (${k.label})`,
          detail: `Fitur ${opsi.fitur} gagal tanpa cadangan tersisa: ${e.message}`,
        });
        throw e.galatAsli;
      }
      throw e;
    }
  }

  throw new GalatAI("Layanan AI belum dapat digunakan. Silakan hubungi admin.");
}

async function validasiHasil<S extends z.ZodType>(
  opsi: Opsi<S> & { permintaanId: string },
  hasil: () => z.infer<S>,
  pemakaian: Pemakaian,
  rekaman: Rekaman,
): Promise<{ keluaran: z.infer<S>; pemakaian: Pemakaian }> {
  rekaman.model = pemakaian.model;
  rekaman.token = { input: pemakaian.input, output: pemakaian.output, cache: pemakaian.cache };

  let keluaran: z.infer<S>;
  try {
    keluaran = hasil();
  } catch (e) {
    const statusGagal: StatusPanggilan = e instanceof GalatValidasiHasil ? e.statusPanggilan : "gagal_skema";
    await catatPemakaianAi(opsi, { ...pemakaian, statusPanggilan: statusGagal }, false);
    throw e;
  }

  return { keluaran, pemakaian: { ...pemakaian, statusPanggilan: "sukses" } };
}

/** Teks masukan untuk jejak; isi biner PDF/gambar tidak direkam. */
function ringkasKonten(konten: BlokKonten[]): string {
  return konten
    .map((b) => {
      if (b.type === "text") return b.text;
      const kb = Math.round((b.source.data.length * 3) / 4 / 1024);
      return b.type === "image" ? `[Gambar ${b.source.media_type} ${kb} KB]` : `[PDF ${kb} KB]`;
    })
    .join("\n\n");
}

function redaksiParts(parts: string | BagianKontenOpenAi[]): string | BagianKontenOpenAi[] {
  if (typeof parts === "string") return redaksiSensitif(parts);
  return parts.map((p) => (p.type === "text" ? { ...p, text: redaksiSensitif(p.text) } : p));
}

async function lewatPalsu<S extends z.ZodType>(
  opsi: Opsi<S>,
  rekaman: Rekaman,
  kunciAktif: KunciAiAktif | null = null,
) {
  if (!modePalsuDiizinkan()) {
    throw new GalatAI(pesanTolakPalsu());
  }
  const mulai = Date.now();
  rekaman.masukan = ringkasKonten(opsi.konten);
  const data = await buatKeluaranPalsu(opsi.fiturCatat ?? opsi.fitur, opsi.konten);
  rekaman.keluaranMentah = JSON.stringify(data);
  // Perkiraan token (±4 karakter per token) supaya pemotongan kredit ikut teruji tanpa AI sungguhan.
  const pemakaian: Pemakaian = {
    model: kunciAktif ? `palsu-byok-${kunciAktif.penyedia}` : "palsu",
    input: Math.ceil((opsi.system.length + (rekaman.masukan ?? "").length) / 4),
    output: Math.ceil((rekaman.keluaranMentah ?? "").length / 4),
    cache: 0,
    penyedia: "palsu",
    konfigPenyediaId: null,
    providerRequestId: null,
    statusPanggilan: "sukses",
    durasiMs: Date.now() - mulai,
  };
  const hasil = (): z.infer<S> => {
    const terurai = opsi.skema.safeParse(data);
    if (!terurai.success) {
      console.error(`AI ${opsi.fitur} (palsu) keluar dari skema:`, terurai.error.issues);
      rekaman.galatSkema = terurai.error.issues;
      throw new GalatValidasiHasil("Jawaban AI palsu tidak sesuai format.", "gagal_skema");
    }
    return terurai.data;
  };
  return { hasil, pemakaian };
}

async function lewatAnthropic<S extends z.ZodType>(
  opsi: Opsi<S> & { permintaanId?: string },
  rekaman: Rekaman,
  kunciAktif: KunciAiAktif | null = null,
  penyediaAdmin: PenyediaTerpecahkan | null = null,
) {
  const mulai = Date.now();
  const modelAdmin = penyediaAdmin ? (opsi.fitur === "log" ? penyediaAdmin.modelLog : penyediaAdmin.modelBerat) : null;
  const model =
    (kunciAktif?.penyedia === "anthropic" && kunciAktif.model) ||
    modelAdmin ||
    MODEL_ANTHROPIC[opsi.fitur];
  const klien =
    kunciAktif?.penyedia === "anthropic"
      ? new Anthropic({ apiKey: kunciAktif.apiKey })
      : klienAnthropicDari(penyediaAdmin?.baseUrl ?? null, penyediaAdmin!.apiKey);

  rekaman.model = model;
  rekaman.masukan = ringkasKonten(opsi.konten);
  rekaman.maxTokens = opsi.maxTokens ?? 16000;
  // Fallback otomatis saat model menolak hanya tersedia untuk Sonnet di Claude API.
  const pakaiFallback = model === "claude-sonnet-5-5";

  let respons;
  let requestId: string | null = null;
  let messageStream: ReturnType<typeof klien.beta.messages.stream> | null = null;
  try {
    // Streaming wajib untuk max_tokens besar (impor dan realisasi); finalMessage() tetap mengurai skema.
    messageStream = klien.beta.messages.stream(
      {
        model,
        max_tokens: opsi.maxTokens ?? 16000,
        ...(pakaiFallback
          ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
          : {}),
        system: systemBlok(opsi.system).map((text) => ({
          type: "text" as const,
          text,
          cache_control: { type: "ephemeral" as const },
        })),
        messages: [{ role: "user", content: opsi.konten }],
        output_config: { format: betaZodOutputFormat(opsi.skema) },
      },
      opsi.signal ? { signal: opsi.signal } : undefined,
    );
    respons = await messageStream.finalMessage();
    requestId = messageStream.request_id ?? respons.id ?? null;
  } catch (e) {
    if (adalahGalatAbort(e, opsi.signal)) {
      const cur = (
        messageStream as {
          currentMessage?: {
            usage?: { input_tokens?: number; output_tokens?: number; cache_read_input_tokens?: number | null };
          };
        } | null
      )?.currentMessage;
      const inTok = cur?.usage?.input_tokens ?? 0;
      const outTok = cur?.usage?.output_tokens ?? 0;
      const cacheTok = cur?.usage?.cache_read_input_tokens ?? 0;
      if (inTok + outTok > 0) {
        await catatPemakaianAi(
          opsi,
          {
            model,
            input: inTok,
            output: outTok,
            cache: cacheTok,
            penyedia: "anthropic",
            konfigPenyediaId: penyediaAdmin?.id ?? null,
            providerRequestId: requestId,
            statusPanggilan: "gagal_api",
            durasiMs: Date.now() - mulai,
          },
          !kunciAktif,
        ).catch((errCatat) => console.error("Gagal mencatat pemakaian AI (abort anthropic):", errCatat));
      }
      throw new GalatDibatalkan();
    }
    const durasiMs = Date.now() - mulai;
    const reqErrId = ekstrakRequestIdGalat(e);
    await catatPemakaianAi(
      opsi,
      {
        model,
        input: 0,
        output: 0,
        cache: 0,
        penyedia: "anthropic",
        konfigPenyediaId: penyediaAdmin?.id ?? null,
        providerRequestId: reqErrId,
        statusPanggilan: "gagal_api",
        durasiMs,
      },
      false,
    );

    if (e instanceof Anthropic.RateLimitError) {
      throw new GalatFailover("Rate limit 429", new GalatAI("Layanan AI sedang sibuk. Coba lagi sebentar lagi."));
    }
    if (e instanceof Anthropic.APIConnectionError || e instanceof Anthropic.APIConnectionTimeoutError) {
      throw new GalatFailover(
        e.message || "Koneksi Anthropic gagal",
        new GalatAI("Layanan AI sedang tidak dapat dijangkau. Coba lagi sebentar lagi."),
      );
    }
    if (e instanceof Anthropic.APIError) {
      if (kunciAktif && (e.status === 401 || e.status === 403)) {
        throw new GalatAI("Kunci API pribadi Anda ditolak penyedia. Periksa kembali kunci di Pengaturan → Asisten.");
      }
      console.error(`AI ${opsi.fitur} ditolak (${e.status}):`, e.message);
      const galatUser = new GalatAI(`Layanan AI menolak permintaan (${e.status}). Coba lagi.`);
      if (e.status === 401 || e.status === 403 || e.status === 429 || (e.status ?? 0) >= 500) {
        throw new GalatFailover(`HTTP ${e.status}: ${e.message}`, galatUser);
      }
      throw galatUser;
    }
    throw e;
  }

  rekaman.finishReason = respons.stop_reason;
  rekaman.keluaranMentah = respons.content
    .map((b: { type: string; text?: string }) => (b.type === "text" && typeof b.text === "string" ? b.text : ""))
    .join("");

  const pemakaian: Pemakaian = {
    model: respons.model,
    input: respons.usage.input_tokens + Math.ceil((respons.usage.cache_creation_input_tokens ?? 0) * 1.25),
    output: respons.usage.output_tokens,
    cache: respons.usage.cache_read_input_tokens ?? 0,
    penyedia: "anthropic",
    konfigPenyediaId: penyediaAdmin?.id ?? null,
    providerRequestId: requestId,
    durasiMs: Date.now() - mulai,
  };

  const hasil = (): z.infer<S> => {
    if (respons.stop_reason === "refusal") {
      throw new GalatValidasiHasil("AI tidak bisa memproses permintaan ini. Coba ubah kalimatnya.", "gagal_api");
    }
    if (respons.stop_reason === "max_tokens") {
      throw new GalatValidasiHasil("Jawaban AI terpotong karena terlalu panjang. Coba bagi permintaan menjadi lebih kecil.", "gagal_skema");
    }
    if (!respons.parsed_output) throw new GalatValidasiHasil("Jawaban AI tidak sesuai format. Coba lagi.", "gagal_skema");
    return respons.parsed_output;
  };

  return { hasil, pemakaian };
}

async function lewatOpenAiKompatibel<S extends z.ZodType>(
  opsi: Opsi<S> & { permintaanId?: string },
  rekaman: Rekaman,
  konfig: PenyediaTerpecahkan,
) {
  const bawaan = MODEL_BAWAAN_PENYEDIA[konfig.penyedia];
  const model = (opsi.fitur === "log" ? konfig.modelLog : konfig.modelBerat) || bawaan[opsi.fitur === "log" ? "log" : "berat"];
  rekaman.model = model;

  // API kompatibel OpenAI tidak menerima PDF langsung: teks PDF diekstrak di server; gambar dikirim sebagai image_url.
  let kontenPengguna: string | BagianKontenOpenAi[];
  try {
    kontenPengguna = redaksiParts(await kontenKeOpenAiParts(opsi.konten));
  } catch (e) {
    if (e instanceof PdfTidakTerbaca) throw new GalatAI(e.message);
    throw e;
  }
  rekaman.masukan = typeof kontenPengguna === "string" ? kontenPengguna : ringkasKonten(opsi.konten);

  const effort =
    opsi.effort ??
    (opsi.fitur === "log"
      ? undefined
      : (konfig.reasoningEffort ??
        (konfig.penyedia === "river"
          ? opsi.fitur === "realisasi" || opsi.fitur === "rencana_aksi"
            ? "low"
            : "high"
          : undefined)));

  const batasMinimum =
    konfig.penyedia === "river"
      ? { impor: 64000, realisasi: 32000, rencana_aksi: 16000, log: 0 }[opsi.fitur]
      : 0;
  const maxTokens = Math.max(opsi.maxTokens ?? 16000, batasMinimum);
  rekaman.effort = effort ?? null;
  rekaman.maxTokens = maxTokens;

  const pakaiMaxCompletion = model.startsWith("o") || model.startsWith("gpt-5");
  const permintaan: OpenAI.ChatCompletionCreateParamsStreaming = {
    model,
    ...(pakaiMaxCompletion ? { max_completion_tokens: maxTokens } : { max_tokens: maxTokens }),
    stream: true,
    stream_options: { include_usage: true },
    ...(effort ? { reasoning_effort: effort } : {}),
    messages: [
      { role: "system", content: opsi.system },
      { role: "user", content: kontenPengguna },
    ],
    response_format: {
      type: "json_schema",
      json_schema: {
        name: `draf_${opsi.fiturCatat ?? opsi.fitur}`,
        strict: true,
        schema: z.toJSONSchema(opsi.skema, { io: "output" }) as Record<string, unknown>,
      },
    },
  };

  const klien = klienOpenAiDari(konfig.baseUrl, konfig.apiKey);

  // Keluaran DeepSeek kadang macet mengulang spasi (lihat macet.ts); dibaca bertahap, dihentikan, lalu diulang sekali.
  let respons = await bacaOpenAiKompatibel(klien, permintaan, opsi, konfig);
  if (respons.macet) {
    console.warn(`AI ${opsi.fitur} (${konfig.label} / ${model}) macet mengulang spasi, diulang sekali.`);
    await catatPemakaianAi(
      opsi,
      {
        model: respons.model,
        input: respons.input,
        output: respons.output,
        cache: respons.cache,
        penyedia: konfig.penyedia,
        konfigPenyediaId: konfig.id,
        providerRequestId: respons.requestId,
        statusPanggilan: "macet",
        durasiMs: respons.durasiMs,
      },
      false,
    );
    respons = await bacaOpenAiKompatibel(klien, permintaan, opsi, konfig);
  }
  const pemakaian: Pemakaian = {
    model: respons.model,
    input: respons.input,
    output: respons.output,
    cache: respons.cache,
    penyedia: konfig.penyedia,
    konfigPenyediaId: konfig.id,
    providerRequestId: respons.requestId,
    durasiMs: respons.durasiMs,
  };

  rekaman.finishReason = respons.macet ? "macet" : respons.finish;
  rekaman.keluaranMentah = respons.isi;
  rekaman.penalaran = respons.penalaran || null;

  const hasil = (): z.infer<S> => {
    if (respons.macet) {
      throw new GalatValidasiHasil("AI macet saat menyusun jawaban. Coba lagi.", "macet");
    }
    if (respons.finish === "length") {
      throw new GalatValidasiHasil("Jawaban AI terpotong karena terlalu panjang. Coba bagi permintaan menjadi lebih kecil.", "gagal_skema");
    }
    if (respons.penolakan) {
      throw new GalatValidasiHasil("AI tidak bisa memproses permintaan ini. Coba ubah kalimatnya.", "gagal_api");
    }
    // Model terbuka tidak selalu patuh skema; validasi ulang dengan zod.
    const terurai = opsi.skema.safeParse(uraiJson(respons.isi));
    if (!terurai.success) {
      console.error(`AI ${opsi.fitur} (${konfig.label} / ${model}) keluar dari skema:`, terurai.error.issues.slice(0, 3));
      rekaman.galatSkema = terurai.error.issues.slice(0, 20);
      throw new GalatValidasiHasil("Jawaban AI tidak sesuai format. Coba lagi.", "gagal_skema");
    }
    return terurai.data;
  };

  return { hasil, pemakaian };
}

type HasilStream = {
  isi: string;
  penalaran: string;
  finish: string | null;
  penolakan: boolean;
  macet: boolean;
  model: string;
  input: number;
  output: number;
  cache: number;
  requestId: string | null;
  durasiMs: number;
};

/** Satu panggilan API kompatibel OpenAI secara streaming; menangkap x-river-request-id dan berhenti bila macet spasi. */
async function bacaOpenAiKompatibel<S extends z.ZodType>(
  klien: OpenAI,
  permintaan: OpenAI.ChatCompletionCreateParamsStreaming,
  opsi: Opsi<S> & { permintaanId?: string },
  konfig: PenyediaTerpecahkan,
): Promise<HasilStream> {
  const mulai = Date.now();
  const h: HasilStream = {
    isi: "",
    penalaran: "",
    finish: null,
    penolakan: false,
    macet: false,
    model: permintaan.model,
    input: 0,
    output: 0,
    cache: 0,
    requestId: null,
    durasiMs: 0,
  };
  let spasi = 0;
  try {
    const { data: stream, response, request_id } = await klien.chat.completions
      .create(permintaan, opsi.signal ? { signal: opsi.signal } : undefined)
      .withResponse();
    h.requestId =
      response.headers.get("x-river-request-id") ??
      request_id ??
      response.headers.get("x-request-id") ??
      null;

    let jumlahChunk = 0;
    for await (const bagian of stream) {
      if (opsi.signal?.aborted) {
        stream.controller.abort();
        throw new GalatDibatalkan();
      }
      jumlahChunk += 1;
      if (jumlahChunk > MAKS_CHUNK_STREAM_AI) {
        stream.controller.abort();
        throw new GalatAI("Aliran jawaban AI melebihi batas potongan maksimum.");
      }
      if (!h.requestId && bagian.id) h.requestId = bagian.id;
      if (bagian.model) h.model = bagian.model;
      if (bagian.usage) {
        h.input = bagian.usage.prompt_tokens ?? 0;
        h.output = bagian.usage.completion_tokens ?? 0;
        h.cache = bagian.usage.prompt_tokens_details?.cached_tokens ?? 0;
      }
      const pilihan = bagian.choices[0];
      if (!pilihan) continue;
      if (pilihan.finish_reason) h.finish = pilihan.finish_reason;
      const delta = pilihan.delta as {
        content?: string | null;
        refusal?: string | null;
        reasoning_content?: string;
        reasoning?: string;
      };
      if (delta.reasoning_content || delta.reasoning) {
        const tambahan = delta.reasoning_content ?? delta.reasoning ?? "";
        if (h.penalaran.length + tambahan.length <= MAKS_KARAKTER_KELUARAN_AI) {
          h.penalaran += tambahan;
        }
      }
      if (delta.refusal) h.penolakan = true;
      if (delta.content) {
        if (h.isi.length + delta.content.length > MAKS_KARAKTER_KELUARAN_AI) {
          stream.controller.abort();
          throw new GalatAI("Jawaban AI melebihi batas panjang maksimum.");
        }
        h.isi += delta.content;
        spasi = spasiUjung(spasi, delta.content);
        if (spasi > BATAS_SPASI_MACET) {
          h.macet = true;
          stream.controller.abort();
          break;
        }
      }
    }
  } catch (e) {
    if (e instanceof GalatDibatalkan || adalahGalatAbort(e, opsi.signal)) {
      const outputEstimasi =
        h.input + h.output > 0
          ? h.output
          : h.isi.length + h.penalaran.length > 0
            ? Math.max(1, Math.ceil((h.isi.length + h.penalaran.length) / 4))
            : 0;
      if (h.input + outputEstimasi > 0) {
        await catatPemakaianAi(
          opsi,
          {
            model: h.model,
            input: h.input,
            output: outputEstimasi,
            cache: h.cache,
            penyedia: konfig.penyedia,
            konfigPenyediaId: konfig.id,
            providerRequestId: h.requestId,
            statusPanggilan: "gagal_api",
            durasiMs: Date.now() - mulai,
          },
          h.input + h.output > 0,
        ).catch((errCatat) => console.error("Gagal mencatat pemakaian AI (abort openai):", errCatat));
      }
      throw new GalatDibatalkan();
    }
    const durasiMs = Date.now() - mulai;
    const reqErrId = h.requestId ?? ekstrakRequestIdGalat(e);
    await catatPemakaianAi(
      opsi,
      {
        model: h.model,
        input: h.input,
        output: h.output,
        cache: h.cache,
        penyedia: konfig.penyedia,
        konfigPenyediaId: konfig.id,
        providerRequestId: reqErrId,
        statusPanggilan: "gagal_api",
        durasiMs,
      },
      false,
    );

    if (e instanceof OpenAI.RateLimitError) {
      throw new GalatFailover("Rate limit 429", new GalatAI("Layanan AI sedang sibuk. Coba lagi sebentar lagi."));
    }
    if (e instanceof OpenAI.APIConnectionError || e instanceof OpenAI.APIConnectionTimeoutError) {
      throw new GalatFailover(
        e.message || "Koneksi ke penyedia AI gagal",
        new GalatAI("Layanan AI sedang tidak dapat dijangkau. Coba lagi sebentar lagi."),
      );
    }
    if (e instanceof OpenAI.APIError) {
      console.error(`AI ${opsi.fitur} (${konfig.label} / ${permintaan.model}) ditolak (${e.status}):`, e.message);
      const galatUser = new GalatAI(`Layanan AI menolak permintaan (${e.status}). Coba lagi.`);
      if (e.status === 401 || e.status === 403 || e.status === 429 || (e.status ?? 0) >= 500) {
        throw new GalatFailover(`HTTP ${e.status}: ${e.message}`, galatUser);
      }
      throw galatUser;
    }
    throw e;
  }
  h.durasiMs = Date.now() - mulai;
  if (h.macet) {
    // Penghentian paksa tidak membawa angka pemakaian; perkiraan ±4 karakter per token supaya biaya tetap tercatat.
    h.output = Math.ceil((h.isi.length + h.penalaran.length) / 4);
    h.isi = h.isi.trimEnd();
  }
  return h;
}

async function lewatOpenAiByok<S extends z.ZodType>(
  opsi: Opsi<S> & { permintaanId?: string },
  rekaman: Rekaman,
  kunciAktif: KunciAiAktif,
) {
  const mulai = Date.now();
  const model = kunciAktif.model || MODEL_BAWAAN_OPENAI[opsi.fitur];
  rekaman.model = model;

  let kontenPengguna: string | BagianKontenOpenAi[];
  try {
    kontenPengguna = redaksiParts(await kontenKeOpenAiParts(opsi.konten));
  } catch (e) {
    if (e instanceof PdfTidakTerbaca) throw new GalatAI(e.message);
    throw e;
  }
  rekaman.masukan = typeof kontenPengguna === "string" ? kontenPengguna : ringkasKonten(opsi.konten);

  const maxTokens = opsi.maxTokens ?? 16000;
  rekaman.maxTokens = maxTokens;
  const pakaiMaxCompletion = model.startsWith("o") || model.startsWith("gpt-5");
  let baseURL: string | undefined;
  if (kunciAktif.penyedia === "openai_kompatibel") {
    const cekUrl = await verifikasiUrlDanDnsAman(kunciAktif.baseUrl);
    if (!cekUrl.ok || !cekUrl.url) {
      throw new GalatAI(cekUrl.ok ? "Base URL BYOK tidak valid." : cekUrl.galat);
    }
    baseURL = cekUrl.url;
  }
  const klien = new OpenAI({
    apiKey: kunciAktif.apiKey,
    ...(baseURL
      ? {
          baseURL,
          fetch: buatFetchAmanTersemat({
            timeoutMs: 10 * 60 * 1000,
            maksByteRespons: 16 * 1024 * 1024,
            izinQuery: false,
          }),
        }
      : {}),
    timeout: 10 * 60 * 1000,
  });

  let isi = "";
  let finish: string | null = null;
  let penolakan = false;
  let modelAsli = model;
  let input = 0;
  let output = 0;
  let cache = 0;
  let requestId: string | null = null;

  try {
    const { data: stream, response, request_id } = await klien.chat.completions
      .create(
        {
          model,
          ...(pakaiMaxCompletion ? { max_completion_tokens: maxTokens } : { max_tokens: maxTokens }),
          stream: true,
          stream_options: { include_usage: true },
          messages: [
            { role: "system", content: opsi.system },
            { role: "user", content: kontenPengguna },
          ],
          response_format: {
            type: "json_schema",
            json_schema: {
              name: `draf_${opsi.fiturCatat ?? opsi.fitur}`,
              strict: true,
              schema: z.toJSONSchema(opsi.skema, { io: "output" }) as Record<string, unknown>,
            },
          },
        },
        opsi.signal ? { signal: opsi.signal } : undefined,
      )
      .withResponse();

    requestId = request_id ?? response.headers.get("x-request-id") ?? null;

    let jumlahChunk = 0;
    for await (const bagian of stream) {
      if (opsi.signal?.aborted) {
        stream.controller.abort();
        throw new GalatDibatalkan();
      }
      jumlahChunk += 1;
      if (jumlahChunk > MAKS_CHUNK_STREAM_AI) {
        stream.controller.abort();
        throw new GalatAI("Aliran jawaban AI melebihi batas potongan maksimum.");
      }
      if (!requestId && bagian.id) requestId = bagian.id;
      if (bagian.model) modelAsli = bagian.model;
      if (bagian.usage) {
        input = bagian.usage.prompt_tokens ?? 0;
        output = bagian.usage.completion_tokens ?? 0;
        cache = bagian.usage.prompt_tokens_details?.cached_tokens ?? 0;
      }
      const pilihan = bagian.choices[0];
      if (!pilihan) continue;
      if (pilihan.finish_reason) finish = pilihan.finish_reason;
      if (pilihan.delta.refusal) penolakan = true;
      if (pilihan.delta.content) {
        if (isi.length + pilihan.delta.content.length > MAKS_KARAKTER_KELUARAN_AI) {
          stream.controller.abort();
          throw new GalatAI("Jawaban AI melebihi batas panjang maksimum.");
        }
        isi += pilihan.delta.content;
      }
    }
  } catch (e) {
    if (e instanceof GalatDibatalkan || adalahGalatAbort(e, opsi.signal)) {
      if (input + output > 0) {
        await catatPemakaianAi(
          opsi,
          {
            model: modelAsli,
            input,
            output,
            cache,
            penyedia: kunciAktif.penyedia,
            konfigPenyediaId: null,
            providerRequestId: requestId,
            statusPanggilan: "gagal_api",
            durasiMs: Date.now() - mulai,
          },
          false,
        ).catch((errCatat) => console.error("Gagal mencatat pemakaian AI (abort byok):", errCatat));
      }
      throw new GalatDibatalkan();
    }
    await catatPemakaianAi(
      opsi,
      {
        model,
        input: 0,
        output: 0,
        cache: 0,
        penyedia: kunciAktif.penyedia,
        konfigPenyediaId: null,
        providerRequestId: requestId ?? ekstrakRequestIdGalat(e),
        statusPanggilan: "gagal_api",
        durasiMs: Date.now() - mulai,
      },
      false,
    );

    if (e instanceof OpenAI.RateLimitError) {
      throw new GalatAI("Layanan AI pribadi sedang sibuk. Coba lagi sebentar lagi.");
    }
    if (e instanceof OpenAI.APIError) {
      if (e.status === 401 || e.status === 403) {
        throw new GalatAI("Kunci API pribadi Anda ditolak penyedia. Periksa kembali kunci di Pengaturan → Asisten.");
      }
      console.error(`AI ${opsi.fitur} (${kunciAktif.penyedia} ${model}) ditolak (${e.status}):`, e.message);
      throw new GalatAI(`Layanan AI menolak permintaan (${e.status}). Coba lagi.`);
    }
    throw e;
  }

  rekaman.finishReason = finish;
  rekaman.keluaranMentah = isi;

  const pemakaian: Pemakaian = {
    model: modelAsli,
    input,
    output,
    cache,
    penyedia: kunciAktif.penyedia,
    konfigPenyediaId: null,
    providerRequestId: requestId,
    durasiMs: Date.now() - mulai,
  };
  const hasil = (): z.infer<S> => {
    if (finish === "length") {
      throw new GalatValidasiHasil("Jawaban AI terpotong karena terlalu panjang. Coba bagi permintaan menjadi lebih kecil.", "gagal_skema");
    }
    if (penolakan) {
      throw new GalatValidasiHasil("AI tidak bisa memproses permintaan ini. Coba ubah kalimatnya.", "gagal_api");
    }
    const terurai = opsi.skema.safeParse(uraiJson(isi));
    if (!terurai.success) {
      rekaman.galatSkema = terurai.error.issues.slice(0, 20);
      throw new GalatValidasiHasil("Jawaban AI tidak sesuai format. Coba lagi.", "gagal_skema");
    }
    return terurai.data;
  };

  return { hasil, pemakaian };
}
