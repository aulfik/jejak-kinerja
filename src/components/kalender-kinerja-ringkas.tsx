import Link from "next/link";
import {
  namaBulan,
  ringkasBulan,
  selBulan,
  statusHari,
  tanggalPanjang,
  type HariLibur,
  type LogKalender,
  type StatusHari,
} from "@/lib/kalender";

const HARI_PENDEK = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"] as const;

const GAYA_SEL: Record<StatusHari, { kelas: string; label: string }> = {
  terisi: { kelas: "bg-green-50 border-green-200 text-green-900", label: "Ada log" },
  belum_diisi: { kelas: "bg-red-50 border-red-200 text-red-900", label: "Kosong" },
  libur: { kelas: "bg-orange-50 border-orange-200 text-orange-900", label: "Libur" },
  cuti: { kelas: "bg-amber-50 border-amber-200 text-amber-900", label: "Cuti" },
  akhir_pekan: { kelas: "bg-slate-50 border-slate-100 text-slate-500", label: "Akhir pekan" },
  mendatang: { kelas: "bg-white border-slate-100 text-slate-500", label: "Mendatang" },
  di_luar_periode: { kelas: "bg-white border-slate-100 text-slate-500", label: "Di luar periode SKP" },
};

const LEGENDA: { status: StatusHari; label: string; titik: string }[] = [
  { status: "terisi", label: "Ada log", titik: "bg-green-600" },
  { status: "belum_diisi", label: "Kosong", titik: "bg-red-600" },
  { status: "libur", label: "Libur", titik: "bg-orange-500" },
  { status: "cuti", label: "Cuti", titik: "bg-amber-500" },
];

export interface KalenderKinerjaRingkasProps {
  tahun: number;
  bulan: number;
  hariIni: string;
  mulaiPeriode: string;
  logs: LogKalender[];
  libur: HariLibur[];
}

export function KalenderKinerjaRingkas({
  tahun,
  bulan,
  hariIni,
  mulaiPeriode,
  logs,
  libur,
}: KalenderKinerjaRingkasProps) {
  const sel = selBulan(tahun, bulan);
  const kodeBulan = `${tahun}-${String(bulan).padStart(2, "0")}`;
  const liburMap = new Map(libur.map((l) => [l.tanggal, l]));
  const logPerTanggal = new Map<string, LogKalender[]>();

  for (const l of logs) {
    const arr = logPerTanggal.get(l.tanggal);
    if (arr) arr.push(l);
    else logPerTanggal.set(l.tanggal, [l]);
  }

  const statusMap = new Map<string, StatusHari>();
  for (const t of sel) {
    if (!t) continue;
    statusMap.set(
      t,
      statusHari(t, {
        hariIni,
        mulaiPeriode,
        logs: logPerTanggal.get(t) ?? [],
        libur: liburMap.get(t) ?? null,
      }),
    );
  }

  const ringkas = ringkasBulan([...statusMap.values()]);
  const judulBulan = namaBulan(tahun, bulan);

  return (
    <section
      aria-label={`Kalender Kinerja ${judulBulan}`}
      className="rounded-lg border border-slate-200 bg-white p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[14px] font-semibold text-slate-900">
          Kalender Kinerja · {judulBulan}
        </h2>
        <Link
          href={`/log?tampilan=kalender&bulan=${kodeBulan}`}
          className="text-[12px] font-medium text-blue-700 hover:underline"
        >
          Buka kalender lengkap →
        </Link>
      </div>

      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-slate-600" aria-label="Legenda kalender">
        {LEGENDA.map((item) => (
          <li key={item.status} className="flex items-center gap-1.5">
            <span className={`size-2 rounded-full ${item.titik}`} aria-hidden="true" />
            <span>
              {item.label}:{" "}
              <strong className="font-semibold text-slate-800 tabular-nums">
                {ringkas[item.status]}
              </strong>
            </span>
          </li>
        ))}
      </ul>

      <div className="grid grid-cols-7 gap-1">
        {HARI_PENDEK.map((h) => (
          <div
            key={h}
            aria-hidden="true"
            className="py-1 text-center text-[11px] font-medium text-slate-500"
          >
            {h}
          </div>
        ))}

        {sel.map((t, idx) => {
          if (!t) {
            return <div key={`kosong-${idx}`} className="h-8 rounded" aria-hidden="true" />;
          }

          const st = statusMap.get(t)!;
          const lib = liburMap.get(t);
          const jumlahKerja = (logPerTanggal.get(t) ?? []).filter((l) => !l.is_holiday).length;
          const gaya = GAYA_SEL[st];
          const deskripsi = `${tanggalPanjang(t)}: ${gaya.label}${lib ? ` (${lib.nama})` : ""}, ${jumlahKerja} log`;
          const iniHariIni = t === hariIni;

          return (
            <Link
              key={t}
              href={`/log?tampilan=kalender&bulan=${kodeBulan}&tanggal=${t}`}
              title={deskripsi}
              aria-label={deskripsi}
              className={`flex h-8 items-center justify-center rounded border text-[12px] tabular-nums transition-colors hover:brightness-95 ${gaya.kelas} ${
                iniHariIni ? "ring-2 ring-blue-600 ring-inset font-bold" : "font-medium"
              }`}
            >
              {Number(t.slice(8))}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
