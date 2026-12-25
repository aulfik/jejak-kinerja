"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, ChevronLeft, ChevronRight, Link2, Sparkles } from "lucide-react";
import { Button, PageHeader, Tag, inputClass } from "@/components/notion/ui";
import {
  daftarBulanTahun,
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
import type { LogItem, RhkOption } from "./dialog-edit-log";
import { TabTampilan } from "./tab-tampilan";
import { teksBukti } from "@/lib/bukti";

const DialogEditLog = dynamic(() => import("./dialog-edit-log").then((m) => m.DialogEditLog));
const DialogHubungkanRhk = dynamic(() => import("./dialog-hubungkan-rhk").then((m) => m.DialogHubungkanRhk));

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
  tanggalAwal,
  bannerMinggu = null,
  folderUtama = null,
  panelChat,
}: {
  tahun: number;
  bulan: number;
  logs: LogItem[];
  libur: HariLibur[];
  rhkList: RhkOption[];
  hariIni: string;
  mulaiPeriode: string;
  tanggalAwal?: string;
  bannerMinggu?: React.ReactNode;
  folderUtama?: string | null;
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
  const daftarKosongBulan = useMemo(
    () => sel.filter((t): t is string => t !== null && status.get(t) === "belum_diisi"),
    [sel, status],
  );

  const awalBulan = `${tahun}-${String(bulan).padStart(2, "0")}`;
  const [dipilih, setDipilih] = useState<string>(
    tanggalAwal && tanggalAwal.startsWith(awalBulan)
      ? tanggalAwal
      : hariIni.startsWith(awalBulan)
        ? hariIni
        : `${awalBulan}-01`,
  );
  const [editLog, setEditLog] = useState<LogItem | null>(null);
  const [targetHubungkan, setTargetHubungkan] = useState<{
    judul: string;
    keterangan?: string;
    logs: LogItem[];
  } | null>(null);
  const [bukaDropdown, setBukaDropdown] = useState(false);
  const [tahunDropdown, setTahunDropdown] = useState(tahun);
  const wadahDropdownRef = useRef<HTMLDivElement>(null);
  const tombolDropdownRef = useRef<HTMLButtonElement>(null);
  const daftarDropdownId = useId();
  const opsiBulan = useMemo(() => daftarBulanTahun(tahunDropdown), [tahunDropdown]);

  const periodeKunci = `${tahun}-${bulan}`;
  const [prevPeriode, setPrevPeriode] = useState(periodeKunci);
  if (prevPeriode !== periodeKunci) {
    setPrevPeriode(periodeKunci);
    setTahunDropdown(tahun);
    setBukaDropdown(false);
  }

  useEffect(() => {
    if (!bukaDropdown) return;
    const tutupLuar = (e: PointerEvent) => {
      if (wadahDropdownRef.current && !wadahDropdownRef.current.contains(e.target as Node)) {
        setBukaDropdown(false);
      }
    };
    const tekanEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setBukaDropdown(false);
        tombolDropdownRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", tutupLuar);
    window.addEventListener("keydown", tekanEsc);
    return () => {
      document.removeEventListener("pointerdown", tutupLuar);
      window.removeEventListener("keydown", tekanEsc);
    };
  }, [bukaDropdown]);

  const logDipilih = logPerTanggal.get(dipilih) ?? [];
  const logDipilihKerja = logDipilih.filter((l) => !l.is_holiday);
  const logKerjaBulan = useMemo(
    () => logs.filter((l) => !l.is_holiday && l.tanggal.startsWith(awalBulan)),
    [logs, awalBulan],
  );
  const logKerjaBulanMenunggu = useMemo(
    () => logKerjaBulan.filter((l) => l.menunggu_rhk || !l.rhk_id),
    [logKerjaBulan],
  );
  const statusDipilih = status.get(dipilih);
  const liburDipilih = liburMap.get(dipilih);

  return (
    <div className="space-y-5">
      <PageHeader
        icon="📅"
        title={`Log Harian ${tahun}`}
        description="Kelengkapan log per hari. Hari kerja tanpa log ditandai merah; libur nasional dan cuti bersama mengikuti SKB 3 Menteri."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {rhkList.length > 0 && (
              <Link
                href={`/log/petakan?tahun=${tahun}`}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-slate-200 bg-white text-[13px] font-medium text-slate-700 hover:bg-slate-50 transition-colors shadow-2xs"
                title="Tinjau atau ubah hubungan log harian dengan RHK"
              >
                <Link2 className="size-3.5 text-slate-500" aria-hidden />
                <span>Pilih RHK →</span>
              </Link>
            )}
            <Link href="/catat">
              <Button variant="blue" size="sm" className="h-8 gap-1.5 text-[13px]">
                <Sparkles className="size-3.5" />
                <span>Catat Baru</span>
              </Button>
            </Link>
          </div>
        }
      />
      <TabTampilan aktif="kalender" />
      {bannerMinggu}
      {panelChat}

      <div className="flex flex-wrap items-center gap-2">
        <div
          ref={wadahDropdownRef}
          className="relative inline-flex h-8 items-center rounded-md border border-slate-200 bg-white shadow-2xs"
        >
          <Link
            href={`/log?tampilan=kalender&bulan=${geserBulan(tahun, bulan, -1)}`}
            className="flex h-full w-8 items-center justify-center rounded-l-md border-r border-slate-200 text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
            aria-label="Bulan sebelumnya"
            title="Bulan sebelumnya"
          >
            <ChevronLeft className="size-4" />
          </Link>

          <h2 className="flex h-full items-center">
            <button
              ref={tombolDropdownRef}
              type="button"
              aria-haspopup="dialog"
              aria-expanded={bukaDropdown}
              aria-controls={bukaDropdown ? daftarDropdownId : undefined}
              onClick={() => {
                setTahunDropdown(tahun);
                setBukaDropdown((b) => !b);
              }}
              className="inline-flex h-full min-w-[9.5rem] items-center justify-center gap-1.5 px-3 text-[14px] font-semibold text-slate-800 transition-colors hover:bg-slate-50"
            >
              <span>{namaBulan(tahun, bulan)}</span>
              <ChevronDown
                className={`size-3.5 text-slate-500 motion-safe:transition-transform ${bukaDropdown ? "rotate-180" : ""}`}
                aria-hidden="true"
              />
            </button>
          </h2>

          <Link
            href={`/log?tampilan=kalender&bulan=${geserBulan(tahun, bulan, 1)}`}
            className="flex h-full w-8 items-center justify-center rounded-r-md border-l border-slate-200 text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
            aria-label="Bulan berikutnya"
            title="Bulan berikutnya"
          >
            <ChevronRight className="size-4" />
          </Link>

          {bukaDropdown && (
            <div
              id={daftarDropdownId}
              role="dialog"
              aria-label="Pilih bulan dan tahun kalender"
              className="jk-dropdown-in absolute left-0 top-full z-40 mt-1.5 w-64 rounded-lg border border-slate-200 bg-white p-2 shadow-lg"
            >
              <div className="mb-1.5 flex items-center justify-between border-b border-slate-100 pb-1.5">
                <button
                  type="button"
                  onClick={() => setTahunDropdown((t) => Math.max(2000, t - 1))}
                  aria-label="Tahun sebelumnya di daftar"
                  className="flex size-7 items-center justify-center rounded text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                >
                  <ChevronLeft className="size-3.5" />
                </button>
                <span className="text-[13px] font-semibold tabular-nums text-slate-800">{tahunDropdown}</span>
                <button
                  type="button"
                  onClick={() => setTahunDropdown((t) => Math.min(2100, t + 1))}
                  aria-label="Tahun berikutnya di daftar"
                  className="flex size-7 items-center justify-center rounded text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                >
                  <ChevronRight className="size-3.5" />
                </button>
              </div>
              <nav aria-label={`Daftar bulan tahun ${tahunDropdown}`} className="grid grid-cols-2 gap-1">
                {opsiBulan.map((opsi) => {
                  const sedangAktif = tahunDropdown === tahun && opsi.bulan === bulan;
                  const iniBulanSekarang = opsi.kode === hariIni.slice(0, 7);
                  return (
                    <Link
                      key={opsi.kode}
                      href={`/log?tampilan=kalender&bulan=${opsi.kode}`}
                      aria-current={sedangAktif ? "page" : undefined}
                      onClick={() => setBukaDropdown(false)}
                      className={`flex items-center justify-between rounded-md px-2.5 py-1.5 text-[13px] transition-colors ${
                        sedangAktif
                          ? "bg-blue-50 font-semibold text-blue-800"
                          : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <span>{opsi.nama}</span>
                        {iniBulanSekarang && !sedangAktif && (
                          <span className="size-1.5 rounded-full bg-blue-600" title="Bulan berjalan" aria-hidden="true" />
                        )}
                      </span>
                      {sedangAktif && <Check className="size-3.5 shrink-0 text-blue-700" aria-hidden="true" />}
                    </Link>
                  );
                })}
              </nav>
            </div>
          )}
        </div>

        {!hariIni.startsWith(awalBulan) && (
          <Link
            href="/log?tampilan=kalender"
            className="inline-flex h-8 items-center rounded-md border border-slate-200 bg-white px-3 text-[12px] font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            Bulan ini
          </Link>
        )}

        {daftarKosongBulan.length > 0 && (
          <Button
            type="button"
            variant="white"
            size="sm"
            onClick={() => {
              const idx = daftarKosongBulan.indexOf(dipilih);
              const berikutnya = daftarKosongBulan[(idx + 1) % daftarKosongBulan.length];
              setDipilih(berikutnya);
            }}
            className="h-8 gap-1.5 border-amber-200 bg-amber-50/70 text-[12px] text-amber-900 hover:bg-amber-100"
            title="Lompat ke tanggal hari kerja yang belum memiliki log di bulan ini"
          >
            <span className="size-2 rounded-full bg-red-600" aria-hidden="true" />
            <span>Hari kosong ({daftarKosongBulan.length})</span>
          </Button>
        )}

        {rhkList.length > 0 && logKerjaBulan.length > 0 && (
          <Button
            type="button"
            variant="white"
            size="sm"
            onClick={() => {
              const sumber = logKerjaBulanMenunggu.length > 0 ? logKerjaBulanMenunggu : logKerjaBulan;
              setTargetHubungkan({
                judul: `Hubungkan RHK ${namaBulan(tahun, bulan)}`,
                keterangan:
                  logKerjaBulanMenunggu.length > 0
                    ? `${logKerjaBulanMenunggu.length} log menunggu RHK pada ${namaBulan(tahun, bulan)}. Klik "Usulkan dengan AI" atau pilih RHK manual.`
                    : `Tinjau atau perbarui RHK untuk ${logKerjaBulan.length} log kerja pada ${namaBulan(tahun, bulan)}.`,
                logs: sumber,
              });
            }}
            className="h-8 gap-1.5 text-[12px]"
          >
            <Sparkles className="size-3.5 text-blue-700" aria-hidden />
            <span>
              Hubungkan RHK {namaBulan(tahun, bulan)} (AI)
              {logKerjaBulanMenunggu.length > 0 ? ` · ${logKerjaBulanMenunggu.length}` : ""}
            </span>
          </Button>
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
              const logsHari = logPerTanggal.get(t) ?? [];
              const jumlah = logsHari.filter((l) => !l.is_holiday).length;
              const menungguHari = logsHari.filter((l) => !l.is_holiday && (l.menunggu_rhk || !l.rhk_id)).length;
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
                  <span className="sr-only">{`${tanggalPanjang(t)}: ${GAYA[s].label}${lib ? ` (${lib.nama})` : ""}, ${jumlah} log${menungguHari ? `, ${menungguHari} menunggu RHK` : ""}`}</span>
                  <span className="flex w-full items-center justify-between" aria-hidden>
                    <span className={`text-[13px] tabular-nums ${t === hariIni ? "rounded bg-blue-700 px-1 font-semibold text-white" : "text-slate-800"}`}>
                      {Number(t.slice(8))}
                    </span>
                    <span className={`size-2 rounded-full ${GAYA[s].titik}`} aria-hidden />
                  </span>
                  {lib && <span aria-hidden className="hidden line-clamp-2 text-[11px] leading-tight text-orange-900 sm:block">{lib.nama}</span>}
                  {jumlah > 0 && <span aria-hidden className="text-[11px] text-slate-700">{jumlah} log</span>}
                  {menungguHari > 0 && <span aria-hidden className="text-[10px] font-medium text-amber-700">{menungguHari} tunggu RHK</span>}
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
                      {l.is_holiday ? (
                        <Tag color="orange">Cuti</Tag>
                      ) : rhk ? (
                        <Tag color={rhk.code.startsWith("U") ? "green" : "orange"}>
                          {rhk.code} · {rhk.short_title || rhk.title}
                        </Tag>
                      ) : (
                        <Tag color="blue">Menunggu RHK</Tag>
                      )}
                      <span className="font-medium text-slate-800">{l.nama_aktivitas}</span>
                      {l.diinput_portal_at && <Tag color="blue">Sudah di portal</Tag>}
                    </div>
                    {!l.is_holiday && (
                      <>
                        {l.indikator_teks && (
                          <p className="mt-1 text-[11px] font-medium text-slate-700">Output SKP: {l.indikator_teks}</p>
                        )}
                        <p className="mt-1 line-clamp-3 text-[12px] text-slate-600">{l.deskripsi}</p>
                        <p className="mt-1 text-[11px] text-slate-500">
                          Volume: {l.kuantitas ?? 1} {l.satuan || "Kegiatan"}
                          {(() => {
                            const bukti = teksBukti(l, rhk?.link_bukti, folderUtama);
                            return bukti ? ` · Bukti: ${bukti}` : "";
                          })()}
                        </p>
                      </>
                    )}
                    <div className="mt-1.5 flex flex-wrap items-center gap-3">
                      {!l.is_holiday && rhkList.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setTargetHubungkan({
                              judul: `Hubungkan dengan RHK · ${l.tanggal}`,
                              keterangan: `Pilih RHK atau pakai AI untuk "${l.nama_aktivitas}".`,
                              logs: [l],
                            })
                          }
                          className={`inline-flex items-center gap-1 text-xs ${
                            l.menunggu_rhk || !l.rhk_id ? "font-medium text-blue-700 hover:underline" : "text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          <Link2 className="size-3" aria-hidden />
                          <span>{l.menunggu_rhk || !l.rhk_id ? "Hubungkan dengan RHK" : "Ganti RHK"}</span>
                        </button>
                      )}
                      <button type="button" onClick={() => setEditLog(l)} className="text-xs text-slate-600 hover:text-slate-900">
                        Ubah
                      </button>
                      <TombolHapusLog id={l.id} judul={l.nama_aktivitas} />
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-[13px] text-slate-600">Belum ada log pada tanggal ini.</p>
          )}

          {rhkList.length > 0 && logDipilihKerja.length > 0 && (
            <div className="pt-1">
              <Button
                type="button"
                variant="white"
                size="sm"
                onClick={() =>
                  setTargetHubungkan({
                    judul: `Hubungkan log ${tanggalPanjang(dipilih)} ke RHK`,
                    keterangan: `${logDipilihKerja.length} log kerja pada tanggal ini.`,
                    logs: logDipilihKerja,
                  })
                }
                className="h-8 w-full gap-1.5 text-[12px]"
              >
                <Link2 className="size-3.5 text-blue-700" aria-hidden />
                <span>Hubungkan log hari ini dengan RHK ({logDipilihKerja.length})</span>
              </Button>
            </div>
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

      {editLog !== null && (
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
      )}

      {targetHubungkan !== null && (
        <DialogHubungkanRhk
          open={targetHubungkan !== null}
          onOpenChange={(o) => !o && setTargetHubungkan(null)}
          judul={targetHubungkan?.judul ?? "Hubungkan dengan RHK"}
          keterangan={targetHubungkan?.keterangan}
          tahun={tahun}
          logs={targetHubungkan?.logs ?? []}
          rhkList={rhkList}
          onSaved={() => router.refresh()}
        />
      )}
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
