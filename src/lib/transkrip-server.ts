import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import OpenAI, { toFile } from "openai";
import { ambilKunciAiAktif } from "@/lib/kunci-ai-server";
import { redaksiSensitif } from "@/lib/privasi";
import { validasiBerkasAudio } from "@/lib/transkrip";

export type HasilTranskrip =
  | { ok: true; teks: string; model: string }
  | { ok: false; status: number; galat: string };

async function resolusiKonfigStt(
  supabase: SupabaseClient,
  userId: string,
): Promise<{ apiKey: string; baseUrl: string; model: string } | null> {
  const sttKey = process.env.STT_API_KEY?.trim();
  if (sttKey) {
    return {
      apiKey: sttKey,
      baseUrl: process.env.STT_BASE_URL?.trim() || "https://api.openai.com/v1",
      model: process.env.STT_MODEL?.trim() || "whisper-1",
    };
  }

  const openAiEnv = process.env.OPENAI_API_KEY?.trim();
  if (openAiEnv) {
    return {
      apiKey: openAiEnv,
      baseUrl: "https://api.openai.com/v1",
      model: "whisper-1",
    };
  }

  const byok = await ambilKunciAiAktif(supabase, userId).catch(() => null);
  if (byok?.penyedia === "openai") {
    return {
      apiKey: byok.apiKey,
      baseUrl: "https://api.openai.com/v1",
      model: "whisper-1",
    };
  }

  return null;
}

export async function transkripAudioServer(params: {
  buffer: Buffer;
  namaBerkas?: string | null;
  mimeType?: string | null;
  supabase: SupabaseClient;
  userId: string;
}): Promise<HasilTranskrip> {
  const cek = validasiBerkasAudio({
    ukuran: params.buffer.byteLength,
    mimeType: params.mimeType,
    namaBerkas: params.namaBerkas,
  });
  if (!cek.ok) {
    return { ok: false, status: 400, galat: cek.galat };
  }

  const konfig = await resolusiKonfigStt(params.supabase, params.userId);
  if (!konfig) {
    return {
      ok: false,
      status: 503,
      galat:
        "Transkripsi audio server belum aktif. Gunakan tombol mikrofon dikte langsung di Chrome, Edge, atau Safari, atau atur STT_API_KEY di server.",
    };
  }

  try {
    const klien = new OpenAI({
      apiKey: konfig.apiKey,
      baseURL: konfig.baseUrl,
      timeout: 60_000,
    });
    const berkas = await toFile(params.buffer, `rekaman.${cek.ekstensi}`, { type: cek.mimeBersih });
    const res = await klien.audio.transcriptions.create({
      file: berkas,
      model: konfig.model,
      language: "id",
    });

    const teksMentah = typeof res.text === "string" ? res.text.trim() : "";
    if (!teksMentah) {
      return { ok: false, status: 422, galat: "Suara tidak terdengar jelas. Coba rekam ulang." };
    }

    const bersih = redaksiSensitif(teksMentah).slice(0, 4000);
    return { ok: true, teks: bersih, model: konfig.model };
  } catch (e) {
    console.error("Gagal mentranskrip audio:", e instanceof Error ? e.message : e);
    return { ok: false, status: 502, galat: "Gagal memproses rekaman suara ke teks." };
  }
}
