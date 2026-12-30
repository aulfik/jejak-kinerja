import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { konteksTahun } from "@/lib/tahun-server";
import {
  susunMarkdownRealisasi,
  susunRingkasanArsip,
  type ArsipLog,
  type ArsipProfil,
  type ArsipRealisasi,
  type ArsipRencana,
  type ArsipRhk,
  type DataArsipTahunan,
} from "@/lib/arsip";
import { buatArsipTahunanPdf } from "@/lib/arsip-pdf";
import { susunCsvLog, type BarisLogCsv } from "@/lib/csv-log";
import { buatArsipZip } from "@/lib/zip";
import { ambilSlotRateLimit, BATAS_ARSIP } from "@/lib/rate-limit";
import { ambilSemuaHalaman } from "@/lib/paginasi-supabase";

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Harus masuk lebih dulu." }, { status: 401 });

  const slot = ambilSlotRateLimit(BATAS_ARSIP, user.id);
  if (!slot.ok) {
    return NextResponse.json(
      { galat: slot.pesan },
      { status: 429, headers: { "Retry-After": String(slot.retryAfterDetik) } },
    );
  }

  try {
  const { searchParams } = new URL(request.url);
  const tahunParam = searchParams.get("tahun");
  const format = (searchParams.get("format") ?? "pdf").trim().toLowerCase();
  if (format !== "pdf" && format !== "json" && format !== "zip") {
    return NextResponse.json({ galat: "Format harus pdf, json, atau zip." }, { status: 400 });
  }

  const { tahun: tahunDefault, hariIni, rencanaId: rencanaCookie } = await konteksTahun();
  const tahun = tahunParam !== null ? Number(tahunParam) : tahunDefault;
  if (!Number.isInteger(tahun) || tahun < 2000 || tahun > 2100) {
    return NextResponse.json({ galat: "Tahun tidak valid." }, { status: 400 });
  }
  const rencanaIdParam = searchParams.get("rencanaId")?.trim() ?? "";
  const rencanaIdDipakai = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rencanaIdParam)
    ? rencanaIdParam
    : tahun === tahunDefault
      ? rencanaCookie
      : null;

  const [
    { data: profil, error: errProfil },
    { data: rencanaRows, error: errRencana },
    { data: logs, error: errLogs },
    { data: realisasi, error: errRealisasi },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("nama, nip, jabatan, unit_kerja, instansi, folder_drive_utama")
      .eq("id", user.id)
      .maybeSingle(),
    (() => {
      let q = supabase
        .from("rencana_skp")
        .select(
          "tahun, versi, periode_evaluasi, dokumen, rhk(id, code, jenis, short_title, title, indikator, target_deskripsi, default_satuan, link_bukti, urutan)",
        )
        .eq("tahun", tahun)
        .eq("status", "aktif")
        .order("urutan", { referencedTable: "rhk", ascending: true });
      if (rencanaIdDipakai) q = q.eq("id", rencanaIdDipakai);
      else q = q.order("created_at", { ascending: false });
      return q.limit(1);
    })(),
    ambilSemuaHalaman<ArsipLog>((dari, sampai) =>
      supabase
        .from("logs")
        .select("id, tanggal, rhk_id, indikator_teks, nama_aktivitas, deskripsi, kuantitas, satuan, link_bukti, dokumen_pendukung, is_holiday, menunggu_rhk")
        .gte("tanggal", `${tahun}-01-01`)
        .lte("tanggal", `${tahun}-12-31`)
        .order("tanggal", { ascending: true })
        .order("id", { ascending: true })
        .range(dari, sampai),
    ),
    ambilSemuaHalaman<ArsipRealisasi>((dari, sampai) =>
      supabase
        .from("realisasi")
        .select("rhk_id, periode, teks, updated_at")
        .eq("tahun", tahun)
        .order("rhk_id", { ascending: true })
        .order("periode", { ascending: true })
        .range(dari, sampai),
    ),
  ]);

  if (errProfil || errRencana || errLogs || errRealisasi) {
    return NextResponse.json({ galat: "Gagal memuat data arsip tahunan." }, { status: 500 });
  }
  const rencanaRow = (Array.isArray(rencanaRows) ? rencanaRows[0] : rencanaRows) ?? null;

  const dok = (rencanaRow?.dokumen ?? {}) as { periode?: string | null; pejabatPenilai?: { nama?: string | null } | string | null };
  const pejabatNama =
    typeof dok.pejabatPenilai === "string"
      ? dok.pejabatPenilai
      : dok.pejabatPenilai?.nama ?? null;

  const rencana: ArsipRencana | null = rencanaRow
    ? {
        tahun: rencanaRow.tahun,
        versi: rencanaRow.versi,
        periode_evaluasi: rencanaRow.periode_evaluasi,
        periode: dok.periode ?? null,
        pejabat_penilai: pejabatNama,
      }
    : null;

  const rhk = ((rencanaRow?.rhk ?? []) as (ArsipRhk & { urutan?: number })[]).map((r) => {
    const { urutan: _u, ...bersih } = r;
    void _u;
    return bersih;
  });
  const rhkAktifSet = new Set(rhk.map((r) => r.id));
  const realisasiAktif = (realisasi ?? []).filter((r) => rhkAktifSet.has(r.rhk_id));

  const data: DataArsipTahunan = {
    tahun,
    tanggalCetak: hariIni,
    profil: (profil ?? null) as ArsipProfil | null,
    rencana,
    rhk,
    logs: (logs ?? []) as ArsipLog[],
    realisasi: realisasiAktif,
  };

  if (format === "json") {
    const ringkasan = susunRingkasanArsip(data);
    return new NextResponse(JSON.stringify({ ...data, ringkasan }, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="arsip-skp-${tahun}.json"`,
        "Cache-Control": "private, no-store",
      },
    });
  }

  if (format === "zip") {
    const ringkasan = susunRingkasanArsip(data);
    const petaRhk = new Map(data.rhk.map((r) => [r.id, r]));
    const barisCsv: BarisLogCsv[] = data.logs.map((l) => ({
      ...l,
      rhk: l.rhk_id ? (petaRhk.get(l.rhk_id) ?? null) : null,
    }));
    const [pdf, csv, realisasiMd] = await Promise.all([
      buatArsipTahunanPdf(data),
      Promise.resolve(susunCsvLog(barisCsv, data.profil?.folder_drive_utama ?? null)),
      Promise.resolve(susunMarkdownRealisasi(data)),
    ]);
    const jsonCadangan = JSON.stringify({ ...data, ringkasan }, null, 2);
    const catatanTxt = [
      `Arsip Kinerja Jejak Kinerja — Tahun ${tahun}`,
      `Diunduh pada: ${hariIni}`,
      "",
      "Isi berkas:",
      `- arsip-skp-${tahun}.pdf      : Ringkasan Rencana SKP, rekap log per RHK, dan narasi realisasi.`,
      `- log-harian-${tahun}.csv     : Seluruh catatan log harian beserta bukti dukung (UTF-8 BOM untuk Excel).`,
      `- realisasi-${tahun}.md       : Narasi realisasi periodik per RHK dalam format Markdown.`,
      `- rencana-skp-${tahun}.json   : Salinan cadangan data terstruktur lengkap.`,
      "",
      "Jejak Kinerja tidak berafiliasi dengan BKN, KemenPANRB, atau Kemdiktisaintek.",
    ].join("\n");

    const zipBuf = buatArsipZip([
      { nama: `arsip-skp-${tahun}.pdf`, isi: pdf },
      { nama: `log-harian-${tahun}.csv`, isi: csv },
      { nama: `realisasi-${tahun}.md`, isi: realisasiMd },
      { nama: `rencana-skp-${tahun}.json`, isi: jsonCadangan },
      { nama: "README.txt", isi: catatanTxt },
    ]);

    return new NextResponse(new Uint8Array(zipBuf), {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="arsip-skp-${tahun}.zip"`,
        "Cache-Control": "private, no-store",
      },
    });
  }

  const pdf = await buatArsipTahunanPdf(data);
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="arsip-skp-${tahun}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
  } finally {
    slot.lepas();
  }
}
