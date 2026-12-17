"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Search,
  Copy,
  Edit,
  Layers,
  ArrowRight,
  Sparkles,
  Clock,
  Check,
  Puzzle,
  Upload,
  Link2,
  ClipboardCheck,
  AlertTriangle,
} from "lucide-react";
import {
  Button,
  Callout,
  PageHeader,
  Tag,
  ViewTabs,
  ViewTab,
  Pill,
  selectClass,
  inputClass,
} from "@/components/notion/ui";
import { auditKualitasLog, statusEvaluasiTriwulan } from "@/lib/audit-log";
import { isTerjadwal, namaHari, type Periode } from "@/lib/periode";
import { TombolSalin } from "@/components/tombol-salin";
import { TombolHapusLog } from "./tombol-hapus";
import type { LogItem, RhkOption } from "./dialog-edit-log";

const DialogEditLog = dynamic(() => import("./dialog-edit-log").then((m) => m.DialogEditLog));
const DialogHubungkanRhk = dynamic(() => import("./dialog-hubungkan-rhk").then((m) => m.DialogHubungkanRhk));
const DialogSalinBerurutan = dynamic(() => import("./dialog-salin-berurutan").then((m) => m.DialogSalinBerurutan));

export const LANGKAH_TAMPIL_LOG = 30;
import { teksBukti, tautanBukti } from "@/lib/bukti";
import { periksaFormatLogPortal, URL_EKSTENSI, type JenisBidangPortal } from "@/lib/portal";
import { TombolUnduh } from "@/components/progres";
import {
  adaSaringan,
  bacaSaringan,
  saringLog,
  SARINGAN_AWAL,
  tulisSaringan,
  URUTAN_LOG,
  type JenisLog,
  type Saringan,
  type UrutanLog,
} from "@/lib/saring-log";

const NAMA_BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export interface TabelLogProps {
  logs: LogItem[];
  rhkList: RhkOption[];
  currentTw: Exclude<Periode, "Tahunan"> | "ALL";
  tahun: number;
  hariIni: string;
  folderUtama?: string | null;
  pernahBeli?: boolean;
  tabTampilan?: React.ReactNode;
  panelChat?: React.ReactNode;
}

const PILIHAN_TW: { id: Exclude<Periode, "Tahunan">; label: string }[] = [
  { id: "TW1", label: "Triwulan I (Jan–Mar)" },
  { id: "TW2", label: "Triwulan II (Apr–Jun)" },
  { id: "TW3", label: "Triwulan III (Jul–Sep)" },
  { id: "TW4", label: "Triwulan IV (Okt–Des)" },
];

export function TabelLog({
  logs,
  rhkList,
  currentTw,
  tahun,
  hariIni,
  folderUtama = null,
  pernahBeli = false,
  tabTampilan,
  panelChat,
}: TabelLogProps) {
  const router = useRouter();

  const params = useSearchParams();
  // Pilihan saring dibaca dari URL sekali, lalu URL diperbarui tanpa memuat ulang data dari server.
  const [saringan, setSaringan] = useState<Saringan>(() => bacaSaringan(params));
  const ubahSaringan = (ubah: Partial<Saringan>) => {
    setSaringan((lama) => {
      const baru = { ...lama, ...ubah };
      window.history.replaceState(null, "", `${window.location.pathname}${tulisSaringan(baru, new URLSearchParams(window.location.search))}`);
      return baru;
    });
  };
  const { cari: searchTerm, rhk: selectedRhkId, jenis: selectedCategory } = saringan;
  const setSearchTerm = (cari: string) => ubahSaringan({ cari });
  const setSelectedRhkId = (rhk: string) => ubahSaringan({ rhk });
  const setSelectedCategory = (jenis: JenisLog) => ubahSaringan({ jenis });

  // Bulan dalam triwulan yang sedang dibuka, untuk filter bulan.
  const bulanTw =
    currentTw === "ALL"
      ? Array.from({ length: 12 }, (_, i) => i + 1)
      : [0, 1, 2].map((i) => (Number(currentTw.slice(2)) - 1) * 3 + 1 + i);
  const jumlahMenunggu = logs.filter((l) => l.menunggu_rhk).length;

  // Modal states
  const [editingLog, setEditingLog] = useState<LogItem | null>(null);
  const [isEditOpen, setIsEditOpen] = useState(false);

  const [isSequentialCopyOpen, setIsSequentialCopyOpen] = useState(false);
  const [sequentialStartIndex, setSequentialStartIndex] = useState(0);
  const [targetHubungkan, setTargetHubungkan] = useState<{
    judul: string;
    keterangan?: string;
    logs: LogItem[];
  } | null>(null);

  const bulanAktif = useMemo(() => {
    if (saringan.bln > 0) return saringan.bln;
    const bulanSekarang = Number(hariIni.slice(5, 7));
    if (Number(hariIni.slice(0, 4)) === tahun && bulanTw.includes(bulanSekarang)) return bulanSekarang;
    return bulanTw[0] ?? 1;
  }, [saringan.bln, hariIni, tahun, bulanTw]);
  const awalanBulanAktif = `${tahun}-${String(bulanAktif).padStart(2, "0")}`;
  const logBulanAktif = useMemo(
    () => logs.filter((l) => !l.is_holiday && l.tanggal.startsWith(awalanBulanAktif)),
    [logs, awalanBulanAktif],
  );
  const logBulanMenunggu = useMemo(() => logBulanAktif.filter((l) => l.menunggu_rhk || !l.rhk_id), [logBulanAktif]);

  const rhkMap = useMemo(() => new Map(rhkList.map((r) => [r.id, r])), [rhkList]);

  const auditKualitas = useMemo(
    () => auditKualitasLog(logs, rhkMap, folderUtama, hariIni),
    [logs, rhkMap, folderUtama, hariIni],
  );
  const evaluasiTw = useMemo(
    () => statusEvaluasiTriwulan(currentTw, tahun, hariIni),
    [currentTw, tahun, hariIni],
  );
  const jumlahDuplikat = auditKualitas.duplikatIds.size;
  const jumlahTanpaBukti = auditKualitas.tanpaBuktiIds.size;

  const filteredLogs = useMemo(
    () =>
      saringLog(logs, saringan, rhkMap, hariIni, {
        duplikatIds: auditKualitas.duplikatIds,
        tanpaBuktiIds: auditKualitas.tanpaBuktiIds,
      }),
    [logs, saringan, rhkMap, hariIni, auditKualitas],
  );

  const kunciFilter = useMemo(
    () => JSON.stringify({ currentTw, saringan, jumlah: filteredLogs.length }),
    [currentTw, saringan, filteredLogs.length],
  );
  const [paginasi, setPaginasi] = useState({ kunci: "", jumlah: LANGKAH_TAMPIL_LOG });
  const batasTampil = paginasi.kunci === kunciFilter ? paginasi.jumlah : LANGKAH_TAMPIL_LOG;
  const logsTampil = useMemo(() => filteredLogs.slice(0, batasTampil), [filteredLogs, batasTampil]);
  const adaLebihBanyak = logsTampil.length < filteredLogs.length;
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!adaLebihBanyak || typeof IntersectionObserver === "undefined") return;
    const el = sentinelRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        setPaginasi((prev) => {
          const dasar = prev.kunci === kunciFilter ? prev.jumlah : LANGKAH_TAMPIL_LOG;
          return {
            kunci: kunciFilter,
            jumlah: Math.min(filteredLogs.length, dasar + LANGKAH_TAMPIL_LOG),
          };
        });
      },
      { rootMargin: "300px" },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [adaLebihBanyak, filteredLogs.length, kunciFilter]);

  const scheduledCount = useMemo(
    () => logs.filter((l) => isTerjadwal(l, hariIni) && !l.is_holiday).length,
    [logs, hariIni],
  );

  const openEdit = (log: LogItem) => {
    setEditingLog(log);
    setIsEditOpen(true);
  };

  const openSequentialCopy = (startIndex = 0) => {
    setSequentialStartIndex(startIndex);
    setIsSequentialCopyOpen(true);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        icon="📝"
        title={`Log Harian ${tahun}`}
        description="Daftar log kegiatan harian yang siap disalin per kolom atau secara berurutan ke formulir portal SKP."
        actions={
          <>
            <Link
              href="/log/impor"
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-slate-200 bg-white text-[13px] font-medium text-slate-700 hover:bg-slate-50 transition-colors shadow-2xs"
              title="Impor log dari CSV/Excel atau PDF e-Kinerja"
            >
              <Upload className="size-3.5 text-slate-500" aria-hidden />
              <span>Impor</span>
            </Link>
            {rhkList.length > 0 && (
              <Link
                href={`/log/petakan?tahun=${tahun}`}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-slate-200 bg-white text-[13px] font-medium text-slate-700 hover:bg-slate-50 transition-colors shadow-2xs"
                title="Tinjau atau ubah hubungan log harian dengan RHK"
              >
                <Link2 className="size-3.5 text-slate-500" aria-hidden />
                <span>{jumlahMenunggu > 0 ? `Pilih RHK (${jumlahMenunggu}) →` : "Pilih RHK →"}</span>
              </Link>
            )}
            <TombolUnduh
              href={`/api/log/ekspor?tw=${currentTw !== "ALL" ? currentTw : ""}&tahun=${tahun}`}
              label="Ekspor CSV"
              namaCadangan={`log-${tahun}.csv`}
              title="Ekspor CSV untuk Excel / BKD"
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-slate-200 bg-white text-[13px] font-medium text-slate-700 hover:bg-slate-50 transition-colors shadow-2xs disabled:opacity-70"
            />
            {pernahBeli &&
              (URL_EKSTENSI ? (
                <a
                  href={URL_EKSTENSI}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-slate-200 bg-white text-[13px] font-medium text-slate-700 hover:bg-slate-50 transition-colors shadow-2xs"
                  title="Pasang ekstensi Chrome pengisi portal e-Kinerja"
                >
                  <Puzzle className="size-3.5 text-slate-500" aria-hidden />
                  <span>Ekstensi</span>
                </a>
              ) : (
                <Link
                  href="/integrasi#ekstensi"
                  className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-slate-200 bg-white text-[13px] font-medium text-slate-700 hover:bg-slate-50 transition-colors shadow-2xs"
                  title="Panduan & status ekstensi Chrome pengisi portal e-Kinerja"
                >
                  <Puzzle className="size-3.5 text-slate-500" aria-hidden />
                  <span>Ekstensi</span>
                </Link>
              ))}
            {filteredLogs.length > 0 && (
              <Button
                variant="white"
                size="sm"
                onClick={() => openSequentialCopy(0)}
                className="h-8 rounded-md px-2.5 gap-1.5 text-[13px] font-medium shadow-2xs"
              >
                <Layers className="size-3.5 text-slate-500" />
                <span>Salin Berurutan ({filteredLogs.length})</span>
              </Button>
            )}
            <Link
              href={`/realisasi?periode=${currentTw === "ALL" ? "Tahunan" : currentTw}&mode=kesiapan`}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-slate-200 bg-white text-[13px] font-medium text-slate-700 hover:bg-slate-50 transition-colors shadow-2xs"
              title="Periksa kesiapan RHK, narasi realisasi, dan bukti dukung"
            >
              <ClipboardCheck className="size-3.5 text-slate-500" aria-hidden />
              <span>Mode Kesiapan</span>
            </Link>
            <Link href="/catat">
              <Button variant="blue" size="sm" className="h-8 rounded-md gap-1.5 text-[13px]">
                <Sparkles className="size-3.5" />
                <span>Catat Baru</span>
              </Button>
            </Link>
          </>
        }
      />

      {tabTampilan}

      {(jumlahDuplikat > 0 || jumlahTanpaBukti > 0) && (
        <Callout icon="🔎" tone={evaluasiTw.mendekatiEvaluasi ? "yellow" : "blue"}>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
            <p className="text-slate-800">
              {evaluasiTw.mendekatiEvaluasi && evaluasiTw.label ? (
                <>
                  <strong>{evaluasiTw.label}:</strong>{" "}
                </>
              ) : (
                <>
                  <strong>Pemeriksaan kualitas log:</strong>{" "}
                </>
              )}
              {jumlahDuplikat > 0 && (
                <span>
                  <strong>{jumlahDuplikat} log</strong> terdeteksi kemungkinan duplikat
                </span>
              )}
              {jumlahDuplikat > 0 && jumlahTanpaBukti > 0 && " dan "}
              {jumlahTanpaBukti > 0 && (
                <span>
                  <strong>{jumlahTanpaBukti} log</strong> belum memiliki bukti dukung
                </span>
              )}
              .
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {jumlahDuplikat > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedCategory(selectedCategory === "Duplikat" ? "ALL" : "Duplikat")}
                  className="font-medium text-blue-700 hover:underline"
                >
                  {selectedCategory === "Duplikat" ? "Tampilkan semua" : `Saring Duplikat (${jumlahDuplikat})`}
                </button>
              )}
              {jumlahTanpaBukti > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedCategory(selectedCategory === "TanpaBukti" ? "ALL" : "TanpaBukti")}
                  className="font-medium text-blue-700 hover:underline"
                >
                  {selectedCategory === "TanpaBukti"
                    ? "Tampilkan semua"
                    : `Saring Tanpa Bukti (${jumlahTanpaBukti})`}
                </button>
              )}
              <Link
                href={`/realisasi?periode=${currentTw === "ALL" ? "Tahunan" : currentTw}&mode=kesiapan`}
                className="font-medium text-blue-700 hover:underline"
              >
                Mode Kesiapan →
              </Link>
            </div>
          </div>
        </Callout>
      )}

      {panelChat}

      {/* Triwulan tabs */}
      <div className="border-b border-slate-200">
        <ViewTabs>
          {PILIHAN_TW.map((p) => {
            const active = currentTw === p.id;
            return (
              <ViewTab
                key={p.id}
                active={active}
                onClick={() => router.push(`/log${tulisSaringan({ ...saringan, bln: 0 }, new URLSearchParams({ tw: p.id }))}`)}
              >
                {p.id}
              </ViewTab>
            );
          })}
        </ViewTabs>
      </div>

      {/* Filter and search bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="size-4 text-slate-400 absolute left-2.5 top-2 select-none" />
          <input
            id="cari-log"
            name="cari-log"
            type="search"
            placeholder="Cari aktivitas atau deskripsi..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={`${inputClass} pl-8 h-8 text-[13px]`}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {rhkList.length > 0 && (
            <select
              id="filter-rhk"
              name="filter-rhk"
              value={selectedRhkId}
              onChange={(e) => setSelectedRhkId(e.target.value)}
              className={`${selectClass} text-[13px] h-8 max-w-[220px]`}
              aria-label="Filter RHK"
            >
              <option value="ALL">Semua RHK</option>
              {rhkList.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} — {r.short_title || r.title}
                </option>
              ))}
            </select>
          )}

          {bulanTw.length > 0 && (
            <select
              id="filter-bulan"
              name="filter-bulan"
              value={saringan.bln}
              onChange={(e) => ubahSaringan({ bln: Number(e.target.value) })}
              className={`${selectClass} text-[13px] h-8 w-auto`}
              aria-label="Filter bulan"
            >
              <option value={0}>Semua bulan</option>
              {bulanTw.map((b) => (
                <option key={b} value={b}>
                  {NAMA_BULAN[b - 1]}
                </option>
              ))}
            </select>
          )}

          <select
            id="urutkan-log"
            name="urutkan-log"
            value={saringan.urut}
            onChange={(e) => ubahSaringan({ urut: e.target.value as UrutanLog })}
            className={`${selectClass} text-[13px] h-8 w-auto`}
            aria-label="Urutkan log"
          >
            {Object.entries(URUTAN_LOG).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 overflow-x-auto">
            <Pill
              active={selectedCategory === "ALL"}
              onClick={() => setSelectedCategory("ALL")}
            >
              Semua
            </Pill>
            <Pill
              active={selectedCategory === "Utama"}
              onClick={() => setSelectedCategory("Utama")}
            >
              Utama
            </Pill>
            <Pill
              active={selectedCategory === "Tambahan"}
              onClick={() => setSelectedCategory("Tambahan")}
            >
              Tambahan
            </Pill>
            {scheduledCount > 0 && (
              <Pill
                active={selectedCategory === "Terjadwal"}
                onClick={() => setSelectedCategory("Terjadwal")}
              >
                Terjadwal ({scheduledCount})
              </Pill>
            )}
            <Pill
              active={selectedCategory === "Libur"}
              onClick={() => setSelectedCategory("Libur")}
            >
              Libur
            </Pill>
            {(jumlahMenunggu > 0 || selectedCategory === "Menunggu") && (
              <Pill
                active={selectedCategory === "Menunggu"}
                onClick={() => setSelectedCategory("Menunggu")}
              >
                Menunggu RHK ({jumlahMenunggu})
              </Pill>
            )}
            {(jumlahDuplikat > 0 || selectedCategory === "Duplikat") && (
              <Pill
                active={selectedCategory === "Duplikat"}
                onClick={() => setSelectedCategory("Duplikat")}
              >
                Duplikat ({jumlahDuplikat})
              </Pill>
            )}
            {(jumlahTanpaBukti > 0 || selectedCategory === "TanpaBukti") && (
              <Pill
                active={selectedCategory === "TanpaBukti"}
                onClick={() => setSelectedCategory("TanpaBukti")}
              >
                Tanpa Bukti ({jumlahTanpaBukti})
              </Pill>
            )}
          </div>
        </div>
      </div>

      {/* Status counter bar */}
      <div className="flex items-center justify-between text-[13px] text-slate-500 px-1">
        <span>
          Menampilkan <strong className="text-slate-800">{filteredLogs.length}</strong> log kegiatan
          {scheduledCount > 0 ? ` (${scheduledCount} terjadwal)` : ""}
        </span>
        <div className="flex flex-wrap items-center gap-3">
          {rhkList.length > 0 && logBulanAktif.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const sumber = logBulanMenunggu.length > 0 ? logBulanMenunggu : logBulanAktif;
                setTargetHubungkan({
                  judul: `Hubungkan RHK Bulan ${NAMA_BULAN[bulanAktif - 1]} ${tahun}`,
                  keterangan:
                    logBulanMenunggu.length > 0
                      ? `${logBulanMenunggu.length} log menunggu RHK di bulan ${NAMA_BULAN[bulanAktif - 1]}. Gunakan "Usulkan dengan AI" atau pilih manual.`
                      : `Tinjau atau ubah hubungan RHK untuk ${logBulanAktif.length} log kerja pada bulan ${NAMA_BULAN[bulanAktif - 1]}.`,
                  logs: sumber,
                });
              }}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-blue-700 hover:underline"
            >
              <Sparkles className="size-3.5" aria-hidden />
              <span>
                Hubungkan RHK {NAMA_BULAN[bulanAktif - 1]} (AI)
                {logBulanMenunggu.length > 0 ? ` · ${logBulanMenunggu.length}` : ""}
              </span>
            </button>
          )}
          {adaSaringan(saringan) && (
            <button
              type="button"
              onClick={() => ubahSaringan({ ...SARINGAN_AWAL, urut: saringan.urut })}
              className="text-[12px] text-blue-600 hover:underline"
            >
              Hapus semua filter
            </button>
          )}
        </div>
      </div>

      {/* Table / List */}
      {filteredLogs.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-slate-500">
          <p className="text-[14px]">
            {logs.length === 0
              ? `Belum ada log kegiatan pada ${currentTw === "ALL" ? `tahun ${tahun}` : currentTw}.`
              : "Tidak ada log yang sesuai dengan filter pencarian."}
          </p>
          <div className="mt-3">
            <Link
              href="/catat"
              className="inline-flex items-center gap-1 text-[13px] font-medium text-blue-600 hover:underline"
            >
              <span>Ceritakan kegiatan Anda</span>
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {logsTampil.map((log, idx) => {
            const rhk = log.rhk_id ? rhkMap.get(log.rhk_id) : null;
            const scheduled = isTerjadwal(log, hariIni);

            const fields: { label: string; nilai: string; jenis: JenisBidangPortal; wajib: boolean }[] =
              log.is_holiday
                ? [
                    { label: "Tanggal", nilai: log.tanggal, jenis: "tanggal", wajib: true },
                    { label: "Keterangan", nilai: log.nama_aktivitas, jenis: "aktivitas", wajib: true },
                  ]
                : [
                    { label: "Tanggal", nilai: log.tanggal, jenis: "tanggal", wajib: true },
                    { label: "Aktivitas", nilai: log.nama_aktivitas, jenis: "aktivitas", wajib: true },
                    ...(log.indikator_teks
                      ? [{ label: "Output SKP", nilai: log.indikator_teks, jenis: "indikator" as const, wajib: false }]
                      : []),
                    { label: "Deskripsi", nilai: log.deskripsi, jenis: "deskripsi", wajib: true },
                    { label: "Kuantitas", nilai: log.kuantitas ? `${log.kuantitas}` : "1", jenis: "kuantitas", wajib: true },
                    { label: "Satuan", nilai: log.satuan || "Kegiatan", jenis: "satuan", wajib: true },
                  ];
            const buktiLog = log.is_holiday ? "" : teksBukti(log, rhk?.link_bukti, folderUtama);
            const auditPortal = periksaFormatLogPortal({ ...log, bukti: buktiLog || null });
            const ringkasanPortal = auditPortal.peringatan.map((p) => p.pesan).join(" · ");

            return (
              <div
                key={log.id}
                className={`rounded-lg border bg-white p-4 transition-all hover:border-slate-300 [content-visibility:auto] [contain-intrinsic-size:auto_240px] ${
                  log.menunggu_rhk
                    ? "border-amber-200 bg-amber-50/20"
                    : scheduled
                      ? "border-blue-200/80 bg-blue-50/20"
                      : "border-slate-200"
                }`}
              >
                {/* Header row */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5 text-[13px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-800">
                      {namaHari(log.tanggal)}, {log.tanggal}
                    </span>

                    {scheduled && (
                      <Tag color="blue">
                        <Clock className="size-3" />
                        <span>Terjadwal</span>
                      </Tag>
                    )}

                    {log.is_holiday ? (
                      <Tag color="gray">Libur / Cuti</Tag>
                    ) : rhk ? (
                      <Tag color={rhk.code.startsWith("U") ? "green" : "orange"}>
                        {rhk.code} · {rhk.short_title || rhk.title}
                      </Tag>
                    ) : log.menunggu_rhk ? (
                      <Tag color="blue">Menunggu RHK</Tag>
                    ) : (
                      <Tag color="default">RHK Umum</Tag>
                    )}

                    {log.diinput_portal_at && (
                      <Tag color="blue">
                        <Check className="size-3" />
                        <span>Sudah di portal</span>
                      </Tag>
                    )}

                    {auditKualitas.duplikatIds.has(log.id) && (
                      <Tag color="yellow">Kemungkinan Duplikat</Tag>
                    )}

                    {auditKualitas.tanpaBuktiIds.has(log.id) && (
                      <Tag color="red">Tanpa Bukti</Tag>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {!log.is_holiday && rhkList.length > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setTargetHubungkan({
                              judul: `Hubungkan dengan RHK · ${log.tanggal}`,
                              keterangan: `Pilih RHK atau gunakan AI untuk aktivitas "${log.nama_aktivitas}".`,
                              logs: [log],
                            })
                          }
                          className={`inline-flex items-center gap-1 text-[12px] ${
                            log.menunggu_rhk || !log.rhk_id
                              ? "font-medium text-blue-700 hover:text-blue-900"
                              : "text-slate-500 hover:text-blue-700"
                          }`}
                          title="Hubungkan log harian ini ke RHK dengan AI atau pilih manual"
                        >
                          <Link2 className="size-3.5" />
                          <span>{log.menunggu_rhk || !log.rhk_id ? "Hubungkan dengan RHK" : "Ganti RHK"}</span>
                        </button>
                        <span className="text-slate-300">|</span>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => openSequentialCopy(idx)}
                      className="inline-flex items-center gap-1 text-[12px] text-slate-500 hover:text-slate-800"
                      title={
                        auditPortal.peringatan.length > 0
                          ? `Salin Berurutan (${auditPortal.peringatan.length} catatan format portal: ${ringkasanPortal})`
                          : "Salin Berurutan mulai dari entri ini"
                      }
                    >
                      <Copy className="size-3.5" />
                      <span>Salin Berurutan</span>
                      {auditPortal.peringatan.length > 0 && (
                        <span
                          data-peringatan-portal={auditPortal.peringatan.length}
                          className={`inline-flex items-center gap-0.5 rounded px-1 text-[10px] font-semibold ${
                            auditPortal.jumlahKritis > 0
                              ? "bg-red-100 text-red-800"
                              : "bg-amber-100 text-amber-900"
                          }`}
                        >
                          <AlertTriangle className="size-2.5 shrink-0" aria-hidden="true" />
                          <span>{auditPortal.peringatan.length}</span>
                        </span>
                      )}
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={() => openEdit(log)}
                      className="inline-flex items-center gap-1 text-[12px] text-slate-500 hover:text-blue-600"
                      title="Ubah entri ini"
                    >
                      <Edit className="size-3.5" />
                      <span>Ubah</span>
                    </button>
                    <span className="text-slate-300">|</span>
                    <TombolHapusLog id={log.id} judul={log.nama_aktivitas} />
                  </div>
                </div>

                {/* Field rows */}
                <dl className="mt-3 space-y-2">
                  {fields.map(({ label, nilai, jenis, wajib }) => {
                    const kosongWajib = wajib && (!nilai.trim() || nilai.trim() === "-");
                    return (
                      <div key={label} className="flex items-start gap-3 text-[13px]">
                        <dt className="w-24 shrink-0 pt-0.5 text-[12px] text-slate-500 font-medium">
                          {label}
                        </dt>
                        <dd className="flex flex-1 items-start justify-between gap-2 whitespace-pre-wrap text-slate-700 leading-relaxed select-all">
                          <span className="inline-flex flex-wrap items-center gap-1.5">
                            <span>{nilai || "—"}</span>
                            {kosongWajib && <Tag color="red">Wajib di portal</Tag>}
                          </span>
                          {nilai && <TombolSalin nilai={nilai} label={label.toLowerCase()} jenisPortal={jenis} wajibPortal={wajib} />}
                        </dd>
                      </div>
                    );
                  })}

                  {/* Bukti dukung row */}
                  {(() => {
                    if (!buktiLog) return null;
                    const sumber = tautanBukti(log, rhk?.link_bukti, folderUtama)?.sumber;
                    return (
                      <div className="flex items-start gap-3 text-[13px] pt-1 border-t border-slate-100/60">
                        <dt className="w-24 shrink-0 pt-0.5 text-[12px] text-slate-500 font-medium">
                          Bukti Dukung
                        </dt>
                        <dd className="flex flex-1 items-start justify-between gap-2 text-slate-600 text-[12px] select-all">
                          <span className="min-w-0 break-all">
                            {buktiLog}
                            {sumber && sumber !== "log" && (
                              <span className="ml-1 text-slate-500">
                                ({sumber === "rhk" ? "folder RHK" : "folder utama"})
                              </span>
                            )}
                          </span>
                          <TombolSalin nilai={buktiLog} label="bukti dukung" jenisPortal="bukti" />
                        </dd>
                      </div>
                    );
                  })()}
                </dl>
              </div>
            );
          })}

          {adaLebihBanyak && (
            <div ref={sentinelRef} className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <Button
                type="button"
                variant="white"
                size="sm"
                onClick={() =>
                  setPaginasi({
                    kunci: kunciFilter,
                    jumlah: Math.min(filteredLogs.length, batasTampil + LANGKAH_TAMPIL_LOG),
                  })
                }
                className="h-8 rounded-md px-3 text-[13px] font-medium shadow-2xs"
              >
                Tampilkan lebih banyak ({filteredLogs.length - logsTampil.length} tersisa)
              </Button>
              <Button
                type="button"
                variant="hint"
                size="sm"
                onClick={() => setPaginasi({ kunci: kunciFilter, jumlah: filteredLogs.length })}
                className="h-8 rounded-md px-3 text-[13px]"
              >
                Tampilkan semua
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Edit Dialog */}
      {isEditOpen && (
        <DialogEditLog
          log={editingLog}
          rhkList={rhkList}
          open={isEditOpen}
          onOpenChange={setIsEditOpen}
          onSaved={() => router.refresh()}
        />
      )}

      {/* Sequential Copy Dialog */}
      {isSequentialCopyOpen && (
        <DialogSalinBerurutan
          logs={filteredLogs}
          rhkMap={rhkMap}
          folderUtama={folderUtama}
          initialIndex={sequentialStartIndex}
          open={isSequentialCopyOpen}
          onOpenChange={setIsSequentialCopyOpen}
        />
      )}

      {/* Link to RHK Dialog (per log or active month) */}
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
