import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ItemRealisasi } from "@/lib/ai/realisasi";
import type { RhkRingkas } from "@/lib/data";
import { LABEL_PERIODE, type Periode } from "@/lib/periode";
import { ringkasHitungan } from "@/lib/narasi";
import { amanXml } from "@/lib/privasi";

/**
 * Bahan penyusunan realisasi satu RHK pada satu periode: dipakai tombol "Susun" dan chat perbaikan.
 * Bila RHK tanpa log, item jadi dikembalikan langsung tanpa memanggil model.
 */
export async function siapkanKonteksRealisasi(opsi: {
  supabase: SupabaseClient;
  rencana: { tahun: number };
  targetRhk: RhkRingkas;
  periode: Periode;
  mulai: string;
  batasAkhir: string;
  berjalan: boolean;
  hariIni: string;
  userId?: string;
}): Promise<
  | { jenis: "langsung"; item: ItemRealisasi }
  | { jenis: "model"; konteks: string; jumlahLog: number; alasanNonaktif: string | null }
> {
  const { supabase, rencana, targetRhk, periode, mulai, batasAkhir, berjalan, hariIni, userId } = opsi;
  let qLogs = supabase
    .from("logs")
    .select("id, tanggal, rhk_id, indikator_teks, nama_aktivitas, deskripsi, kuantitas, satuan, dokumen_pendukung, link_bukti")
    .eq("rhk_id", targetRhk.id)
    .eq("is_holiday", false)
    .gte("tanggal", mulai)
    .lte("tanggal", batasAkhir)
    .order("tanggal");
  if (userId) qLogs = qLogs.eq("user_id", userId);

  type BarisRealisasiKonteks = {
    rhk_id: string;
    periode: string;
    teks: string;
    umpan_balik_atasan?: string | null;
    umpan_balik_ditindaklanjuti?: boolean | null;
  };

  async function ambilTersimpan() {
    let qLengkap = supabase
      .from("realisasi")
      .select("rhk_id, periode, teks, umpan_balik_atasan, umpan_balik_ditindaklanjuti")
      .eq("rhk_id", targetRhk.id)
      .eq("tahun", rencana.tahun);
    if (userId) qLengkap = qLengkap.eq("user_id", userId);
    const res = await qLengkap;
    if (res.error?.code === "42703") {
      let qDasar = supabase
        .from("realisasi")
        .select("rhk_id, periode, teks")
        .eq("rhk_id", targetRhk.id)
        .eq("tahun", rencana.tahun);
      if (userId) qDasar = qDasar.eq("user_id", userId);
      const fallback = await qDasar;
      return (fallback.data ?? []) as BarisRealisasiKonteks[];
    }
    return (res.data ?? []) as BarisRealisasiKonteks[];
  }

  let qRhk = supabase
    .from("rhk")
    .select("id, indikator_terstruktur, target_deskripsi")
    .eq("id", targetRhk.id);
  if (userId) qRhk = qRhk.eq("user_id", userId);

  let qNonaktif = supabase.from("rhk_nonaktif").select("alasan").eq("rhk_id", targetRhk.id).eq("periode", periode);
  if (userId) qNonaktif = qNonaktif.eq("user_id", userId);

  const [{ data: logs }, tersimpan, { data: terstruktur }, { data: nonaktif }] = await Promise.all([
    qLogs,
    ambilTersimpan(),
    qRhk.maybeSingle(),
    // Tanda "tidak aktif di TW ini" dari dosen (tidak berlaku untuk realisasi Tahunan).
    periode === "Tahunan" ? Promise.resolve({ data: null }) : qNonaktif.maybeSingle(),
  ]);
  const alasanNonaktif = (nonaktif as { alasan: string } | null)?.alasan ?? null;

  const logRhk = logs ?? [];

  // RHK ditandai tidak aktif dan memang tanpa log: alasan dosen dipakai apa adanya, bukan kekurangan.
  if (logRhk.length === 0 && alasanNonaktif) {
    const itemNonaktif: ItemRealisasi = {
      rhkCode: targetRhk.code,
      narasi: alasanNonaktif,
      kondisi: "dikosongkan",
      jejak: "Ditandai tidak aktif oleh dosen pada periode ini",
      peringatan: [],
      kekurangan: [],
    };
    return { jenis: "langsung", item: itemNonaktif };
  }

  // Bila tidak ada log pada periode ini, tidak perlu memanggil model (langsung dikosongkan).
  if (logRhk.length === 0) {
    const periodeAkhir = periode === "TW4" || periode === "Tahunan";
    const itemKosong: ItemRealisasi = {
      rhkCode: targetRhk.code,
      narasi: "",
      kondisi: "dikosongkan",
      jejak: "Tidak ada log pada periode ini",
      peringatan:
        targetRhk.jenis === "Utama" && !periodeAkhir
          ? [
              `informatif: RHK Utama ${targetRhk.code} tidak memiliki log pada ${LABEL_PERIODE[periode]}. Jika memang tidak dijadwalkan pada periode ini, biarkan kosong atau tandai tidak aktif di Pohon Kinerja.`,
            ]
          : [],
      kekurangan:
        targetRhk.jenis === "Utama" && periodeAkhir
          ? [`RHK Utama ${targetRhk.code} belum memiliki log di periode ini`]
          : [],
    };
    return { jenis: "langsung", item: itemKosong };
  }

  const lain = (tersimpan ?? []).filter((t) => t.periode !== periode && t.teks.trim());
  const tersimpanIni = (tersimpan ?? []).find((t) => t.periode === periode && t.teks.trim());

  const detailRhk = [
    `<rhk code="${targetRhk.code}" jenis="${targetRhk.jenis}">`,
    `Judul: ${targetRhk.title}`,
    `Target: ${terstruktur?.target_deskripsi ?? "-"}`,
    `Indikator terstruktur: ${JSON.stringify(terstruktur?.indikator_terstruktur ?? targetRhk.indikator)}`,
    `Ringkasan hitungan (dihitung server): ${ringkasHitungan(logRhk)}`,
    `Log (${logRhk.length}):`,
    ...logRhk.map((l) => {
      const bukti = [...new Set([...(l.dokumen_pendukung ?? []), ...(l.link_bukti ? [l.link_bukti] : [])].map((s) => s.trim()).filter(Boolean))];
      const ind = l.indikator_teks ? ` | output SKP: ${l.indikator_teks}` : "";
      return amanXml(
        `- ${l.id} | ${l.tanggal} | ${l.nama_aktivitas}${ind} | ${l.deskripsi} | ${l.kuantitas ?? "-"} ${l.satuan ?? ""} | bukti: ${bukti.join("; ") || "-"}`,
      );
    }),
    `Realisasi tersimpan di periode lain: ${lain.length ? amanXml(lain.map((t) => `[${t.periode}] ${t.teks}`).join(" || ")) : "-"}`,
    `Realisasi tersimpan periode ini (pembanding saja, bukan sumber): ${tersimpanIni ? amanXml(tersimpanIni.teks) : "-"}`,
    ...(tersimpanIni?.umpan_balik_atasan?.trim() && !tersimpanIni.umpan_balik_ditindaklanjuti
      ? [`Umpan balik atasan (perlu ditindaklanjuti): ${amanXml(tersimpanIni.umpan_balik_atasan)}`]
      : []),
    `</rhk>`,
  ].join("\n");

  const konteks = [
    `<periode kunci="${periode}" label="${LABEL_PERIODE[periode]}" jenis="${periode === "Tahunan" ? "realisasi akhir" : "realisasi progres"}" status="${berjalan ? "berjalan (sementara)" : "selesai"}">`,
    `Rentang: ${mulai} s.d. ${batasAkhir}`,
    `</periode>`,
    `<hari_ini>${hariIni}</hari_ini>`,
    `<tahun>${rencana.tahun}</tahun>`,
    detailRhk,
  ].join("\n");

  return { jenis: "model", konteks, jumlahLog: logRhk.length, alasanNonaktif };
}
