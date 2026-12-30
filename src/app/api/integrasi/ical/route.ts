import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { buatKontenIcal } from "@/lib/ical";
import { PERIODE_SEMUA, rentangPeriode, hariIniJakarta, type PeriodeSemua } from "@/lib/periode";
import { tahunDari } from "@/lib/tahun";
import { ambilHariLiburRentang } from "@/lib/libur-server";
import { ambilSemuaHalaman } from "@/lib/paginasi-supabase";
import type { HariLibur } from "@/lib/kalender";

const PERIODE_RENTANG = PERIODE_SEMUA.filter((p) => p !== "Tahunan" && p !== "Final") as Exclude<
  PeriodeSemua,
  "Tahunan" | "Final"
>[];

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const q = new URL(request.url).searchParams;
  const tahunRaw = q.get("tahun");
  const tahunNum = tahunRaw ? Number(tahunRaw) : tahunDari(hariIniJakarta());
  if (!Number.isInteger(tahunNum) || tahunNum < 2020 || tahunNum > 2100) {
    return NextResponse.json({ galat: "Tahun tidak valid." }, { status: 400 });
  }

  const periodeParam = q.get("periode") ?? "semua";
  const tw = PERIODE_RENTANG.find((p) => p === periodeParam) ?? null;
  if (periodeParam !== "semua" && periodeParam !== "Tahunan" && periodeParam !== "Final" && !tw) {
    return NextResponse.json({ galat: "Periode tidak valid." }, { status: 400 });
  }

  const sertakanLibur = q.get("libur") !== "0";
  const rentang = tw
    ? rentangPeriode(tw, tahunNum)
    : { mulai: `${tahunNum}-01-01`, akhir: `${tahunNum}-12-31` };

  const [{ data: logs, error: errLogs }, { data: rhkList, error: errRhk }, liburList] = await Promise.all([
    ambilSemuaHalaman<Record<string, unknown>>((dari, sampai) =>
      supabase
        .from("logs")
        .select("id, tanggal, nama_aktivitas, kuantitas, satuan, rhk_id, is_holiday")
        .gte("tanggal", rentang.mulai)
        .lte("tanggal", rentang.akhir)
        .order("tanggal", { ascending: true })
        .order("id", { ascending: true })
        .range(dari, sampai),
    ),
    ambilSemuaHalaman<Record<string, unknown>>((dari, sampai) =>
      supabase
        .from("rhk")
        .select("id, code, short_title, title")
        .order("id", { ascending: true })
        .range(dari, sampai),
    ),
    sertakanLibur
      ? ambilHariLiburRentang(supabase, rentang.mulai, rentang.akhir)
      : Promise.resolve([] as HariLibur[]),
  ]);
  if (errLogs || errRhk) {
    return NextResponse.json({ galat: "Gagal memuat data kalender." }, { status: 500 });
  }

  const rhkMap = new Map(
    (rhkList ?? []).map((r) => [r.id as string, { code: r.code as string, title: (r.short_title || r.title) as string }]),
  );

  const isi = buatKontenIcal({
    tahun: tahunNum,
    namaKalender: tw ? `Jejak Kinerja ${tw} ${tahunNum}` : `Jejak Kinerja SKP ${tahunNum}`,
    logs: (logs ?? []).map((l) => {
      const r = l.rhk_id ? rhkMap.get(l.rhk_id as string) : undefined;
      return {
        id: l.id as string,
        tanggal: l.tanggal as string,
        nama_aktivitas: l.nama_aktivitas as string,
        volume: (l.kuantitas as number | null) ?? null,
        satuan: (l.satuan as string | null) ?? null,
        rhk_code: r?.code ?? null,
        rhk_title: r?.title ?? null,
        is_holiday: Boolean(l.is_holiday),
      };
    }),
    libur: (liburList ?? []) as HariLibur[],
  });

  const suffix = tw ? `-${tw}` : "";
  return new NextResponse(isi, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="jejak-kinerja-${tahunNum}${suffix}.ics"`,
      "Cache-Control": "private, no-store",
    },
  });
}
