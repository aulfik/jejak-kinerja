import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ItemRealisasi, ItemRealisasiBkn } from "@/lib/ai/realisasi";
import type { RhkRingkas } from "@/lib/data";
import { labelPeriode, type PeriodeSemua } from "@/lib/periode";
import type { JenisPortal } from "@/lib/portal";
import { ringkasHitungan } from "@/lib/narasi";
import { amanXml } from "@/lib/privasi";

/**
 * Bahan penyusunan realisasi satu RHK pada satu periode: dipakai tombol "Susun" dan chat perbaikan.
 * Bila RHK tanpa log, item jadi dikembalikan langsung tanpa memanggil model.
 */
export async function siapkanKonteksRealisasi(opsi: {
  supabase: SupabaseClient;
  rencana: { tahun: number; portal?: JenisPortal };
  targetRhk: RhkRingkas;
  periode: PeriodeSemua;
  indikatorKunci?: string;
  mulai: string;
  batasAkhir: string;
  berjalan: boolean;
  hariIni: string;
  userId?: string;
  folderUtama?: string | null;
}): Promise<
  | { jenis: "langsung"; item: ItemRealisasi; itemBkn?: ItemRealisasiBkn; tautanSah: string[] }
  | { jenis: "model"; konteks: string; jumlahLog: number; alasanNonaktif: string | null; tautanSah: string[] }
> {
  const {
    supabase,
    rencana,
    targetRhk,
    periode,
    indikatorKunci = "",
    mulai,
    batasAkhir,
    berjalan,
    hariIni,
    userId,
    folderUtama = null,
  } = opsi;
  const portal: JenisPortal = rencana.portal === "bkn" ? "bkn" : "osdm";
  const label = labelPeriode(periode);
  const periodeAkhir = periode === "Tahunan" || periode === "Final";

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
    indikator_kunci?: string | null;
    periode: string;
    teks: string;
    sumber_data?: string | null;
    umpan_balik_atasan?: string | null;
    umpan_balik_ditindaklanjuti?: boolean | null;
  };

  async function ambilTersimpan() {
    let qLengkap = supabase
      .from("realisasi")
      .select("rhk_id, indikator_kunci, periode, teks, sumber_data, umpan_balik_atasan, umpan_balik_ditindaklanjuti")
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
    .select("id, indikator_terstruktur, target_deskripsi, link_bukti")
    .eq("id", targetRhk.id);
  if (userId) qRhk = qRhk.eq("user_id", userId);

  let qNonaktif = supabase.from("rhk_nonaktif").select("alasan").eq("rhk_id", targetRhk.id).eq("periode", periode);
  if (userId) qNonaktif = qNonaktif.eq("user_id", userId);

  let qBuktiDukung =
    portal === "bkn"
      ? supabase
          .from("bukti_dukung")
          .select("nama, url, log_id, indikator_kunci")
          .eq("rhk_id", targetRhk.id)
          .eq("periode", periode)
          .eq("tahun", rencana.tahun)
      : null;
  if (qBuktiDukung && userId) qBuktiDukung = qBuktiDukung.eq("user_id", userId);

  const [{ data: logs }, tersimpan, { data: terstruktur }, { data: nonaktif }, resBuktiDukung] = await Promise.all([
    qLogs,
    ambilTersimpan(),
    qRhk.maybeSingle(),
    // Tanda "tidak aktif di TW ini" dari dosen (tidak berlaku untuk realisasi Tahunan / Final).
    periodeAkhir ? Promise.resolve({ data: null }) : qNonaktif.maybeSingle(),
    qBuktiDukung ? qBuktiDukung : Promise.resolve({ data: [] as { nama: string; url: string; log_id: string | null; indikator_kunci: string }[] }),
  ]);
  const alasanNonaktif = (nonaktif as { alasan: string } | null)?.alasan ?? null;

  const logRhk = logs ?? [];

  // Kumpulkan seluruh URL sah untuk validasi anti-halusinasi bukti dukung BKN.
  const tautanSet = new Set<string>();
  const tambahUrl = (u: string | null | undefined) => {
    const t = (u ?? "").trim();
    if (t && /^https?:\/\//i.test(t)) tautanSet.add(t);
  };
  for (const l of logRhk) {
    tambahUrl(l.link_bukti);
    for (const d of l.dokumen_pendukung ?? []) {
      const m = d.match(/https?:\/\/[^\s;,)]+/gi);
      if (m) m.forEach(tambahUrl);
    }
  }
  tambahUrl((terstruktur as { link_bukti?: string | null } | null)?.link_bukti ?? targetRhk.link_bukti);
  tambahUrl(folderUtama);
  for (const bd of (resBuktiDukung?.data ?? []) as { url?: string | null }[]) {
    tambahUrl(bd.url);
  }
  const tautanSah = [...tautanSet];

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
    const itemBkn: ItemRealisasiBkn = {
      rhkCode: targetRhk.code,
      indikatorKunci,
      realisasi: alasanNonaktif.slice(0, 45),
      sumberData: "",
      kandidatBuktiDukung: [],
      kondisi: "dikosongkan",
      jejak: itemNonaktif.jejak,
      peringatan: [],
      kekurangan: [],
    };
    return { jenis: "langsung", item: itemNonaktif, itemBkn, tautanSah };
  }

  // Bila tidak ada log pada periode ini, tidak perlu memanggil model (langsung dikosongkan).
  if (logRhk.length === 0) {
    const isAkhir = periode === "TW4" || periode === "Tahunan" || periode === "Final" || periode === "B12";
    const peringatan =
      targetRhk.jenis === "Utama" && !isAkhir
        ? [
            `informatif: RHK Utama ${targetRhk.code} tidak memiliki log pada ${label}. Jika memang tidak dijadwalkan pada periode ini, biarkan kosong atau tandai tidak aktif di Pohon Kinerja.`,
          ]
        : [];
    const kekurangan =
      targetRhk.jenis === "Utama" && isAkhir
        ? [`RHK Utama ${targetRhk.code} belum memiliki log di periode ini`]
        : [];
    const itemKosong: ItemRealisasi = {
      rhkCode: targetRhk.code,
      narasi: "",
      kondisi: "dikosongkan",
      jejak: "Tidak ada log pada periode ini",
      peringatan,
      kekurangan,
    };
    const itemBkn: ItemRealisasiBkn = {
      rhkCode: targetRhk.code,
      indikatorKunci,
      realisasi: "",
      sumberData: "",
      kandidatBuktiDukung: [],
      kondisi: "dikosongkan",
      jejak: itemKosong.jejak,
      peringatan,
      kekurangan,
    };
    return { jenis: "langsung", item: itemKosong, itemBkn, tautanSah };
  }

  const lain = (tersimpan ?? []).filter(
    (t) =>
      (t.periode !== periode || (portal === "bkn" && (t.indikator_kunci ?? "") !== indikatorKunci)) &&
      t.teks.trim(),
  );
  const tersimpanIni = (tersimpan ?? []).find(
    (t) =>
      t.periode === periode &&
      (portal !== "bkn" || (t.indikator_kunci ?? "") === indikatorKunci) &&
      t.teks.trim(),
  );

  const detailRhk = [
    `<rhk code="${targetRhk.code}" jenis="${targetRhk.jenis}">`,
    `Judul: ${targetRhk.title}`,
    `Target: ${terstruktur?.target_deskripsi ?? "-"}`,
    `Indikator terstruktur: ${JSON.stringify(terstruktur?.indikator_terstruktur ?? targetRhk.indikator)}`,
    `Ringkasan hitungan (dihitung server): ${ringkasHitungan(logRhk)}`,
    `Log (${logRhk.length}):`,
    ...logRhk.map((l) => {
      const bukti = [
        ...new Set(
          [...(l.dokumen_pendukung ?? []), ...(l.link_bukti ? [l.link_bukti] : [])]
            .map((s) => s.trim())
            .filter(Boolean),
        ),
      ];
      const ind = l.indikator_teks ? ` | output SKP: ${l.indikator_teks}` : "";
      return amanXml(
        `- ${l.id} | ${l.tanggal} | ${l.nama_aktivitas}${ind} | ${l.deskripsi} | ${l.kuantitas ?? "-"} ${l.satuan ?? ""} | bukti: ${bukti.join("; ") || "-"}`,
      );
    }),
    ...(portal === "bkn"
      ? [
          `Tautan sah untuk kandidatBuktiDukung: ${tautanSah.length ? tautanSah.join(" | ") : "-"}`,
        ]
      : []),
    `Realisasi tersimpan di periode lain: ${lain.length ? amanXml(lain.map((t) => `[${t.periode}] ${t.teks}`).join(" || ")) : "-"}`,
    `Realisasi tersimpan periode ini (pembanding saja, bukan sumber): ${tersimpanIni ? amanXml(tersimpanIni.teks) : "-"}`,
    ...(tersimpanIni?.umpan_balik_atasan?.trim() && !tersimpanIni.umpan_balik_ditindaklanjuti
      ? [`Umpan balik atasan (perlu ditindaklanjuti): ${amanXml(tersimpanIni.umpan_balik_atasan)}`]
      : []),
    `</rhk>`,
  ].join("\n");

  const konteks = [
    ...(portal === "bkn"
      ? [
          `<portal>bkn</portal>`,
          `<indikator_kunci>${amanXml(indikatorKunci)}</indikator_kunci>`,
          `<aturan_bkn>Isi realisasi satu baris maksimal 45 karakter tanpa kata "berdasarkan"; sumberData maksimal 255 karakter; kandidatBuktiDukung hanya boleh memakai URL persis dari daftar tautan sah.</aturan_bkn>`,
        ]
      : []),
    `<periode kunci="${periode}" label="${label}" jenis="${periodeAkhir ? "realisasi akhir" : "realisasi progres"}" status="${berjalan ? "berjalan (sementara)" : "selesai"}">`,
    `Rentang: ${mulai} s.d. ${batasAkhir}`,
    `</periode>`,
    `<hari_ini>${hariIni}</hari_ini>`,
    `<tahun>${rencana.tahun}</tahun>`,
    detailRhk,
  ].join("\n");

  return { jenis: "model", konteks, jumlahLog: logRhk.length, alasanNonaktif, tautanSah };
}
