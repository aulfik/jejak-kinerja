import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { PERIODE_SEMUA, rentangPeriode, type PeriodeSemua } from "@/lib/periode";
import { konteksTahun } from "@/lib/tahun-server";
import type { ArsipBuktiDukung, ArsipRealisasi, ArsipRencanaAksi } from "@/lib/arsip";
import { susunCsvLog, type BarisLogCsv } from "@/lib/csv-log";
import { ambilSemuaHalaman } from "@/lib/paginasi-supabase";

const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
  const rencanaIdParam = searchParams.get("rencanaId")?.trim() ?? "";

  let tahun = tahunParam && /^\d{4}$/.test(tahunParam.trim()) ? Number(tahunParam.trim()) : NaN;
  if (tahunParam !== null && (!Number.isInteger(tahun) || tahun < 2000 || tahun > 2100)) {
    return Response.json({ galat: "Tahun tidak valid." }, { status: 400 });
  }
  const ctx = await konteksTahun();
  if (isNaN(tahun)) tahun = ctx.tahun;

  const rencanaIdDipakai = POLA_UUID.test(rencanaIdParam)
    ? rencanaIdParam
    : tahun === ctx.tahun
      ? ctx.rencanaId
      : null;

  const periodeValid =
    twParam && (PERIODE_SEMUA as readonly string[]).includes(twParam)
      ? (twParam as PeriodeSemua)
      : null;

  const rentang = periodeValid
    ? rentangPeriode(periodeValid, tahun)
    : { mulai: `${tahun}-01-01`, akhir: `${tahun}-12-31` };

  const [{ data: logs, error }, { data: profil }, { data: rencanaRows }] = await Promise.all([
    ambilSemuaHalaman<Record<string, unknown>>((dari, sampai) =>
      supabase
        .from("logs")
        .select(
          `
          id,
          tanggal,
          rhk_id,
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
    (() => {
      let q = supabase
        .from("rencana_skp")
        .select("id, portal, periode_evaluasi, rhk(id)")
        .eq("tahun", tahun)
        .eq("status", "aktif");
      if (rencanaIdDipakai) q = q.eq("id", rencanaIdDipakai);
      else q = q.order("created_at", { ascending: false });
      return q.limit(1);
    })(),
  ]);
  if (error) {
    console.error("Gagal mengekspor log:", error.message);
    return Response.json({ galat: "Gagal mengekspor log." }, { status: 500 });
  }

  const rencanaRow = (Array.isArray(rencanaRows) ? rencanaRows[0] : rencanaRows) as
    | { id: string; portal?: string | null; periode_evaluasi?: string | null; rhk?: { id: string }[] | null }
    | null;
  let opsiLampiran: Parameters<typeof susunCsvLog>[2] = undefined;

  if (rencanaRow?.portal === "bkn") {
    const rhkIds = (rencanaRow.rhk ?? []).map((r) => r.id);
    if (rhkIds.length > 0) {
      const [resRa, resBd, resRe] = await Promise.all([
        supabase
          .from("rencana_aksi")
          .select("rhk_id, indikator_kunci, periode, tahun, urutan, deskripsi, target, is_trajectory, target_angka, target_satuan")
          .in("rhk_id", rhkIds)
          .eq("tahun", tahun)
          .order("urutan", { ascending: true }),
        supabase
          .from("bukti_dukung")
          .select("rhk_id, indikator_kunci, periode, tahun, nama, url")
          .in("rhk_id", rhkIds)
          .eq("tahun", tahun),
        supabase
          .from("realisasi")
          .select("rhk_id, indikator_kunci, periode, teks, sumber_data, updated_at")
          .in("rhk_id", rhkIds)
          .eq("tahun", tahun),
      ]);
      opsiLampiran = {
        lampiranBkn: {
          periodeEvaluasi: rencanaRow.periode_evaluasi ?? null,
          rencanaAksi: (resRa.data ?? []) as ArsipRencanaAksi[],
          buktiDukung: (resBd.data ?? []) as ArsipBuktiDukung[],
          realisasi: (resRe.data ?? []) as ArsipRealisasi[],
        },
      };
    } else {
      opsiLampiran = {
        lampiranBkn: {
          periodeEvaluasi: rencanaRow.periode_evaluasi ?? null,
          rencanaAksi: [],
          buktiDukung: [],
          realisasi: [],
        },
      };
    }
  }

  const folderUtama = profil?.folder_drive_utama ?? null;
  const buffer = susunCsvLog((logs ?? []) as unknown as BarisLogCsv[], folderUtama, opsiLampiran);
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
