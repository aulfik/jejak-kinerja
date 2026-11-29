import "server-only";
import { skillDariSystem, systemBlok } from "./skill";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import OpenAI from "openai";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { kontenKeOpenAiParts, PdfTidakTerbaca, uraiJson, type BagianKontenOpenAi, type BlokKonten } from "./konversi";
import { buatKeluaranPalsu } from "./palsu";
import { rekamanBaru, simpanRekaman, type RekamanAI } from "./jejak";
import { BATAS_SPASI_MACET, spasiUjung } from "./macet";
import { redaksiNip } from "@/lib/privasi";
import { MODEL_BAWAAN_OPENAI, type KunciAiAktif } from "@/lib/kunci-ai";
import { ambilKunciAiAktif } from "@/lib/kunci-ai-server";

export type Fitur = "log" | "impor" | "realisasi";
/** Pesan perbaikan lewat chat dan pemetaan log; dicatat dengan nama fitur sendiri di ai_usage. */
export type FiturRevisi = "revisi_rencana" | "revisi_log" | "revisi_realisasi" | "petakan_log" | "impor_log";

/**
 * Penyedia AI dipilih lewat env AI_PROVIDER:
 * - "anthropic" (bawaan): Claude lewat ANTHROPIC_API_KEY.
 * - "river": model terbuka di River AI (API kompatibel OpenAI) lewat RIVER_API_KEY.
 * - "palsu": keluaran tetap tanpa jaringan, dilarang bila VERCEL aktif.
 */
export type Penyedia = "anthropic" | "river" | "palsu";

export function penyedia(): Penyedia {
  if (process.env.AI_PROVIDER === "palsu") {
    if (process.env.VERCEL) {
      throw new GalatAI("Penyedia AI palsu dilarang di lingkungan produksi Vercel.");
    }
    return "palsu";
  }
  return process.env.AI_PROVIDER === "river" ? "river" : "anthropic";
}

// Model per fitur (keputusan P10): model murah untuk draf log, model kelas atas untuk impor dan realisasi.
const MODEL_ANTHROPIC: Record<Fitur, string> = {
  log: "claude-haiku-5-5",
  impor: "claude-sonnet-5-5",
  realisasi: "claude-sonnet-5-5",
};

function modelRiver(fitur: Fitur): string {
  const bawaan = "deepseek-ai/DeepSeek-V4.1-Flash";
  return fitur === "log"
    ? (process.env.RIVER_MODEL_LOG ?? bawaan)
    : (process.env.RIVER_MODEL_BERAT ?? bawaan);
}

export class GalatAI extends Error {}

let klienAnthropic: Anthropic | null = null;
function anthropic(): Anthropic {
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error("Kunci API Anthropic belum diatur di server (ANTHROPIC_API_KEY).");
    throw new GalatAI("Layanan AI belum dapat digunakan. Silakan hubungi admin.");
  }
  klienAnthropic ??= new Anthropic();
  return klienAnthropic;
}

let klienRiver: OpenAI | null = null;
function river(): OpenAI {
  if (!process.env.RIVER_API_KEY) {
    console.error("Kunci API River belum diatur di server (RIVER_API_KEY).");
    throw new GalatAI("Layanan AI belum dapat digunakan. Silakan hubungi admin.");
  }
  klienRiver ??= new OpenAI({
    apiKey: process.env.RIVER_API_KEY,
    baseURL: process.env.RIVER_BASE_URL ?? "https://api.river.ai/v1",
    timeout: 10 * 60 * 1000,
  });
  return klienRiver;
}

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
  /** Ganti tingkat penalaran River untuk panggilan ini (mis. "low" untuk melengkapi draf). */
  effort?: "low" | "high";
  /** Hanya untuk `npm run pantau:ulang`: id rekaman asal yang diuji ulang. */
  ulangDari?: string;
};

type Rekaman = RekamanAI & { system: string };

type Pemakaian = { model: string; input: number; output: number; cache: number };

function redaksiKonten(konten: BlokKonten[]): BlokKonten[] {
  return konten.map((b) => (b.type === "text" ? { ...b, text: redaksiNip(b.text) } : b));
}

async function catatPemakaianAi<S extends z.ZodType>(
  opsi: Opsi<S> & { permintaanId: string },
  pemakaian: Pemakaian,
  tagih: boolean,
): Promise<void> {
  const baris = {
    user_id: opsi.userId,
    fitur: opsi.fiturCatat ?? opsi.fitur,
    model: pemakaian.model,
    input_tokens: pemakaian.input,
    output_tokens: pemakaian.output,
    cache_read_tokens: pemakaian.cache,
    permintaan_id: opsi.permintaanId,
    periode: opsi.periode ?? null,
    tagih,
  };
  let { error } = await opsi.supabase.from("ai_usage").insert(baris);
  if (!error) return;
  if (!tagih) {
    console.error("Gagal mencatat pemakaian AI:", error.message);
    return;
  }
  if (opsi.supabase.auth?.refreshSession) {
    await opsi.supabase.auth.refreshSession().catch(() => null);
    ({ error } = await opsi.supabase.from("ai_usage").insert(baris));
    if (!error) return;
  }
  console.error("Gagal mencatat pemakaian AI:", error.message);
  throw new GalatAI("Pemakaian kredit gagal dicatat. Silakan muat ulang dan coba lagi.");
}

/**
 * Panggil model dan kembalikan keluaran yang sudah divalidasi skema zod.
 * System prompt dibuat stabil supaya ter-cache; data pengguna diletakkan di pesan.
 * Pemakaian token dicatat ke tabel ai_usage milik pengguna (fail-closed saat ditagih).
 */
export async function panggilTerstruktur<S extends z.ZodType>(opsi: Opsi<S>): Promise<z.infer<S>> {
  const permintaanId = opsi.permintaanId ?? crypto.randomUUID();
  const kunciAktif = await ambilKunciAiAktif(opsi.supabase, opsi.userId);
  const harusTagih = !kunciAktif;
  const opsiDenganId = { ...opsi, permintaanId };
  const pertama = await sekali(opsiDenganId, 1, null, kunciAktif);
  const keluaran = pertama.keluaran;
  const masalah = opsi.periksa?.(keluaran) ?? null;
  pertama.rekaman.masalahPeriksa = masalah;
  simpanRekaman(pertama.rekaman);
  if (!masalah) {
    await catatPemakaianAi(opsiDenganId, pertama.pemakaian, harusTagih);
    return keluaran;
  }

  // Percobaan pertama dibuang, jadi tidak memotong kredit pengguna.
  await catatPemakaianAi(opsiDenganId, pertama.pemakaian, false);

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
  );
  const ulang = kedua.keluaran;
  const masalahUlang = opsi.periksa?.(ulang) ?? null;
  kedua.rekaman.masalahPeriksa = masalahUlang;
  simpanRekaman(kedua.rekaman);
  if (masalahUlang && !opsi.periksaLunak) {
    await catatPemakaianAi(opsiDenganId, kedua.pemakaian, false);
    throw new GalatAI(`Hasil AI belum lengkap (${masalahUlang}). Coba lagi, atau gunakan pilihan tempel teks.`);
  }
  await catatPemakaianAi(opsiDenganId, kedua.pemakaian, harusTagih);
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
  const p = penyedia();
  const penyediaEfektif: Penyedia | "openai" = p === "palsu" ? "palsu" : kunciAktif ? kunciAktif.penyedia : p;
  const rekaman = rekamanBaru({
    permintaanId: opsi.permintaanId,
    userId: opsi.userId,
    fitur: opsi.fiturCatat ?? opsi.fitur,
    periode: opsi.periode ?? null,
    penyedia: penyediaEfektif,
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
    const { keluaran, pemakaian } = await sekaliInti(opsi, penyediaEfektif, rekaman, kunciAktif);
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

async function sekaliInti<S extends z.ZodType>(
  opsi: Opsi<S> & { permintaanId: string },
  p: Penyedia | "openai",
  rekaman: Rekaman,
  kunciAktif: KunciAiAktif | null,
): Promise<{ keluaran: z.infer<S>; pemakaian: Pemakaian }> {
  const opsiAman = { ...opsi, konten: redaksiKonten(opsi.konten) };
  const { hasil, pemakaian } =
    p === "palsu"
      ? await lewatPalsu(opsiAman, rekaman, kunciAktif)
      : p === "river"
        ? await lewatRiver(opsiAman, rekaman)
        : p === "openai"
          ? await lewatOpenAi(opsiAman, rekaman, kunciAktif!)
          : await lewatAnthropic(opsiAman, rekaman, kunciAktif);
  rekaman.model = pemakaian.model;
  rekaman.token = { input: pemakaian.input, output: pemakaian.output, cache: pemakaian.cache };

  let keluaran: z.infer<S>;
  try {
    keluaran = hasil();
  } catch (e) {
    await catatPemakaianAi(opsi, pemakaian, false);
    throw e;
  }

  return { keluaran, pemakaian };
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
  if (typeof parts === "string") return redaksiNip(parts);
  return parts.map((p) => (p.type === "text" ? { ...p, text: redaksiNip(p.text) } : p));
}

async function lewatPalsu<S extends z.ZodType>(
  opsi: Opsi<S>,
  rekaman: Rekaman,
  kunciAktif: KunciAiAktif | null = null,
) {
  if (process.env.VERCEL) {
    throw new GalatAI("Penyedia AI palsu dilarang di lingkungan produksi Vercel.");
  }
  rekaman.masukan = ringkasKonten(opsi.konten);
  const data = await buatKeluaranPalsu(opsi.fiturCatat ?? opsi.fitur, opsi.konten);
  rekaman.keluaranMentah = JSON.stringify(data);
  // Perkiraan token (±4 karakter per token) supaya pemotongan kredit ikut teruji tanpa AI sungguhan.
  const pemakaian: Pemakaian = {
    model: kunciAktif ? `palsu-byok-${kunciAktif.penyedia}` : "palsu",
    input: Math.ceil((opsi.system.length + (rekaman.masukan ?? "").length) / 4),
    output: Math.ceil((rekaman.keluaranMentah ?? "").length / 4),
    cache: 0,
  };
  const hasil = (): z.infer<S> => {
    const terurai = opsi.skema.safeParse(data);
    if (!terurai.success) {
      console.error(`AI ${opsi.fitur} (palsu) keluar dari skema:`, terurai.error.issues);
      rekaman.galatSkema = terurai.error.issues;
      throw new GalatAI("Jawaban AI palsu tidak sesuai format.");
    }
    return terurai.data;
  };
  return { hasil, pemakaian };
}

async function lewatAnthropic<S extends z.ZodType>(
  opsi: Opsi<S>,
  rekaman: Rekaman,
  kunciAktif: KunciAiAktif | null = null,
) {
  const model = (kunciAktif?.penyedia === "anthropic" && kunciAktif.model) || MODEL_ANTHROPIC[opsi.fitur];
  const klien = kunciAktif?.penyedia === "anthropic" ? new Anthropic({ apiKey: kunciAktif.apiKey }) : anthropic();
  rekaman.model = model;
  rekaman.masukan = ringkasKonten(opsi.konten);
  rekaman.maxTokens = opsi.maxTokens ?? 16000;
  // Fallback otomatis saat model menolak hanya tersedia untuk Sonnet di Claude API.
  const pakaiFallback = model === "claude-sonnet-5-5";

  let respons;
  try {
    // Streaming wajib untuk max_tokens besar (impor dan realisasi); finalMessage() tetap mengurai skema.
    respons = await klien
      .beta.messages.stream({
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
      })
      .finalMessage();
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) {
      throw new GalatAI("Layanan AI sedang sibuk. Coba lagi sebentar lagi.");
    }
    if (e instanceof Anthropic.APIError) {
      if (kunciAktif && (e.status === 401 || e.status === 403)) {
        throw new GalatAI("Kunci API pribadi Anda ditolak penyedia. Periksa kembali kunci di Pengaturan → Asisten.");
      }
      console.error(`AI ${opsi.fitur} ditolak (${e.status}):`, e.message);
      throw new GalatAI(`Layanan AI menolak permintaan (${e.status}). Coba lagi.`);
    }
    throw e;
  }

  rekaman.finishReason = respons.stop_reason;
  rekaman.keluaranMentah = respons.content
    .map((b) => (b.type === "text" ? b.text : ""))
    .join("");

  const pemakaian: Pemakaian = {
    model: respons.model,
    input: respons.usage.input_tokens + Math.ceil((respons.usage.cache_creation_input_tokens ?? 0) * 1.25),
    output: respons.usage.output_tokens,
    cache: respons.usage.cache_read_input_tokens ?? 0,
  };

  const hasil = (): z.infer<S> => {
    if (respons.stop_reason === "refusal") {
      throw new GalatAI("AI tidak bisa memproses permintaan ini. Coba ubah kalimatnya.");
    }
    if (respons.stop_reason === "max_tokens") {
      throw new GalatAI("Jawaban AI terpotong karena terlalu panjang. Coba bagi permintaan menjadi lebih kecil.");
    }
    if (!respons.parsed_output) throw new GalatAI("Jawaban AI tidak sesuai format. Coba lagi.");
    return respons.parsed_output;
  };

  return { hasil, pemakaian };
}

async function lewatRiver<S extends z.ZodType>(opsi: Opsi<S>, rekaman: Rekaman) {
  const model = modelRiver(opsi.fitur);
  rekaman.model = model;

  // River tidak menerima PDF langsung: teks PDF diekstrak di server; gambar dikirim sebagai image_url.
  let kontenPengguna: string | BagianKontenOpenAi[];
  try {
    kontenPengguna = redaksiParts(await kontenKeOpenAiParts(opsi.konten));
  } catch (e) {
    if (e instanceof PdfTidakTerbaca) throw new GalatAI(e.message);
    throw e;
  }
  rekaman.masukan = typeof kontenPengguna === "string" ? kontenPengguna : ringkasKonten(opsi.konten);

  // Impor dan realisasi butuh penalaran (DeepSeek bawaannya mati); draf log memakai bawaan model.
  // Impor memakai "high". Realisasi per RHK memakai "low": "high" bisa >2 menit dan menghabiskan >32.000 token
  // pada RHK dengan puluhan log; ketepatan angka dibantu ringkasan hitungan dari server.
  // DeepSeek di River hanya menerima "low" dan "high".
  const effort =
    opsi.effort ??
    (opsi.fitur === "log"
      ? undefined
      : ((process.env.RIVER_REASONING_EFFORT as OpenAI.ReasoningEffort | undefined) ??
        (opsi.fitur === "realisasi" ? "low" : "high")));

  // Untuk model reasoning di River, token penalaran dihitung ke dalam completion_tokens.
  // Impor PDF butuh hingga 64.000 token, realisasi per RHK dengan penalaran 32.000, draf log 16.000.
  const batasMinimum = { impor: 64000, realisasi: 32000, log: 0 }[opsi.fitur];
  const maxTokens = Math.max(opsi.maxTokens ?? 16000, batasMinimum);
  rekaman.effort = effort ?? null;
  rekaman.maxTokens = maxTokens;

  const permintaan: OpenAI.ChatCompletionCreateParamsStreaming = {
    model,
    max_tokens: maxTokens,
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

  // Keluaran DeepSeek kadang macet mengulang spasi (lihat macet.ts); dibaca bertahap, dihentikan, lalu diulang sekali.
  let respons = await bacaRiver(permintaan, opsi.fitur);
  if (respons.macet) {
    console.warn(`AI ${opsi.fitur} (River ${model}) macet mengulang spasi, diulang sekali.`);
    respons = await bacaRiver(permintaan, opsi.fitur);
  }
  const pemakaian: Pemakaian = {
    model: respons.model,
    input: respons.input,
    output: respons.output,
    cache: respons.cache,
  };

  rekaman.finishReason = respons.macet ? "macet" : respons.finish;
  rekaman.keluaranMentah = respons.isi;
  rekaman.penalaran = respons.penalaran || null;

  const hasil = (): z.infer<S> => {
    if (respons.macet) {
      throw new GalatAI("AI macet saat menyusun jawaban. Coba lagi.");
    }
    if (respons.finish === "length") {
      throw new GalatAI("Jawaban AI terpotong karena terlalu panjang. Coba bagi permintaan menjadi lebih kecil.");
    }
    if (respons.penolakan) {
      throw new GalatAI("AI tidak bisa memproses permintaan ini. Coba ubah kalimatnya.");
    }
    // Model terbuka tidak selalu patuh skema; validasi ulang dengan zod.
    const terurai = opsi.skema.safeParse(uraiJson(respons.isi));
    if (!terurai.success) {
      console.error(`AI ${opsi.fitur} (River ${model}) keluar dari skema:`, terurai.error.issues.slice(0, 3));
      rekaman.galatSkema = terurai.error.issues.slice(0, 20);
      throw new GalatAI("Jawaban AI tidak sesuai format. Coba lagi.");
    }
    return terurai.data;
  };

  return { hasil, pemakaian };
}

type HasilRiver = {
  isi: string;
  penalaran: string;
  finish: string | null;
  penolakan: boolean;
  macet: boolean;
  model: string;
  input: number;
  output: number;
  cache: number;
};

/** Satu panggilan River secara streaming; berhenti lebih awal bila keluaran macet mengulang spasi. */
async function bacaRiver(permintaan: OpenAI.ChatCompletionCreateParamsStreaming, fitur: Fitur): Promise<HasilRiver> {
  const h: HasilRiver = {
    isi: "",
    penalaran: "",
    finish: null,
    penolakan: false,
    macet: false,
    model: permintaan.model,
    input: 0,
    output: 0,
    cache: 0,
  };
  let spasi = 0;
  try {
    const stream = await river().chat.completions.create(permintaan);
    for await (const bagian of stream) {
      if (bagian.model) h.model = bagian.model;
      if (bagian.usage) {
        h.input = bagian.usage.prompt_tokens ?? 0;
        h.output = bagian.usage.completion_tokens ?? 0;
        h.cache = bagian.usage.prompt_tokens_details?.cached_tokens ?? 0;
      }
      const pilihan = bagian.choices[0];
      if (!pilihan) continue;
      if (pilihan.finish_reason) h.finish = pilihan.finish_reason;
      // DeepSeek di API kompatibel OpenAI mengirim penalaran di field tambahan (namanya beda antarpenyedia).
      const delta = pilihan.delta as {
        content?: string | null;
        refusal?: string | null;
        reasoning_content?: string;
        reasoning?: string;
      };
      h.penalaran += delta.reasoning_content ?? delta.reasoning ?? "";
      if (delta.refusal) h.penolakan = true;
      if (delta.content) {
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
    if (e instanceof OpenAI.RateLimitError) {
      throw new GalatAI("Layanan AI sedang sibuk. Coba lagi sebentar lagi.");
    }
    if (e instanceof OpenAI.APIError) {
      console.error(`AI ${fitur} (River ${permintaan.model}) ditolak (${e.status}):`, e.message);
      throw new GalatAI(`Layanan AI menolak permintaan (${e.status}). Coba lagi.`);
    }
    throw e;
  }
  if (h.macet) {
    // Penghentian paksa tidak membawa angka pemakaian; perkiraan ±4 karakter per token supaya biaya tetap tercatat.
    h.output = Math.ceil((h.isi.length + h.penalaran.length) / 4);
    h.isi = h.isi.trimEnd();
  }
  return h;
}

async function lewatOpenAi<S extends z.ZodType>(
  opsi: Opsi<S>,
  rekaman: Rekaman,
  kunciAktif: KunciAiAktif,
) {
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
  const klien = new OpenAI({ apiKey: kunciAktif.apiKey, timeout: 10 * 60 * 1000 });

  let isi = "";
  let finish: string | null = null;
  let penolakan = false;
  let modelAsli = model;
  let input = 0;
  let output = 0;
  let cache = 0;

  try {
    const stream = await klien.chat.completions.create({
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
    });
    for await (const bagian of stream) {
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
      if (pilihan.delta.content) isi += pilihan.delta.content;
    }
  } catch (e) {
    if (e instanceof OpenAI.RateLimitError) {
      throw new GalatAI("Layanan OpenAI sedang sibuk. Coba lagi sebentar lagi.");
    }
    if (e instanceof OpenAI.APIError) {
      if (e.status === 401 || e.status === 403) {
        throw new GalatAI("Kunci API pribadi Anda ditolak penyedia. Periksa kembali kunci di Pengaturan → Asisten.");
      }
      console.error(`AI ${opsi.fitur} (OpenAI ${model}) ditolak (${e.status}):`, e.message);
      throw new GalatAI(`Layanan AI menolak permintaan (${e.status}). Coba lagi.`);
    }
    throw e;
  }

  rekaman.finishReason = finish;
  rekaman.keluaranMentah = isi;

  const pemakaian: Pemakaian = { model: modelAsli, input, output, cache };
  const hasil = (): z.infer<S> => {
    if (finish === "length") {
      throw new GalatAI("Jawaban AI terpotong karena terlalu panjang. Coba bagi permintaan menjadi lebih kecil.");
    }
    if (penolakan) {
      throw new GalatAI("AI tidak bisa memproses permintaan ini. Coba ubah kalimatnya.");
    }
    const terurai = opsi.skema.safeParse(uraiJson(isi));
    if (!terurai.success) {
      rekaman.galatSkema = terurai.error.issues.slice(0, 20);
      throw new GalatAI("Jawaban AI tidak sesuai format. Coba lagi.");
    }
    return terurai.data;
  };

  return { hasil, pemakaian };
}
