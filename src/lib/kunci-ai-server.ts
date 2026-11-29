import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { KunciAiAktif, PenyediaKunciAi, RingkasanKunciAi } from "@/lib/kunci-ai";
import { dekripsiKunci } from "@/lib/kunci-ai-kripto";

interface BarisKunciDb {
  penyedia: PenyediaKunciAi;
  model_anthropic: string | null;
  model_openai: string | null;
  anthropic_ciphertext: string | null;
  anthropic_hint: string | null;
  openai_ciphertext: string | null;
  openai_hint: string | null;
}

const BAWAAN_RINGKAS: RingkasanKunciAi = {
  penyedia: "bawaan",
  modelAnthropic: "",
  modelOpenai: "",
  adaAnthropic: false,
  hintAnthropic: null,
  adaOpenai: false,
  hintOpenai: null,
};

/** Ringkasan aman untuk UI/API tanpa pernah mengirim plaintext maupun ciphertext ke klien. */
export async function ambilRingkasanKunciAi(supabase: SupabaseClient): Promise<RingkasanKunciAi> {
  const { data, error } = await supabase
    .from("pengguna_kunci_ai")
    .select("penyedia, model_anthropic, model_openai, anthropic_hint, openai_hint")
    .maybeSingle();

  if (error || !data) {
    if (error) console.error("Gagal membaca ringkasan kunci AI:", error.message);
    return BAWAAN_RINGKAS;
  }

  return {
    penyedia: (data.penyedia as PenyediaKunciAi) ?? "bawaan",
    modelAnthropic: (data.model_anthropic as string | null) ?? "",
    modelOpenai: (data.model_openai as string | null) ?? "",
    adaAnthropic: Boolean(data.anthropic_hint),
    hintAnthropic: (data.anthropic_hint as string | null) ?? null,
    adaOpenai: Boolean(data.openai_hint),
    hintOpenai: (data.openai_hint as string | null) ?? null,
  };
}

/** Mengambil kunci API pribadi yang aktif & terdekripsi hanya di server saat pemanggilan AI. */
export async function ambilKunciAiAktif(supabase: SupabaseClient, userId?: string): Promise<KunciAiAktif | null> {
  let kueri = supabase
    .from("pengguna_kunci_ai")
    .select("penyedia, model_anthropic, model_openai, anthropic_ciphertext, openai_ciphertext");
  if (userId) kueri = kueri.eq("user_id", userId);
  const { data, error } = await kueri.maybeSingle();

  if (error || !data) return null;
  const baris = data as unknown as BarisKunciDb;
  if (baris.penyedia === "bawaan") return null;

  try {
    if (baris.penyedia === "anthropic" && baris.anthropic_ciphertext) {
      return {
        penyedia: "anthropic",
        apiKey: dekripsiKunci(baris.anthropic_ciphertext),
        model: baris.model_anthropic || null,
      };
    }
    if (baris.penyedia === "openai" && baris.openai_ciphertext) {
      return {
        penyedia: "openai",
        apiKey: dekripsiKunci(baris.openai_ciphertext),
        model: baris.model_openai || null,
      };
    }
  } catch (err) {
    console.error("Gagal mendekripsi kunci API pribadi:", err instanceof Error ? err.message : "galat");
    return null;
  }

  return null;
}
