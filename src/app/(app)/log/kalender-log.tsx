"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { Button, PageHeader, Tag, inputClass } from "@/components/notion/ui";
import {
  geserBulan,
  namaBulan,
  ringkasBulan,
  selBulan,
  statusHari,
  tanggalPanjang,
  type HariLibur,
  type StatusHari,
} from "@/lib/kalender";
import { TombolHapusLog } from "./tombol-hapus";
import { DialogEditLog, type LogItem, type RhkOption } from "./dialog-edit-log";
import { TabTampilan } from "./tab-tampilan";

const GAYA: Record<StatusHari, { sel: string; titik: string; label: string }> = {
  terisi: { sel: "bg-green-50", titik: "bg-green-600", label: "Terisi" },
  belum_diisi: { sel: "bg-red-50", titik: "bg-red-600", label: "Belum diisi" },
  libur: { sel: "bg-orange-50", titik: "bg-orange-500", label: "Libur nasional / cuti bersama" },
  cuti: { sel: "bg-amber-50", titik: "bg-amber-500", label: "Cuti pribadi" },
  akhir_pekan: { sel: "bg-slate-50", titik: "bg-slate-400", label: "Akhir pekan" },
  mendatang: { sel: "bg-white", titik: "bg-slate-300", label: "Belum tiba" },
  di_luar_periode: { sel: "bg-slate-50", titik: "bg-slate-300", label: "Di luar periode SKP" },
};

const HARI_PENDEK = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

export function KalenderLog({
  tahun,
  bulan,
  logs,
  libur,
  rhkList,
  hariIni,
  mulaiPeriode,
  panelChat,
}: {
  tahun: number;
  bulan: number;
  logs: LogItem[];
  libur: HariLibur[];
  rhkList: RhkOption[];
  hariIni: string;
  mulaiPeriode: string;
  panelChat?: React.ReactNode;
}) {
  const router = useRouter();
  const sel = useMemo(() => selBulan(tahun, bulan), [tahun, bulan]);
  const rhkMap = useMemo(() => new Map(rhkList.map((r) => [r.id, r])), [rhkList]);
  const liburMap = useMemo(() => new Map(libur.map((l) => [l.tanggal, l])), [libur]);
  const logPerTanggal = useMemo(() => {
    const m = new Map<string, LogItem[]>();
    for (const l of logs) m.set(l.tanggal, [...(m.get(l.tanggal) ?? []), l]);
    return m;
  }, [logs]);

  const status = useMemo(() => {
    const m = new Map<string, StatusHari>();
    for (const t of sel) {
      if (!t) continue;
      m.set(t, statusHari(t, { hariIni, mulaiPeriode, logs: logPerTanggal.get(t) ?? [], libur: liburMap.get(t) }));
    }
    return m;
  }, [sel, hariIni, mulaiPeriode, logPerTanggal, liburMap]);
  const ringkas = useMemo(() => ringkasBulan([...status.values()]), [status]);

  const awalBulan = `${tahun}-${String(bulan).padStart(2, "0")}`;
  const [dipilih, setDipilih] = useState<string>(hariIni.startsWith(awalBulan) ? hariIni : `${awalBulan}-01`);
  const [editLog, setEditLog] = useState<LogItem | null>(null);

  const logDipilih = logPerTanggal.get(dipilih) ?? [];
  const statusDipilih = status.get(dipilih);
  const liburDipilih = liburMap.get(dipilih);

  return (
    <div className="space-y-5">
      <PageHeader
        icon="📅"
        title={`Log Harian ${tahun}`}
        description="Kelengkapan log per hari. Hari kerja tanpa log ditandai merah; libur nasional dan cuti bersama mengikuti SKB 3 Menteri."
        actions={
          <Link href="/catat">
            <Button variant="blue" size="sm" className="h-8 gap-1.5 text-[13px]">
              <Sparkles className="size-3.5" />
              <span>Catat Baru</span>
            </Button>
          </Link>
        }
      />
      <TabTampilan aktif="kalender" />
      {panelChat}

      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={`/log?tampilan=kalender&bulan=${geserBulan(tahun, bulan, -1)}`}
          className="flex size-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100"
          aria-label="Bulan sebelumnya"
        >
          <ChevronLeft className="size-4" />
        </Link>
        <h2 className="min-w-[10rem] text-center text-[17px] font-semibold text-slate-800">{namaBulan(tahun, bulan)}</h2>
        <Link
          href={`/log?tampilan=kalender&bulan=${geserBulan(tahun, bulan, 1)}`}
          className="flex size-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100"
          aria-label="Bulan berikutnya"
        >
          <ChevronRight className="size-4" />
        </Link>
        {!hariIni.startsWith(awalBulan) && (
          <Link href="/log?tampilan=kalender" className="rounded-md border border-slate-200 px-2.5 py-1 text-[12px] text-slate-600 hover:bg-slate-50">
            Bulan ini
          </Link>
        )}
      </div>

      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-slate-600" aria-label="Ringkasan bulan">
        {(["terisi", "belum_diisi", "libur", "cuti"] as const).map((s) => (
          <li key={s} className="flex items-center gap-1.5">
            <span className={`size-2 rounded-full ${GAYA[s].titik}`} aria-hidden />
            {GAYA[s].label}: <strong className="font-semibold text-slate-800">{ringkas[s]}</strong>
          </li>
        ))}
      </ul>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 xl:items-start">
        <div className="xl:col-span-8">
          <div className="grid grid-cols-7 border-l border-t border-slate-200" role="group" aria-label={`Kalender ${namaBulan(tahun, bulan)}`}>
            {HARI_PENDEK.map((h) => (
              <div key={h} aria-hidden className="border-b border-r border-slate-200 px-1 py-1.5 text-center text-[12px] text-slate-600">
                {h}
              </div>
            ))}
            {sel.map((t, i) => {
              if (!t) return <div key={`k${i}`} className="min-h-14 border-b border-r border-slate-200 bg-slate-50/40 sm:min-h-20" aria-hidden />;
              const s = status.get(t)!;
              const jumlah = (logPerTanggal.get(t) ?? []).filter((l) => !l.is_holiday).length;
              const lib = liburMap.get(t);
              const aktif = t === dipilih;
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={aktif}
                  onClick={() => setDipilih(t)}
                  className={`relative flex min-h-14 flex-col items-start gap-0.5 border-b border-r border-slate-200 p-1 text-left sm:min-h-20 sm:p-1.5 ${GAYA[s].sel} ${
                    aktif ? "outline outline-2 -outline-offset-2 outline-blue-700" : "hover:brightness-95"
                  }`}
                >
                  <span className="sr-only">{`${tanggalPanjang(t)}: ${GAYA[s].label}${lib ? ` (${lib.nama})` : ""}, ${jumlah} log`}</span>
                  <span className="flex w-full items-center justify-between" aria-hidden>
                    <span className={`text-[13px] tabular-nums ${t === hariIni ? "rounded bg-blue-700 px-1 font-semibold text-white" : "text-slate-800"}`}>
                      {Number(t.slice(8))}
                    </span>
                    <span className={`size-2 rounded-full ${GAYA[s].titik}`} aria-hidden />
                  </span>
                  {lib && <span aria-hidden className="hidden line-clamp-2 text-[11px] leading-tight text-orange-900 sm:block">{lib.nama}</span>}
                  {jumlah > 0 && <span aria-hidden className="text-[11px] text-slate-700">{jumlah} log</span>}
                </button>
              );
            })}
          </div>
        </div>

        <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 xl:col-span-4" aria-live="polite" aria-label="Rincian tanggal">
          <div>
            <h3 className="text-[15px] font-semibold text-slate-800">{tanggalPanjang(dipilih)}</h3>
            {statusDipilih && (
              <p className="mt-0.5 flex items-center gap-1.5 text-[12px] text-slate-600">
                <span className={`size-2 rounded-full ${GAYA[statusDipilih].titik}`} aria-hidden />
                {GAYA[statusDipilih].label}
                {liburDipilih && ` · ${liburDipilih.nama}`}
              </p>
            )}
          </div>

          {logDipilih.length > 0 ? (
            <ul className="space-y-2">
              {logDipilih.map((l) => {
                const rhk = l.rhk_id ? rhkMap.get(l.rhk_id) : null;
                return (
                  <li key={l.id} className="rounded-md border border-slate-200 p-2.5 text-[13px]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {l.is_holiday ? <Tag color="orange">Cuti</Tag> : rhk && <Tag>{rhk.code}</Tag>}
                      <span className="font-medium text-slate-800">{l.nama_aktivitas}</span>
                      {l.diinput_portal_at && <Tag color="blue">Sudah di portal</Tag>}
                    </div>
                    {!l.is_holiday && <p className="mt-1 line-clamp-3 text-[12px] text-slate-600">{l.deskripsi}</p>}
                    <div className="mt-1.5 flex gap-3">
                      <button type="button" onClick={() => setEditLog(l)} className="text-xs text-slate-600 hover:text-slate-900">
                        Ubah
                      </button>
                      <TombolHapusLog id={l.id} />
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-[13px] text-slate-600">Belum ada log pada tanggal ini.</p>
          )}

          <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
            {dipilih <= hariIni && (
              <Link
                href={`/catat?tanggal=${dipilih}`}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3 py-1.5 text-[13px] font-medium text-white hover:bg-blue-800"
              >
                <Sparkles className="size-3.5" aria-hidden />
                Catat untuk tanggal ini
              </Link>
            )}
            {!liburDipilih && !logDipilih.some((l) => l.is_holiday) && (
              <TandaiCuti key={dipilih} tanggal={dipilih} onSelesai={() => router.refresh()} />
            )}
          </div>
        </section>
      </div>

      <DialogEditLog
        log={editLog}
        rhkList={rhkList}
        open={editLog !== null}
        onOpenChange={(o) => !o && setEditLog(null)}
        onSaved={() => {
          setEditLog(null);
          router.refresh();
        }}
      />
    </div>
  );
}

function TandaiCuti({ tanggal, onSelesai }: { tanggal: string; onSelesai: () => void }) {
  const [buka, setBuka] = useState(false);
  const [keterangan, setKeterangan] = useState("Cuti tahunan");
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  if (!buka) {
    return (
      <button
        type="button"
        onClick={() => setBuka(true)}
        className="rounded-md border border-slate-200 px-3 py-1.5 text-[13px] text-slate-700 hover:bg-slate-50"
      >
        Tandai cuti
      </button>
    );
  }

  async function simpan() {
    const k = keterangan.trim() || "Cuti";
    setSibuk(true);
    setGalat(null);
    const res = await fetch("/api/log", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tanggal,
        rhkId: null,
        namaAktivitas: k,
        deskripsi: `${k} (ditandai dari Kalender).`,
        kuantitas: null,
        satuan: null,
        dokumenPendukung: [],
        isHoliday: true,
      }),
    }).catch(() => null);
    setSibuk(false);
    if (!res?.ok) {
      setGalat("Gagal menyimpan. Coba lagi.");
      return;
    }
    setBuka(false);
    onSelesai();
  }

  return (
    <form
      className="w-full space-y-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        simpan();
      }}
    >
      <label className="block text-[12px] font-medium text-slate-600">
        Keterangan cuti
        <input value={keterangan} onChange={(e) => setKeterangan(e.target.value)} maxLength={100} className={`${inputClass} mt-1`} />
      </label>
      {galat && (
        <p role="alert" className="text-[12px] text-red-700">
          {galat}
        </p>
      )}
      <div className="flex gap-2">
        <button type="submit" disabled={sibuk} className="rounded-md bg-blue-700 px-3 py-1 text-[12px] font-medium text-white hover:bg-blue-800 disabled:opacity-60">
          {sibuk ? "Menyimpan…" : "Simpan cuti"}
        </button>
        <button type="button" onClick={() => setBuka(false)} className="rounded-md border border-slate-200 px-3 py-1 text-[12px] text-slate-600 hover:bg-slate-50">
          Batal
        </button>
      </div>
    </form>
  );
}
