import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { serverSupabase } from "@/lib/sesi-server";
import { hariIniJakarta } from "@/lib/periode";
import { COOKIE_TAHUN } from "@/lib/tata-letak";
import { pilihTahun, type KonteksTahun } from "@/lib/tahun";

/** Tahun SKP yang sedang dibuka untuk permintaan ini (sekali per render; layout dan halaman berbagi hasil). */
export const konteksTahun = cache(async (): Promise<KonteksTahun & { hariIni: string }> => {
  const supabase = await serverSupabase();
  const [toko, { data }] = await Promise.all([
    cookies(),
    supabase.from("rencana_skp").select("tahun").eq("status", "aktif"),
  ]);
  const hariIni = hariIniJakarta();
  return {
    ...pilihTahun({
      cookie: toko.get(COOKIE_TAHUN)?.value,
      denganRencana: (data ?? []).map((r) => r.tahun as number),
      hariIni,
    }),
    hariIni,
  };
});
