"use client";

import React, { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, Download, Layers, Search, Sparkles, Trash2, Upload } from "lucide-react";
import { Button, Callout, PageHeader, Tag, ViewTab, ViewTabs, inputClass, selectClass } from "@/components/notion/ui";
import { DialogSalinBerurutan } from "@/app/(app)/log/dialog-salin-berurutan";
import type { LogItem, RhkOption } from "@/app/(app)/log/dialog-edit-log";
import { useDemo } from "@/components/demo/demo-provider";
import { useToast } from "@/components/toast";
import { teksBukti } from "@/lib/bukti";
import { amankanSelCsv } from "@/lib/csv-log";
import { HARI_INI_DEMO, LIBUR_DEMO, TAHUN_DEMO, type LogDemo } from "@/lib/demo-data";
import { namaBulan, ringkasBulan, selBulan, statusHari, tanggalPanjang, type StatusHari } from "@/lib/kalender";
import { rentangPeriode, type Periode } from "@/lib/periode";
import { JENIS_LOG, SARINGAN_AWAL, URUTAN_LOG, saringLog, type JenisLog, type Saringan, type UrutanLog } from "@/lib/saring-log";

const PILIHAN_TW: (Exclude<Periode, "Tahunan"> | "ALL")[] = ["TW1", "TW2", "TW3", "TW4", "ALL"];

const GAYA_KALENDER: Record<StatusHari, { sel: string; titik: string; label: string }> = {
  terisi: { sel: "bg-green-50", titik: "bg-green-600", label: "Terisi" },
  belum_diisi: { sel: "bg-red-50", titik: "bg-red-600", label: "Belum diisi" },
  libur: { sel: "bg-orange-50", titik: "bg-orange-500", label: "Libur / cuti bersama" },
  cuti: { sel: "bg-amber-50", titik: "bg-amber-500", label: "Cuti pribadi" },
  akhir_pekan: { sel: "bg-slate-50", titik: "bg-slate-400", label: "Akhir pekan" },
  mendatang: { sel: "bg-white", titik: "bg-slate-300", label: "Belum tiba" },
  di_luar_periode: { sel: "bg-slate-50", titik: "bg-slate-300", label: "Di luar periode" },
};

const HARI_PENDEK = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

function IsiLogDemo() {
  const searchParams = useSearchParams();
  const { dataset, hapusLogDemo, petakanSemuaMenungguDemo, tampilkanBatasan } = useDemo();
  const { tampilToast } = useToast();

  const twAwal = searchParams.get("tw");
  const rhkAwal = searchParams.get("rhk");
  const [tw, setTw] = useState<Exclude<Periode, "Tahunan"> | "ALL">(
    PILIHAN_TW.includes(twAwal as Exclude<Periode, "Tahunan"> | "ALL")
      ? (twAwal as Exclude<Periode, "Tahunan"> | "ALL")
      : "ALL",
  );
  const [tampilan, setTampilan] = useState<"daftar" | "kalender">("daftar");
  const [saringan, setSaringan] = useState<Saringan>({
    ...SARINGAN_AWAL,
    rhk: rhkAwal && dataset.rhk.some((r) => r.id === rhkAwal) ? rhkAwal : "ALL",
  });
  const [salinBuka, setSalinBuka] = useState(false);
  const [salinIdx, setSalinIdx] = useState(0);
  const [tanggalDipilih, setTanggalDipilih] = useState<string>(HARI_INI_DEMO);

  const rhkMap = useMemo(() => {
    const m = new Map<string, RhkOption>();
    for (const r of dataset.rhk) {
      m.set(r.id, {
        id: r.id,
        code: r.code,
        short_title: r.short_title,
        title: r.title,
        indikator: r.indikator,
        default_satuan: r.default_satuan,
        link_bukti: r.link_bukti,
      });
    }
    return m;
  }, [dataset.rhk]);

  const jumlahMenunggu = useMemo(
    () => dataset.logs.filter((l) => l.menunggu_rhk).length,
    [dataset.logs],
  );

  const logsTw = useMemo(() => {
    if (tw === "ALL") return dataset.logs;
    const { mulai, akhir } = rentangPeriode(tw, TAHUN_DEMO);
    return dataset.logs.filter((l) => l.tanggal >= mulai && l.tanggal <= akhir);
  }, [dataset.logs, tw]);

  const logsTersaring = useMemo(
    () => saringLog(logsTw, saringan, rhkMap, HARI_INI_DEMO),
    [logsTw, saringan, rhkMap],
  );

  function unduhCsvDemo() {
    const headers = ["Tanggal", "RHK", "Output SKP", "Aktivitas", "Deskripsi", "Kuantitas", "Satuan", "Bukti"];
    const lines = [headers.join(",")];
    for (const log of logsTersaring) {
      const rhk = log.rhk_id ? rhkMap.get(log.rhk_id) : null;
      const rhkText = log.is_holiday
        ? "Hari Libur"
        : rhk
          ? `${rhk.code} - ${rhk.short_title || rhk.title}`
          : "";
      const bukti = teksBukti(log, rhk?.link_bukti ?? null, dataset.profil.folder_drive_utama);
      lines.push(
        [
          amankanSelCsv(log.tanggal),
          amankanSelCsv(rhkText),
          amankanSelCsv(log.is_holiday ? "" : (log.indikator_teks ?? "")),
          amankanSelCsv(log.nama_aktivitas),
          amankanSelCsv(log.deskripsi),
          amankanSelCsv(log.kuantitas ?? ""),
          amankanSelCsv(log.satuan ?? ""),
          amankanSelCsv(bukti),
        ].join(","),
      );
    }
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `log-demo-${TAHUN_DEMO}-${tw}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    tampilToast(`Berhasil mengunduh ${logsTersaring.length} baris log CSV demo.`);
  }

  // Data kalender Oktober 2026
  const selOktober = useMemo(() => selBulan(TAHUN_DEMO, 10), []);
  const liburMap = useMemo(() => new Map(LIBUR_DEMO.map((l) => [l.tanggal, l])), []);
  const logPerTanggal = useMemo(() => {
    const m = new Map<string, LogDemo[]>();
    for (const l of dataset.logs) {
      m.set(l.tanggal, [...(m.get(l.tanggal) ?? []), l]);
    }
    return m;
  }, [dataset.logs]);
  const statusOktober = useMemo(() => {
    const m = new Map<string, StatusHari>();
    for (const t of selOktober) {
      if (!t) continue;
      m.set(
        t,
        statusHari(t, {
          hariIni: HARI_INI_DEMO,
          mulaiPeriode: `${TAHUN_DEMO}-01-01`,
          logs: logPerTanggal.get(t) ?? [],
          libur: liburMap.get(t),
        }),
      );
    }
    return m;
  }, [selOktober, logPerTanggal, liburMap]);
  const ringkasOktober = useMemo(() => ringkasBulan([...statusOktober.values()]), [statusOktober]);

  return (
    <div className="space-y-5">
      <PageHeader
        icon="📝"
        title="Log Harian (Demo)"
        description="Saring log, periksa kalender kerja, unduh CSV, atau coba Salin Berurutan ke portal e-Kinerja."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div data-tur-demo="salin-berurutan">
              <Button
                variant="blue"
                size="sm"
                disabled={logsTersaring.length === 0}
                onClick={() => {
                  setSalinIdx(0);
                  setSalinBuka(true);
                }}
              >
                <Layers className="size-3.5" />
                <span>Salin Berurutan ({logsTersaring.length})</span>
              </Button>
            </div>
            <Button variant="hint" size="sm" onClick={unduhCsvDemo} disabled={logsTersaring.length === 0}>
              <Download className="size-3.5" />
              <span>Unduh CSV</span>
            </Button>
            <Button
              variant="hint"
              size="sm"
              onClick={() =>
                tampilkanBatasan(
                  "Impor PDF e-Kinerja tersedia di akun penuh",
                  "Di akun terdaftar, Anda dapat mengunggah PDF cetakan e-Kinerja atau CSV dari Excel untuk memetakan banyak log sekaligus.",
                )
              }
            >
              <Upload className="size-3.5" />
              <span>Impor PDF</span>
            </Button>
          </div>
        }
      />

      {jumlahMenunggu > 0 && (
        <Callout icon="🗂️" tone="blue">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[13px] text-slate-700">
              <strong>{jumlahMenunggu} log</strong> masih berstatus <strong>Menunggu RHK</strong>.
            </p>
            <Button
              variant="blue"
              size="sm"
              onClick={() => {
                const jml = petakanSemuaMenungguDemo();
                tampilToast(`${jml} log menunggu RHK dipetakan ke RHK aktif (simulasi).`);
              }}
            >
              <Sparkles className="size-3.5" />
              <span>Petakan otomatis (simulasi)</span>
            </Button>
          </div>
        </Callout>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <ViewTabs>
          <ViewTab active={tampilan === "daftar"} onClick={() => setTampilan("daftar")}>
            Daftar ({logsTw.length})
          </ViewTab>
          <ViewTab active={tampilan === "kalender"} onClick={() => setTampilan("kalender")}>
            Kalender (Oktober {TAHUN_DEMO})
          </ViewTab>
        </ViewTabs>

        {tampilan === "daftar" && (
          <div className="flex flex-wrap gap-1">
            {PILIHAN_TW.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setTw(p)}
                className={`rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors ${
                  tw === p ? "bg-blue-600 text-white" : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {p === "ALL" ? "Setahun" : p}
              </button>
            ))}
          </div>
        )}
      </div>

      {tampilan === "daftar" ? (
        <div className="space-y-3">
          <div
            data-tur-demo="saringan-log"
            className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-white p-3 sm:grid-cols-4"
          >
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 size-3.5 text-slate-400" />
              <input
                type="search"
                value={saringan.cari}
                onChange={(e) => setSaringan((s) => ({ ...s, cari: e.target.value }))}
                placeholder="Cari aktivitas, deskripsi, atau RHK…"
                className={`${inputClass} pl-8`}
              />
            </div>

            <select
              aria-label="Saring RHK"
              value={saringan.rhk}
              onChange={(e) => setSaringan((s) => ({ ...s, rhk: e.target.value }))}
              className={selectClass}
            >
              <option value="ALL">Semua RHK</option>
              {dataset.rhk.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} · {r.short_title}
                </option>
              ))}
            </select>

            <div className="flex gap-2">
              <select
                aria-label="Jenis log"
                value={saringan.jenis}
                onChange={(e) => setSaringan((s) => ({ ...s, jenis: e.target.value as JenisLog }))}
                className={selectClass}
              >
                {JENIS_LOG.filter((j) => j !== "Duplikat" && j !== "TanpaBukti").map((j) => (
                  <option key={j} value={j}>
                    {j === "ALL" ? "Semua jenis" : j}
                  </option>
                ))}
              </select>
              <select
                aria-label="Urutkan"
                value={saringan.urut}
                onChange={(e) => setSaringan((s) => ({ ...s, urut: e.target.value as UrutanLog }))}
                className={selectClass}
              >
                {Object.entries(URUTAN_LOG).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            {logsTersaring.length === 0 ? (
              <p className="p-6 text-center text-[13px] text-slate-500">
                Tidak ada log yang cocok dengan filter saat ini.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {logsTersaring.map((l, idx) => {
                  const r = l.rhk_id ? rhkMap.get(l.rhk_id) : null;
                  return (
                    <li key={l.id} className="flex flex-col gap-2 p-3.5 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                          <span className="font-mono font-medium text-slate-700">{l.tanggal}</span>
                          {l.is_holiday ? (
                            <Tag color="orange">Libur / Cuti</Tag>
                          ) : l.menunggu_rhk ? (
                            <Tag color="yellow">Menunggu RHK</Tag>
                          ) : r ? (
                            <Tag color="default">{r.code}</Tag>
                          ) : null}
                          {l.diinput_portal_at && (
                            <span className="inline-flex items-center gap-1 rounded bg-green-50 px-1.5 py-0.5 text-[11px] font-medium text-green-700">
                              <Check className="size-3" />
                              Sudah di portal
                            </span>
                          )}
                        </div>
                        <p className="text-[13.5px] font-semibold text-slate-900">{l.nama_aktivitas}</p>
                        <p className="text-[12.5px] text-slate-600">{l.deskripsi}</p>
                        {!l.is_holiday && (
                          <p className="text-[11.5px] text-slate-500">
                            {l.kuantitas ?? "-"} {l.satuan ?? ""} · Bukti:{" "}
                            {teksBukti(l, r?.link_bukti ?? null, dataset.profil.folder_drive_utama)}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <Button
                          variant="hint"
                          size="sm"
                          onClick={() => {
                            setSalinIdx(idx);
                            setSalinBuka(true);
                          }}
                        >
                          Salin
                        </Button>
                        <button
                          type="button"
                          onClick={() => {
                            hapusLogDemo(l.id);
                            tampilToast("Log dihapus dari sesi demo.");
                          }}
                          className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                          title="Hapus log (demo)"
                          aria-label={`Hapus ${l.nama_aktivitas}`}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-white p-4 lg:col-span-2">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[15px] font-semibold text-slate-900">
                {namaBulan(TAHUN_DEMO, 10)} (Acuan Hari Ini: {HARI_INI_DEMO})
              </h2>
              <div className="flex flex-wrap gap-2 text-[11.5px] text-slate-600">
                <span>Terisi: {ringkasOktober.terisi}</span>
                <span>· Kosong: {ringkasOktober.belum_diisi}</span>
                <span>· Libur/Cuti: {ringkasOktober.libur + ringkasOktober.cuti}</span>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-slate-500">
              {HARI_PENDEK.map((h) => (
                <div key={h} className="py-1">
                  {h}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {selOktober.map((tgl, i) => {
                if (!tgl) return <div key={`kosong-${i}`} className="h-14 rounded bg-transparent" />;
                const st = statusOktober.get(tgl) ?? "mendatang";
                const gaya = GAYA_KALENDER[st];
                const jml = (logPerTanggal.get(tgl) ?? []).length;
                const aktif = tgl === tanggalDipilih;
                return (
                  <button
                    key={tgl}
                    type="button"
                    onClick={() => setTanggalDipilih(tgl)}
                    className={`flex h-14 flex-col items-start justify-between rounded border p-1.5 text-left transition-colors ${gaya.sel} ${
                      aktif ? "border-blue-600 ring-2 ring-blue-500/20" : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="text-[11.5px] font-semibold tabular-nums text-slate-800">
                        {Number(tgl.slice(8, 10))}
                      </span>
                      <span className={`size-2 rounded-full ${gaya.titik}`} title={gaya.label} />
                    </div>
                    {jml > 0 && <span className="text-[10.5px] font-medium text-slate-600">{jml} log</span>}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Detail Tanggal</p>
              <h3 className="text-[14px] font-semibold text-slate-900">{tanggalPanjang(tanggalDipilih)}</h3>
              <p className="text-[12px] text-slate-500">
                Status: {GAYA_KALENDER[statusOktober.get(tanggalDipilih) ?? "mendatang"].label}
              </p>
            </div>

            {(logPerTanggal.get(tanggalDipilih) ?? []).length === 0 ? (
              <p className="rounded bg-slate-50 p-3 text-[12.5px] text-slate-600">
                Belum ada catatan log pada tanggal ini.
              </p>
            ) : (
              <ul className="space-y-2">
                {(logPerTanggal.get(tanggalDipilih) ?? []).map((l) => (
                  <li key={l.id} className="rounded border border-slate-200 bg-slate-50/70 p-2.5 text-[12.5px]">
                    <div className="flex items-center gap-1.5">
                      <Tag color={l.is_holiday ? "orange" : l.menunggu_rhk ? "yellow" : "default"}>
                        {l.is_holiday ? "Libur" : l.menunggu_rhk ? "Menunggu RHK" : rhkMap.get(l.rhk_id ?? "")?.code}
                      </Tag>
                    </div>
                    <p className="mt-1 font-medium text-slate-900">{l.nama_aktivitas}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      <DialogSalinBerurutan
        logs={logsTersaring as LogItem[]}
        rhkMap={rhkMap}
        folderUtama={dataset.profil.folder_drive_utama}
        initialIndex={salinIdx}
        open={salinBuka}
        onOpenChange={setSalinBuka}
      />
    </div>
  );
}

export default function HalamanLogDemo() {
  return (
    <Suspense fallback={<p className="text-[13px] text-slate-500">Memuat log demo…</p>}>
      <IsiLogDemo />
    </Suspense>
  );
}
