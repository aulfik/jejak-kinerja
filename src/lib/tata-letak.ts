/**
 * Cookie pilihan lebar halaman ("penuh" | "boxed"). Dibaca layout server supaya render pertama sudah benar;
 * konstanta ini di luar berkas "use client" karena ekspor berkas klien menjadi referensi di server.
 */
export const COOKIE_LEBAR = "skp_lebar";

/** Cookie tahun SKP yang sedang dibuka (mis. "2026"). Lihat src/lib/tahun.ts. */
export const COOKIE_TAHUN = "skp_tahun";
