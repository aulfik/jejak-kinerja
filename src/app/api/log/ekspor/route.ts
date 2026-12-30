import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { PERIODE_SEMUA, rentangPeriode, type PeriodeSemua } from "@/lib/periode";
import { konteksTahun } from "@/lib/tahun-server";
import { susunCsvLog, type BarisLogCsv } from "@/lib/csv-log";
import { ambilSemuaHalaman } from "@/lib/paginasi-supabase";

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return Response.json({ galat: "Harus masuk lebih dulu." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const twParam = (searchParams.get("periode") ?? searchParams.get("tw"))?.trim().toUpperCase();
  const tahunParam = searchParams.get("tahun");

  let tahun = tahunParam && /^\d{4}$/.test(tahunParam.trim()) ? Number(tahunParam.trim()) : NaN;
  if (tahunParam !== null && (!Number.isInteger(tahun) || tahun < 2000 || tahun > 2100)) {
    return Response.json({ galat: "Tahun tidak valid." }, { status: 400 });
  }
  if (isNaN(tahun)) tahun = (await konteksTahun()).tahun;

  const periodeValid =
    twParam && (PERIODE_SEMUA as readonly string[]).includes(twParam)
      ? (twParam as PeriodeSemua)
      : null;

  const rentang = periodeValid
    ? rentangPeriode(periodeValid, tahun)
    : { mulai: `${tahun}-01-01`, akhir: `${tahun}-12-31` };

  const [{ data: logs, error }, { data: profil }] = await Promise.all([
    ambilSemuaHalaman<Record<string, unknown>>((dari, sampai) =>
      supabase
        .from("logs")
        .select(
          `
          id,
          tanggal,
          indikator_teks,
          nama_aktivitas,
          deskripsi,
          kuantitas,
          satuan,
          link_bukti,
          dokumen_pendukung,
          is_holiday,
          rhk (
            code,
            short_title,
            title,
            link_bukti
          )
        `,
        )
        .gte("tanggal", rentang.mulai)
        .lte("tanggal", rentang.akhir)
        .order("tanggal", { ascending: true })
        .order("id", { ascending: true })
        .range(dari, sampai),
    ),
    supabase.from("profiles").select("folder_drive_utama").maybeSingle(),
  ]);
  if (error) {
    console.error("Gagal mengekspor log:", error.message);
    return Response.json({ galat: "Gagal mengekspor log." }, { status: 500 });
  }
  const folderUtama = profil?.folder_drive_utama ?? null;
  const buffer = susunCsvLog((logs ?? []) as unknown as BarisLogCsv[], folderUtama);
  const filename = `log-kinerja-${periodeValid ? periodeValid.toLowerCase() : "semua"}-${tahun}.csv`;

  return new Response(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
