import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { rapikanOnboarding, susunDaftarMulai, type LangkahMulai } from "@/lib/onboarding";

/** Data daftar periksa Beranda (semua tahun). null bila selesai atau disembunyikan. */
export async function ambilDaftarMulai(
  supabase: SupabaseClient,
  adaRencana: boolean,
  onboardingAwal?: unknown,
): Promise<LangkahMulai[] | null> {
  let onboarding = onboardingAwal;
  if (onboarding === undefined) {
    const { data: profil } = await supabase.from("profiles").select("onboarding").maybeSingle();
    onboarding = profil?.onboarding;
  }
  const status = rapikanOnboarding(onboarding);
  if (status.daftar_tutup) return null;

  const [{ count: jumlahLog }, { count: diPortal }, { count: realisasi }] = await Promise.all([
    supabase.from("logs").select("id", { count: "exact", head: true }).eq("is_holiday", false),
    supabase.from("logs").select("id", { count: "exact", head: true }).not("diinput_portal_at", "is", null),
    supabase.from("realisasi").select("id", { count: "exact", head: true }).neq("teks", ""),
  ]);
  return susunDaftarMulai({
    adaRencana,
    jumlahLog: jumlahLog ?? 0,
    pernahSalin: !!status.salin || (diPortal ?? 0) > 0,
    adaRealisasi: (realisasi ?? 0) > 0,
    status,
  });
}
