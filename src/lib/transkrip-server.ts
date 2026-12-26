import "server-only";
import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import OpenAI, { toFile } from "openai";
import { verifikasiUrlDanDnsAman } from "@/lib/ai-penyedia-server";
import type { SaluranAi } from "@/lib/ai/klien";
import { lepasKreditTahan, siapkanKreditAtauTolak } from "@/lib/kredit-server";
import { ambilKunciAiAktif } from "@/lib/kunci-ai-server";
import { redaksiSensitif } from "@/lib/privasi";
import { buatFetchAmanTersemat } from "@/lib/ssrf-fetch";
import { serviceSupabase } from "@/lib/supabase/service";
import { validasiBerkasAudio } from "@/lib/transkrip";

export type HasilTranskrip =
  | { ok: true; teks: string; model: string }
  | { ok: false; status: number; galat: string };

interface KonfigStt {
  apiKey: string;
  baseUrl: string;
  model: string;
  pakaiByok: boolean;
}

async function resolusiKonfigStt(supabase: SupabaseClient, userId: string): Promise<KonfigStt | null> {
  // Hormati preferensi BYOK OpenAI pribadi terlebih dahulu agar kunci platform tidak terpakai sia-sia.
  const byok = await ambilKunciAiAktif(supabase, userId).catch(() => null);
  if (byok?.penyedia === "openai") {
    return {
      apiKey: byok.apiKey,
      baseUrl: "https://api.openai.com/v1",
      model: "whisper-1",
      pakaiByok: true,
    };
  }

  const sttKey = process.env.STT_API_KEY?.trim();
  if (sttKey) {
    return {
      apiKey: sttKey,
      baseUrl: process.env.STT_BASE_URL?.trim() || "https://api.openai.com/v1",
      model: process.env.STT_MODEL?.trim() || "whisper-1",
      pakaiByok: false,
    };
  }

  const openAiEnv = process.env.OPENAI_API_KEY?.trim();
  if (openAiEnv) {
    return {
      apiKey: openAiEnv,
      baseUrl: "https://api.openai.com/v1",
      model: "whisper-1",
      pakaiByok: false,
    };
  }

  return null;
}

async function catatPemakaianStt(params: {
  supabase: SupabaseClient;
  userId: string;
  saluran: SaluranAi;
  model: string;
  permintaanId: string;
  tagih: boolean;
  panjangTeks: number;
  durasiMs: number;
  statusPanggilan: "sukses" | "gagal_api";
  providerRequestId?: string | null;
}): Promise<boolean> {
  const service = serviceSupabase();
  const target = service ?? params.supabase;
  const inputTokens = params.tagih && params.statusPanggilan === "sukses" ? Math.max(200, Math.round(params.panjangTeks * 1.5)) : 0;
  const outputTokens = params.tagih && params.statusPanggilan === "sukses" ? Math.max(80, params.panjangTeks) : 0;
  const baris = {
    user_id: params.userId,
    fitur: "log",
    saluran: params.saluran,
    model: params.model,
    input_tokens: inputTokens,
    output_tokens: outputTokens,
    cache_read_tokens: 0,
    permintaan_id: params.permintaanId,
    tagih: params.tagih,
    penyedia: "openai",
    provider_request_id: params.providerRequestId ?? null,
    status_panggilan: params.statusPanggilan,
    durasi_ms: Math.max(0, Math.round(params.durasiMs)),
  };
  let { error } = await target.from("ai_usage").insert(baris);
  if (!error) return true;
  if (!params.tagih) {
    console.error("Gagal mencatat pemakaian STT:", error.message);
    return true;
  }
  if (!service && params.supabase.auth?.refreshSession) {
    await params.supabase.auth.refreshSession().catch(() => null);
    ({ error } = await params.supabase.from("ai_usage").insert(baris));
    if (!error) return true;
  }
  console.error("Gagal mencatat pemakaian STT:", error.message);
  return false;
}

export async function transkripAudioServer(params: {
  buffer: Buffer;
  namaBerkas?: string | null;
  mimeType?: string | null;
  supabase: SupabaseClient;
  userId: string;
  saluran?: SaluranAi;
  gunakanServiceScope?: boolean;
}): Promise<HasilTranskrip> {
  const cek = validasiBerkasAudio({
    ukuran: params.buffer.byteLength,
    mimeType: params.mimeType,
    namaBerkas: params.namaBerkas,
    bytes: params.buffer,
  });
  if (!cek.ok) {
    return { ok: false, status: 400, galat: cek.galat };
  }

  const konfig = await resolusiKonfigStt(params.supabase, params.userId);
  if (!konfig) {
    console.error("[transkrip-server] STT_API_KEY/OPENAI_API_KEY belum dikonfigurasi.");
    return {
      ok: false,
      status: 503,
      galat:
        "Transkripsi audio server belum aktif. Gunakan tombol mikrofon dikte langsung di Chrome, Edge, atau Safari.",
    };
  }

  if (konfig.baseUrl !== "https://api.openai.com/v1") {
    const cekUrl = await verifikasiUrlDanDnsAman(konfig.baseUrl);
    if (!cekUrl.ok || !cekUrl.url) {
      return { ok: false, status: 503, galat: "Konfigurasi endpoint STT server tidak aman atau tidak valid." };
    }
    konfig.baseUrl = cekUrl.url;
  }

  const permintaanId = crypto.randomUUID();
  if (!konfig.pakaiByok) {
    const kredit = await siapkanKreditAtauTolak(
      params.supabase,
      "log",
      permintaanId,
      params.gunakanServiceScope ? params.userId : undefined,
      { abaikanByok: true, userId: params.userId },
    );
    if (!kredit.ok) {
      const jsonTolak = (await kredit.response.json().catch(() => ({}))) as { galat?: string };
      return { ok: false, status: kredit.response.status, galat: jsonTolak.galat ?? "Kredit tidak mencukupi." };
    }
  }

  const mulai = Date.now();
  const saluran = params.saluran ?? "web";
  try {
    const klien = new OpenAI({
      apiKey: konfig.apiKey,
      baseURL: konfig.baseUrl,
      timeout: 60_000,
      ...(konfig.baseUrl !== "https://api.openai.com/v1"
        ? {
            fetch: buatFetchAmanTersemat({
              timeoutMs: 60_000,
              maksByteRespons: 2 * 1024 * 1024,
              izinQuery: false,
            }),
          }
        : {}),
    });
    const berkas = await toFile(params.buffer, `rekaman.${cek.ekstensi}`, { type: cek.mimeBersih });
    const { data: res, response, request_id } = await klien.audio.transcriptions
      .create({
        file: berkas,
        model: konfig.model,
        language: "id",
      })
      .withResponse();

    const teksMentah = typeof res.text === "string" ? res.text.trim() : "";
    if (!teksMentah) {
      await catatPemakaianStt({
        supabase: params.supabase,
        userId: params.userId,
        saluran,
        model: konfig.model,
        permintaanId,
        tagih: false,
        panjangTeks: 0,
        durasiMs: Date.now() - mulai,
        statusPanggilan: "gagal_api",
        providerRequestId: request_id ?? response.headers.get("x-request-id"),
      });
      if (!konfig.pakaiByok) {
        await lepasKreditTahan(params.supabase, permintaanId, params.gunakanServiceScope ? params.userId : undefined);
      }
      return { ok: false, status: 422, galat: "Suara tidak terdengar jelas. Coba rekam ulang." };
    }

    const bersih = redaksiSensitif(teksMentah).slice(0, 4000);
    const tercatat = await catatPemakaianStt({
      supabase: params.supabase,
      userId: params.userId,
      saluran,
      model: konfig.model,
      permintaanId,
      tagih: !konfig.pakaiByok,
      panjangTeks: bersih.length,
      durasiMs: Date.now() - mulai,
      statusPanggilan: "sukses",
      providerRequestId: request_id ?? response.headers.get("x-request-id"),
    });
    if (!tercatat && !konfig.pakaiByok) {
      await lepasKreditTahan(params.supabase, permintaanId, params.gunakanServiceScope ? params.userId : undefined);
      return {
        ok: false,
        status: 500,
        galat: "Pemakaian kredit gagal dicatat. Silakan muat ulang dan coba lagi.",
      };
    }
    return { ok: true, teks: bersih, model: konfig.model };
  } catch (e) {
    console.error("Gagal mentranskrip audio:", e instanceof Error ? e.message : e);
    await catatPemakaianStt({
      supabase: params.supabase,
      userId: params.userId,
      saluran,
      model: konfig.model,
      permintaanId,
      tagih: false,
      panjangTeks: 0,
      durasiMs: Date.now() - mulai,
      statusPanggilan: "gagal_api",
    });
    if (!konfig.pakaiByok) {
      await lepasKreditTahan(params.supabase, permintaanId, params.gunakanServiceScope ? params.userId : undefined);
    }
    return { ok: false, status: 502, galat: "Gagal memproses rekaman suara ke teks." };
  }
}
