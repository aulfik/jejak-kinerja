import Link from "next/link";
import { CalendarClock } from "lucide-react";
import {
  pesanBannerMingguKosong,
  tanggalSingkat,
  type RingkasanMingguIni,
} from "@/lib/kalender";

export interface BannerHariKosongProps {
  ringkasan: RingkasanMingguIni;
  kosongBulanIni?: number;
  tampilkanTautanKalender?: boolean;
}

export function BannerHariKosong({
  ringkasan,
  kosongBulanIni,
  tampilkanTautanKalender = true,
}: BannerHariKosongProps) {
  const judul = pesanBannerMingguKosong(ringkasan.kosong);
  if (!judul) return null;

  const tanggalPertama = ringkasan.kosong[0];
  const bulanPertama = tanggalPertama.slice(0, 7);

  return (
    <section
      aria-label="Deteksi hari kerja kosong minggu ini"
      className="rounded-lg border border-amber-200 bg-amber-50/80 p-4 space-y-2.5"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-2.5">
          <CalendarClock className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="text-[14px] font-semibold text-amber-950">{judul}</p>
            <p className="text-[12px] leading-relaxed text-amber-900">
              Pilih tanggal untuk langsung mencatat, atau tandai cuti di Kalender.
              {kosongBulanIni !== undefined && kosongBulanIni > ringkasan.kosong.length
                ? ` Total bulan ini ${kosongBulanIni} hari kerja belum terisi.`
                : ""}
            </p>
          </div>
        </div>

        {tampilkanTautanKalender && (
          <Link
            href={`/log?tampilan=kalender&bulan=${bulanPertama}&tanggal=${tanggalPertama}`}
            className="shrink-0 text-[12px] font-medium text-blue-700 hover:underline"
          >
            Buka Kalender →
          </Link>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5 pl-6">
        {ringkasan.kosong.map((t) => (
          <Link
            key={t}
            href={`/catat?tanggal=${t}`}
            className="inline-flex items-center rounded-md border border-amber-300/80 bg-white px-2.5 py-1 text-[12px] font-medium text-amber-950 hover:bg-amber-100 transition-colors"
          >
            + {tanggalSingkat(t)}
          </Link>
        ))}
      </div>
    </section>
  );
}
