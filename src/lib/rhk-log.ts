import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { tahunDari } from "@/lib/tahun";

export type HasilRhkLog =
  | { ok: true; rhkId: string | null; menunggu: boolean }
  | { ok: false; galat: string };

/**
 * Tentukan RHK yang sah untuk log bertanggal `tanggal`. RHK harus dari Rencana SKP aktif tahun yang sama.
 * Tanpa RHK: boleh hanya bila Rencana SKP tahun itu belum ada → log disimpan sebagai "menunggu RHK".
 */
export async function tentukanRhkLog(
  supabase: SupabaseClient,
  m: { tanggal: string; rhkId?: string | null; isHoliday: boolean },
): Promise<HasilRhkLog> {
  if (m.isHoliday) return { ok: true, rhkId: null, menunggu: false };
  const tahun = tahunDari(m.tanggal);

  if (m.rhkId) {
    const { data: rhk } = await supabase
      .from("rhk")
      .select("id, code, rencana_skp!inner(status, tahun)")
      .eq("id", m.rhkId)
      .eq("rencana_skp.status", "aktif")
      .maybeSingle();
    if (!rhk) return { ok: false, galat: "RHK tidak ditemukan." };
    const tahunRhk = (rhk.rencana_skp as unknown as { tahun: number }).tahun;
    if (tahunRhk !== tahun) {
      const ada = await adaRencana(supabase, tahun);
      return {
        ok: false,
        galat: ada
          ? `RHK ${rhk.code} milik Rencana SKP ${tahunRhk}, sedangkan tanggal ${m.tanggal} di tahun ${tahun}. Pilih RHK ${tahun}.`
          : `RHK ${rhk.code} milik Rencana SKP ${tahunRhk}, sedangkan tanggal ${m.tanggal} di tahun ${tahun}. Rencana SKP ${tahun} belum ada: kosongkan RHK supaya log disimpan sebagai menunggu RHK.`,
      };
    }
    return { ok: true, rhkId: rhk.id, menunggu: false };
  }

  if (await adaRencana(supabase, tahun)) return { ok: false, galat: "Pilih RHK untuk kegiatan ini." };
  return { ok: true, rhkId: null, menunggu: true };
}

async function adaRencana(supabase: SupabaseClient, tahun: number): Promise<boolean> {
  const { count } = await supabase
    .from("rencana_skp")
    .select("id", { count: "exact", head: true })
    .eq("status", "aktif")
    .eq("tahun", tahun);
  return (count ?? 0) > 0;
}
