import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { teksPersona } from "@/lib/persona-server";
import { susunBlokIngatan, type Ingatan } from "@/lib/ingatan";
import { hariIniJakarta } from "@/lib/periode";

export async function ambilIngatan(supabase: SupabaseClient, userId: string): Promise<Ingatan[]> {
  const { data } = await supabase
    .from("ingatan")
    .select("id, jenis, isi, sumber, skill, aktif, berlaku_sampai, updated_at")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });
  return (data ?? []) as Ingatan[];
}

/**
 * Blok per pengguna di awal pesan: <persona> (gaya bicara) lalu <ingatan> (fakta dan kebiasaan).
 * Gagal membaca → chat tetap jalan tanpa blok yang gagal.
 */
export async function konteksPengguna(
  supabase: SupabaseClient,
  userId: string,
  skill: string,
  opsi: { persona?: boolean } = {},
): Promise<{ teks: string; ingatan: Ingatan[] }> {
  const [persona, ingatan] = await Promise.all([
    opsi.persona === false ? Promise.resolve("") : teksPersona(supabase, userId),
    ambilIngatan(supabase, userId).catch(() => [] as Ingatan[]),
  ]);
  return {
    teks: [persona, susunBlokIngatan(ingatan, skill, hariIniJakarta())].filter(Boolean).join("\n"),
    ingatan,
  };
}
