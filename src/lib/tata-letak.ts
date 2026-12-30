/**
 * Cookie pilihan lebar halaman ("penuh" | "boxed"). Dibaca layout server supaya render pertama sudah benar;
 * konstanta ini di luar berkas "use client" karena ekspor berkas klien menjadi referensi di server.
 */
export const COOKIE_LEBAR = "skp_lebar";

/** Cookie tahun SKP yang sedang dibuka (mis. "2026"). Lihat src/lib/tahun.ts. */
export const COOKIE_TAHUN = "skp_tahun";

/** Cookie ID Rencana SKP aktif saat satu tahun memiliki lebih dari satu SKP (multi-portal). */
export const COOKIE_RENCANA = "skp_rencana";

export type ModeLebar = "penuh" | "boxed";

export const PILIHAN_LEBAR: readonly ModeLebar[] = ["penuh", "boxed"];

export const LABEL_LEBAR: Record<ModeLebar, string> = {
  penuh: "Layar Penuh",
  boxed: "Boxed",
};

/** Baca mode lebar halaman dari string document.cookie dengan fallback aman. */
export function bacaLebarCookie(cookieStr: string, bawaan: ModeLebar = "penuh"): ModeLebar {
  const m = cookieStr.match(new RegExp(`(?:^|;\\s*)${COOKIE_LEBAR}=([^;]+)`));
  const v = m ? decodeURIComponent(m[1]).trim() : "";
  if (v === "penuh" || v === "boxed") return v;
  return bawaan;
}
