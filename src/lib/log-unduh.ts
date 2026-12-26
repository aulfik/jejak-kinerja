import type { SupabaseClient } from "@supabase/supabase-js";
import { ambilSemuaHalaman } from "@/lib/paginasi-supabase";

export interface LogBeranda {
  id: string;
  rhk_id: string | null;
  tanggal: string;
  nama_aktivitas: string;
  kuantitas: number | null;
  satuan: string | null;
  dokumen_pendukung: string[] | null;
  link_bukti: string | null;
  is_holiday: boolean;
  menunggu_rhk: boolean;
  diinput_portal_at: string | null;
}

const KOLOM_LOG_BERANDA =
  "id, rhk_id, tanggal, nama_aktivitas, kuantitas, satuan, dokumen_pendukung, link_bukti, is_holiday, menunggu_rhk, diinput_portal_at";

/** Mengambil seluruh log setahun untuk halaman Beranda tanpa terpotong batas 1000 baris PostgREST. */
export async function ambilLogBerandaSetahun(
  supabase: SupabaseClient,
  tahun: number,
): Promise<LogBeranda[]> {
  const { data, error } = await ambilSemuaHalaman<LogBeranda>((dari, sampai) =>
    supabase
      .from("logs")
      .select(KOLOM_LOG_BERANDA)
      .gte("tanggal", `${tahun}-01-01`)
      .lte("tanggal", `${tahun}-12-31`)
      .order("tanggal", { ascending: true })
      .order("id", { ascending: true })
      .range(dari, sampai),
  );
  if (error) {
    console.error("Gagal membaca log tahunan beranda:", error.message);
    return [];
  }
  return data ?? [];
}
