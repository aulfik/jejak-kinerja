import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { teksPersona } from "@/lib/persona-server";
import { susunBlokIngatan, type Ingatan } from "@/lib/ingatan";
import { susunBlokProfilPeran, type ProfilPeranInput } from "@/lib/peran-pengguna";
import { hariIniJakarta } from "@/lib/periode";

export async function ambilIngatan(supabase: SupabaseClient, userId: string): Promise<Ingatan[]> {
  const { data } = await supabase
    .from("ingatan")
    .select("id, jenis, isi, sumber, skill, aktif, berlaku_sampai, updated_at")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });
  return (data ?? []) as Ingatan[];
}

async function ambilProfilPeran(supabase: SupabaseClient, userId: string): Promise<ProfilPeranInput | null> {
  const { data } = await supabase
    .from("profiles")
    .select("jabatan, unit_kerja, instansi")
    .eq("id", userId)
    .maybeSingle();
  return (data as ProfilPeranInput | null) ?? null;
}

/**
 * Blok per pengguna di awal pesan: <persona>, <profil_peran>, lalu <ingatan>.
 * Gagal membaca → chat tetap jalan tanpa blok yang gagal.
 */
export async function konteksPengguna(
  supabase: SupabaseClient,
  userId: string,
  skill: string,
  opsi: { persona?: boolean } = {},
): Promise<{ teks: string; ingatan: Ingatan[] }> {
  const [persona, profilPeran, ingatan] = await Promise.all([
    opsi.persona === false ? Promise.resolve("") : teksPersona(supabase, userId),
    ambilProfilPeran(supabase, userId).catch(() => null),
    ambilIngatan(supabase, userId).catch(() => [] as Ingatan[]),
  ]);
  return {
    teks: [
      persona,
      susunBlokProfilPeran(profilPeran),
      susunBlokIngatan(ingatan, skill, hariIniJakarta()),
    ]
      .filter(Boolean)
      .join("\n"),
    ingatan,
  };
}
