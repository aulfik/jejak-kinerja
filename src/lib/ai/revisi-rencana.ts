import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { KunciAiAktif } from "@/lib/kunci-ai";
import { panggilTerstruktur } from "./klien";
import type { DrafRencana } from "./impor";
import { SkemaRevisiRencana, SYSTEM_REVISI_RENCANA } from "./revisi";
import { gabungRevisiRencana, kekuranganRhk } from "@/lib/rencana";
import { riwayatKeTeks, type PesanRiwayat } from "@/lib/chat-revisi";
import { amanXml } from "@/lib/privasi";

/** Batas teks dokumen sumber yang dikirim ulang ke model saat revisi. */
export const BATAS_SUMBER = 100_000;

/**
 * Minta model mengubah draf Rencana SKP sesuai permintaan, lalu gabungkan perubahannya.
 * Model hanya menulis RHK yang berubah, jadi draf besar tidak perlu disusun ulang utuh.
 */
export async function mintaRevisiRencana(opsi: {
  supabase: SupabaseClient;
  userId: string;
  draf: DrafRencana;
  sumber: string | null;
  permintaan: string;
  riwayat?: PesanRiwayat[];
  permintaanId?: string;
  signal?: AbortSignal;
  effort?: "low" | "high";
  /** Blok <persona> dari teksPersona; tidak dipakai saat impor otomatis. */
  persona?: string;
  /** Keputusan BYOK terikat dari pemeriksaan kredit awal agar bebas TOCTOU. */
  kunciAktifTerikat?: KunciAiAktif | null;
}) {
  // Perilaku kerja dan lampiran tidak diubah lewat chat; dibuang supaya masukan ringkas.
  const { perilaku: _p, lampiran: _l, ...inti } = opsi.draf;
  void _p;
  void _l;
  const teks = [
    ...(opsi.persona ? [opsi.persona] : []),
    `<draf_sekarang>\n${amanXml(JSON.stringify(inti))}\n</draf_sekarang>`,
    opsi.sumber ? `<dokumen>\n${amanXml(opsi.sumber.slice(0, BATAS_SUMBER))}\n</dokumen>` : `<dokumen>(tidak tersedia)</dokumen>`,
    `<percakapan_sebelumnya>\n${riwayatKeTeks(opsi.riwayat ?? [])}\n</percakapan_sebelumnya>`,
    `<permintaan>\n${amanXml(opsi.permintaan)}\n</permintaan>`,
  ].join("\n\n");

  const revisi = await panggilTerstruktur({
    fitur: "impor",
    fiturCatat: "revisi_rencana",
    system: SYSTEM_REVISI_RENCANA,
    konten: [{ type: "text", text: teks }],
    skema: SkemaRevisiRencana,
    supabase: opsi.supabase,
    userId: opsi.userId,
    permintaanId: opsi.permintaanId,
    signal: opsi.signal,
    effort: opsi.effort,
    kunciAktifTerikat: opsi.kunciAktifTerikat,
    maxTokens: 32000,
  });
  const hasil = gabungRevisiRencana(opsi.draf, revisi);
  return { ...hasil, balasan: revisi.balasan };
}

/** Kalimat permintaan otomatis untuk RHK yang belum tersusun. */
export function permintaanLengkapi(draf: DrafRencana): string | null {
  const kurang = kekuranganRhk(draf);
  if (!kurang) return null;
  const ada = draf.rhk.map((r) => `${r.code} ${r.shortTitle || r.title.slice(0, 60)}`).join("; ") || "belum ada";
  return (
    `Lengkapi draf. Dokumen menomori ${draf.hitungan.rhkUtamaDiDokumen} RHK Utama dan ` +
    `${draf.hitungan.rhkTambahanDiDokumen} RHK Tambahan; yang sudah ada di draf: ${ada}. ` +
    `Susun paling banyak 4 RHK berikutnya yang belum ada, masing-masing utuh dengan indikatornya.`
  );
}
