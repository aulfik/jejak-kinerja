import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { blokPersona, gabungPersona, type IsianPersona, type Persona } from "@/lib/persona";
import { bacaIsian } from "@/lib/persona-skema";

/** Isian admin dan pengguna, belum digabung (untuk halaman Pengaturan). */
export async function ambilIsianPersona(
  supabase: SupabaseClient,
  userId: string,
): Promise<{ admin: IsianPersona; pengguna: IsianPersona }> {
  const [{ data: bawaan }, { data: profil }] = await Promise.all([
    supabase.from("pengaturan_aplikasi").select("nilai").eq("kunci", "persona_bawaan").maybeSingle(),
    supabase.from("profiles").select("persona").eq("id", userId).maybeSingle(),
  ]);
  return { admin: bacaIsian(bawaan?.nilai), pengguna: bacaIsian(profil?.persona) };
}

export async function ambilPersona(supabase: SupabaseClient, userId: string): Promise<Persona> {
  const { admin, pengguna } = await ambilIsianPersona(supabase, userId);
  return gabungPersona(admin, pengguna);
}

/** Blok <persona> siap tempel di awal konten pesan. Gagal baca → persona bawaan, chat tetap jalan. */
export async function teksPersona(supabase: SupabaseClient, userId: string): Promise<string> {
  try {
    return blokPersona(await ambilPersona(supabase, userId));
  } catch {
    return blokPersona(gabungPersona(bacaIsian(null), bacaIsian(null)));
  }
}
