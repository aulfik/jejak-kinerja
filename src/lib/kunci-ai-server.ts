import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { serviceSupabase } from "@/lib/supabase/service";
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
  kustom_base_url: string | null;
  model_kustom: string | null;
  kustom_ciphertext: string | null;
  kustom_hint: string | null;
}

const BAWAAN_RINGKAS: RingkasanKunciAi = {
  penyedia: "bawaan",
  modelAnthropic: "",
  modelOpenai: "",
  adaAnthropic: false,
  hintAnthropic: null,
  adaOpenai: false,
  hintOpenai: null,
  kustomBaseUrl: "",
  modelKustom: "",
  adaKustom: false,
  hintKustom: null,
};

/** Ringkasan aman untuk UI/API tanpa pernah mengirim plaintext maupun ciphertext ke klien. */
export async function ambilRingkasanKunciAi(supabase: SupabaseClient): Promise<RingkasanKunciAi> {
  const { data, error } = await supabase
    .from("pengguna_kunci_ai")
    .select(
      "penyedia, model_anthropic, model_openai, anthropic_hint, openai_hint, kustom_base_url, model_kustom, kustom_hint",
    )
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
    kustomBaseUrl: (data.kustom_base_url as string | null) ?? "",
    modelKustom: (data.model_kustom as string | null) ?? "",
    adaKustom: Boolean(data.kustom_hint),
    hintKustom: (data.kustom_hint as string | null) ?? null,
  };
}

/** Mengambil kunci API pribadi yang aktif & terdekripsi hanya di server saat pemanggilan AI. */
export async function ambilKunciAiAktif(supabase: SupabaseClient, userId?: string): Promise<KunciAiAktif | null> {
  let uid = userId;
  if (!uid) {
    const {
      data: { user },
    } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
    uid = user?.id;
  }
  const klien = serviceSupabase() ?? supabase;
  let kueri = klien
    .from("pengguna_kunci_ai")
    .select(
      "penyedia, model_anthropic, model_openai, anthropic_ciphertext, openai_ciphertext, kustom_base_url, model_kustom, kustom_ciphertext",
    );
  if (uid) kueri = kueri.eq("user_id", uid);
  const { data, error } = await kueri.maybeSingle();

  if (error || !data) return null;
  const baris = data as unknown as BarisKunciDb;
  if (baris.penyedia === "bawaan") return null;

  const aadPengguna = uid ? `pengguna_kunci_ai:${uid}` : undefined;
  try {
    if (baris.penyedia === "anthropic" && baris.anthropic_ciphertext) {
      return {
        penyedia: "anthropic",
        apiKey: dekripsiKunci(baris.anthropic_ciphertext, aadPengguna),
        model: baris.model_anthropic || null,
      };
    }
    if (baris.penyedia === "openai" && baris.openai_ciphertext) {
      return {
        penyedia: "openai",
        apiKey: dekripsiKunci(baris.openai_ciphertext, aadPengguna),
        model: baris.model_openai || null,
      };
    }
    if (baris.penyedia === "openai_kompatibel" && baris.kustom_ciphertext && baris.kustom_base_url) {
      return {
        penyedia: "openai_kompatibel",
        apiKey: dekripsiKunci(baris.kustom_ciphertext, aadPengguna),
        model: baris.model_kustom || null,
        baseUrl: baris.kustom_base_url,
      };
    }
  } catch (err) {
    console.error("Gagal mendekripsi kunci API pribadi:", err instanceof Error ? err.message : "galat");
    return null;
  }

  return null;
}
