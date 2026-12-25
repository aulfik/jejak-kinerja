"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  Check,
  CheckCircle2,
  FileText,
  Pause,
  Play,
  Send,
  Sparkles,
} from "lucide-react";

type MenuKunci = "beranda" | "catat" | "log" | "realisasi" | "rencana";

interface BabDemo {
  id: "impor" | "catat" | "draf" | "realisasi" | "salin";
  label: string;
  durasi: number;
  menuAktif: MenuKunci;
  rute: string;
}

const BAB_DEMO: readonly BabDemo[] = [
  {
    id: "impor",
    label: "Impor SKP",
    durasi: 4600,
    menuAktif: "rencana",
    rute: "jejakkinerja.id/rencana/impor",
  },
  {
    id: "catat",
    label: "Catat",
    durasi: 5600,
    menuAktif: "catat",
    rute: "jejakkinerja.id/catat",
  },
  {
    id: "draf",
    label: "Draf Log",
    durasi: 5400,
    menuAktif: "log",
    rute: "jejakkinerja.id/catat",
  },
  {
    id: "realisasi",
    label: "Realisasi",
    durasi: 5400,
    menuAktif: "realisasi",
    rute: "jejakkinerja.id/realisasi",
  },
  {
    id: "salin",
    label: "Salin e-SKP",
    durasi: 5200,
    menuAktif: "log",
    rute: "portal.ekinerja · Ekstensi Jejak Kinerja",
  },
] as const;

const MENU_SIDEBAR: readonly { kunci: MenuKunci; label: string }[] = [
  { kunci: "beranda", label: "Beranda" },
  { kunci: "catat", label: "Catat" },
  { kunci: "log", label: "Log Harian" },
  { kunci: "realisasi", label: "Realisasi" },
  { kunci: "rencana", label: "Rencana SKP" },
];

const DAFTAR_RHK_IMPOR = [
  {
    kode: "U-1",
    judul: "Telaahan Staf & Kebijakan Layanan",
    target: "12 Dokumen",
    munculPada: 0.45,
  },
  {
    kode: "U-2",
    judul: "Pemutakhiran SOP Layanan Unit",
    target: "8 Dokumen",
    munculPada: 0.58,
  },
  {
    kode: "U-3",
    judul: "Fasilitasi Rapat & Koordinasi Lintas Unit",
    target: "24 Kegiatan",
    munculPada: 0.7,
  },
] as const;

const TEKS_CATAT =
  "Tadi pagi menyelesaikan 2 telaahan staf tata kelola layanan, siang rapat revisi SOP dengan bidang teknis";

const TEKS_REALISASI =
  "Tersusun 3 dokumen telaahan staf tata kelola layanan pada Triwulan III, meliputi penyederhanaan alur perizinan, penyesuaian standar waktu konsultasi, dan integrasi arsip digital. Bukti dukung: Naskah Telaahan Staf dan Nota Dinas.";

function clamp01(nilai: number): number {
  return Math.max(0, Math.min(1, nilai));
}

function AdeganImpor({ progres }: { progres: number }) {
  const persenEkstrak = Math.round(clamp01((progres - 0.12) / 0.3) * 100);
  const ekstrakSelesai = progres >= 0.42;

  return (
    <div className="flex h-full flex-col justify-between gap-3">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[13px] font-semibold text-slate-900">Impor Rencana SKP 2026</p>
          <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
            PDF / Teks
          </span>
        </div>

        <div
          className={`rounded-lg border border-slate-200 bg-slate-50/70 p-3 transition-opacity duration-200 ${
            progres >= 0.05 ? "opacity-100" : "opacity-40"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <FileText className="size-4 shrink-0 text-blue-600" />
              <span className="truncate text-[12px] font-medium text-slate-800">
                Rencana-SKP-2026.pdf · 184 KB
              </span>
            </div>
            <span className="shrink-0 text-[11px] font-medium text-slate-600 tabular-nums">
              {persenEkstrak}%
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-blue-600"
              style={{ width: `${persenEkstrak}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-slate-600">
            {ekstrakSelesai ? "6 RHK berhasil diekstrak" : "Membaca RHK dan indikator..."}
          </p>
        </div>

        <div className="space-y-2">
          {DAFTAR_RHK_IMPOR.map((rhk) => {
            const tampil = progres >= rhk.munculPada;
            return (
              <div
                key={rhk.kode}
                className={`flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 transition-all duration-200 ${
                  tampil ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0"
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="shrink-0 rounded bg-blue-50 px-1.5 py-0.5 text-[11px] font-semibold text-blue-800">
                    {rhk.kode}
                  </span>
                  <span className="truncate text-[12px] font-medium text-slate-800">
                    {rhk.judul}
                  </span>
                </div>
                <span className="shrink-0 text-[11px] text-slate-600">{rhk.target}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div
        className={`flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[12px] font-medium text-emerald-800 transition-opacity duration-200 ${
          progres >= 0.82 ? "opacity-100" : "opacity-0"
        }`}
      >
        <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
        <span>Siap dipakai untuk mencatat kegiatan harian</span>
      </div>
    </div>
  );
}

function AdeganCatat({ progres }: { progres: number }) {
  const faseKetik = progres < 0.58;
  const rasioKetik = clamp01(progres / 0.54);
  const panjangKetik = Math.floor(TEKS_CATAT.length * rasioKetik);
  const isiInput = faseKetik ? TEKS_CATAT.slice(0, panjangKetik) : "";
  const pesanTerkirim = progres >= 0.58;
  const sedangMemproses = progres >= 0.62 && progres < 0.8;
  const balasanSiap = progres >= 0.8;

  return (
    <div className="flex h-full flex-col justify-between gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] font-semibold text-slate-900">Catat Kegiatan</p>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
            Juga di Telegram &amp; MCP
          </span>
          <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-800">
            Asisten AI
          </span>
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-hidden">
        {pesanTerkirim && (
          <div className="flex justify-end">
            <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-blue-600 px-3.5 py-2.5 text-[12px] leading-relaxed text-white shadow-xs">
              {TEKS_CATAT}
            </div>
          </div>
        )}

        {sedangMemproses && (
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[12px] text-slate-700 w-fit">
            <Sparkles className="size-3.5 text-blue-600" />
            <span>Memetakan kegiatan ke RHK...</span>
            <span className="inline-flex items-center gap-0.5">
              <span className="jk-dot size-1 rounded-full bg-slate-500" />
              <span className="jk-dot jk-dot-2 size-1 rounded-full bg-slate-500" />
              <span className="jk-dot jk-dot-3 size-1 rounded-full bg-slate-500" />
            </span>
          </div>
        )}

        {balasanSiap && (
          <div className="max-w-[92%] space-y-2 rounded-2xl rounded-bl-sm border border-slate-200 bg-slate-50 p-3 text-[12px] text-slate-800">
            <p className="leading-relaxed">
              Dua kegiatan dipetakan ke RHK U-1 dan U-3. Periksa draf sebelum disimpan.
            </p>
            <div className="flex flex-wrap gap-1.5">
              <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-800">
                U-1 · 2 Dokumen
              </span>
              <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-800">
                U-3 · 1 Kegiatan
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-xs">
        <p className="min-w-0 flex-1 truncate text-[12px] text-slate-700">
          {isiInput ? (
            <>
              <span>{isiInput}</span>
              <span className="jk-kursor-kedip ml-0.5 inline-block h-3.5 w-0.5 bg-blue-600 align-middle" />
            </>
          ) : (
            <span className="text-slate-400">Ceritakan kegiatan Anda hari ini...</span>
          )}
        </p>
        <span
          className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
            isiInput.length > 0
              ? "bg-blue-600 text-white"
              : "bg-slate-100 text-slate-400"
          }`}
        >
          <Send className="size-3" />
          <span>Kirim</span>
        </span>
      </div>
    </div>
  );
}

function AdeganDrafLog({ progres }: { progres: number }) {
  const satuTersimpan = progres >= 0.42;
  const duaTersimpan = progres >= 0.62;
  const toastMuncul = progres >= 0.72;

  return (
    <div className="relative flex h-full flex-col justify-between gap-3">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[13px] font-semibold text-slate-900">
            Draf Log Harian · 15 Okt 2026
          </p>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
            2 entri
          </span>
        </div>

        <div className="space-y-2.5">
          <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-1.5">
                  <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[11px] font-semibold text-blue-800">
                    U-1
                  </span>
                  <span className="text-[11px] font-medium text-slate-600">2 Dokumen</span>
                </div>
                <p className="truncate text-[12px] font-semibold text-slate-900">
                  Menyusun telaahan staf peningkatan tata kelola layanan unit
                </p>
                <p className="truncate text-[11px] text-slate-600">
                  Bukti: Naskah Telaahan Staf, Nota Dinas
                </p>
              </div>
              {satuTersimpan ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800">
                  <Check className="size-3" />
                  <span>Tersimpan</span>
                </span>
              ) : (
                <span className="shrink-0 rounded-md bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white">
                  Setujui &amp; Simpan
                </span>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-1.5">
                  <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[11px] font-semibold text-blue-800">
                    U-3
                  </span>
                  <span className="text-[11px] font-medium text-slate-600">1 Kegiatan</span>
                </div>
                <p className="truncate text-[12px] font-semibold text-slate-900">
                  Rapat koordinasi pemutakhiran SOP bersama bidang teknis
                </p>
                <p className="truncate text-[11px] text-slate-600">
                  Bukti: Daftar Hadir, Notula Rapat
                </p>
              </div>
              {duaTersimpan ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800">
                  <Check className="size-3" />
                  <span>Tersimpan</span>
                </span>
              ) : (
                <span className="shrink-0 rounded-md bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white">
                  Setujui &amp; Simpan
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      <div
        className={`self-end rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-medium text-emerald-800 shadow-xs transition-all duration-200 ${
          toastMuncul ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"
        }`}
      >
        2 log harian masuk ke daftar Oktober 2026
      </div>
    </div>
  );
}

function AdeganRealisasi({ progres }: { progres: number }) {
  const sedangMenyusun = progres >= 0.16 && progres < 0.32;
  const rasioTeks = clamp01((progres - 0.3) / 0.48);
  const panjangNarasi = Math.floor(TEKS_REALISASI.length * rasioTeks);
  const tampilNarasi = progres >= 0.3;
  const verifikasiMuncul = progres >= 0.8;

  return (
    <div className="flex h-full flex-col justify-between gap-3">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <p className="text-[13px] font-semibold text-slate-900">
              Realisasi Triwulan III · 2026
            </p>
            <span className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-800">
              RHK U-1 · 12 log
            </span>
          </div>
          <span
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
              progres >= 0.08 && progres < 0.24
                ? "bg-blue-700 text-white ring-2 ring-blue-300"
                : "bg-blue-600 text-white"
            }`}
          >
            <Sparkles className="size-3" />
            <span>Susun narasi</span>
          </span>
        </div>

        {sedangMenyusun && (
          <div className="rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2 text-[12px] font-medium text-blue-900">
            Merangkum 12 log harian...
          </div>
        )}

        <div
          className={`rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 transition-opacity duration-200 ${
            tampilNarasi ? "opacity-100" : "opacity-40"
          }`}
        >
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Draf Narasi Realisasi
          </p>
          <p className="text-[12px] leading-relaxed text-slate-800">
            {tampilNarasi ? (
              <>
                <span>{TEKS_REALISASI.slice(0, panjangNarasi)}</span>
                {rasioTeks < 1 && (
                  <span className="jk-kursor-kedip ml-0.5 inline-block h-3.5 w-0.5 bg-blue-600 align-middle" />
                )}
              </>
            ) : (
              <span className="text-slate-400">Menunggu ringkasan log triwulan...</span>
            )}
          </p>
        </div>
      </div>

      <div
        className={`flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[12px] font-medium text-emerald-800 transition-opacity duration-200 ${
          verifikasiMuncul ? "opacity-100" : "opacity-0"
        }`}
      >
        <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
        <span>Angka dan bukti bersumber dari log Anda · Tanpa karangan</span>
      </div>
    </div>
  );
}

function AdeganSalin({ progres }: { progres: number }) {
  const mulaiIsi = progres >= 0.22;
  const isiRhk = progres >= 0.32;
  const isiAktivitas = progres >= 0.48;
  const isiKuantitas = progres >= 0.62;
  const selesaiIsi = progres >= 0.76;

  return (
    <div className="flex h-full flex-col justify-between gap-3">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[13px] font-semibold text-slate-900">
            Salin Berurutan &amp; Ekstensi e-SKP
          </p>
          <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
            Chrome Extension
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-700">Antrean Entri</span>
              <span
                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                  mulaiIsi ? "bg-blue-700 text-white" : "bg-blue-600 text-white"
                }`}
              >
                Isi ke portal
              </span>
            </div>
            <div className="space-y-1.5 text-[11px]">
              <div className="rounded-md border border-blue-200 bg-white px-2.5 py-1.5 font-medium text-slate-800">
                1. Telaahan staf tata kelola
              </div>
              <div className="rounded-md border border-slate-200 bg-white/80 px-2.5 py-1.5 text-slate-600">
                2. Rapat revisi SOP
              </div>
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
            <span className="block text-[11px] font-semibold text-slate-700">
              Formulir Portal e-Kinerja
            </span>
            <div className="space-y-1.5 text-[11px]">
              <div className="rounded border border-slate-200 bg-slate-50 px-2 py-1">
                <span className="text-slate-500">RHK: </span>
                <span className="font-medium text-slate-800">
                  {isiRhk ? "[U-1] Telaahan Staf & Kebijakan" : "—"}
                </span>
              </div>
              <div className="truncate rounded border border-slate-200 bg-slate-50 px-2 py-1">
                <span className="text-slate-500">Aktivitas: </span>
                <span className="font-medium text-slate-800">
                  {isiAktivitas ? "Menyusun telaahan staf layanan" : "—"}
                </span>
              </div>
              <div className="truncate rounded border border-slate-200 bg-slate-50 px-2 py-1">
                <span className="text-slate-500">Kuantitas &amp; Bukti: </span>
                <span className="font-medium text-slate-800">
                  {isiKuantitas ? "2 Dokumen · Naskah Telaahan" : "—"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div
        className={`flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[12px] font-medium text-emerald-800 transition-opacity duration-200 ${
          selesaiIsi ? "opacity-100" : "opacity-0"
        }`}
      >
        <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
        <span>Entri 1/2 terisi di portal e-SKP · Siap lanjut ke entri berikutnya</span>
      </div>
    </div>
  );
}

const subscribeReducedMotion = (cb: () => void) => {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return () => {};
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener?.("change", cb);
  return () => mq.removeEventListener?.("change", cb);
};
const getReducedMotion = () =>
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
    : false;

export function DemoOtomatisBeranda() {
  const reducedMotion = useSyncExternalStore(subscribeReducedMotion, getReducedMotion, () => false);
  const [indeksBab, setIndeksBab] = useState(0);
  const [progres, setProgres] = useState(0);
  const [dijedaManual, setDijedaManual] = useState<boolean | null>(null);
  const [terlihatDiLayar, setTerlihatDiLayar] = useState(true);

  const dijeda = dijedaManual ?? reducedMotion;
  const progresTampil = dijedaManual === null && reducedMotion ? 0.88 : progres;

  const rootRef = useRef<HTMLDivElement>(null);
  const elapsedRef = useRef(0);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if (typeof window.IntersectionObserver === "function" && rootRef.current) {
      const observer = new IntersectionObserver(
        (entries) => {
          const entri = entries[0];
          if (entri) {
            setTerlihatDiLayar(entri.isIntersecting);
          }
        },
        { threshold: 0.15 },
      );
      observer.observe(rootRef.current);
      return () => observer.disconnect();
    }
  }, []);

  useEffect(() => {
    if (dijeda || !terlihatDiLayar) return;

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const delta = Math.min(now - lastTime, 100);
      lastTime = now;

      const durasiBab = BAB_DEMO[indeksBab].durasi;
      elapsedRef.current += delta;

      if (elapsedRef.current >= durasiBab) {
        elapsedRef.current = 0;
        setProgres(0);
        setIndeksBab((prev) => (prev + 1) % BAB_DEMO.length);
        return;
      }

      setProgres(Math.min(elapsedRef.current / durasiBab, 1));
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [dijeda, terlihatDiLayar, indeksBab]);

  const pilihBab = (indeks: number) => {
    setIndeksBab(indeks);
    if (dijeda) {
      elapsedRef.current = BAB_DEMO[indeks].durasi * 0.88;
      setProgres(0.88);
      setDijedaManual(true);
    } else {
      elapsedRef.current = 0;
      setProgres(0);
    }
  };

  const toggleJeda = () => {
    if (dijeda) {
      if (progresTampil >= 0.99) {
        elapsedRef.current = 0;
        setProgres(0);
      } else {
        elapsedRef.current = progresTampil * BAB_DEMO[indeksBab].durasi;
      }
      setDijedaManual(false);
    } else {
      setDijedaManual(true);
    }
  };

  const babAktif = BAB_DEMO[indeksBab];

  return (
    <div ref={rootRef} className="w-full min-w-0">
      <p className="sr-only">
        Video demo otomatis Jejak Kinerja dalam lima tahap: mengimpor file PDF Rencana SKP untuk mengekstrak RHK,
        menceritakan kegiatan harian lewat chat, menyetujui draf log harian, menyusun narasi realisasi triwulan,
        dan menyalin entri ke portal e-Kinerja secara berurutan.
      </p>

      {/* Bingkai jendela desktop dekoratif */}
      <div
        aria-hidden="true"
        inert={true}
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg"
      >
        <div className="flex h-9 items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3.5">
          <div className="flex shrink-0 items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-slate-300" />
            <span className="size-2.5 rounded-full bg-slate-300" />
            <span className="size-2.5 rounded-full bg-slate-300" />
          </div>
          <div className="min-w-0 truncate rounded-md border border-slate-200/80 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
            {babAktif.rute}
          </div>
          <span className="hidden shrink-0 text-[10px] font-medium text-slate-500 sm:inline-flex">
            Simulasi
          </span>
        </div>

        <div className="flex h-[390px] overflow-hidden bg-white sm:h-[420px]">
          <aside className="hidden w-44 shrink-0 flex-col justify-between border-r border-slate-200 bg-slate-50/80 p-3 md:flex">
            <div className="space-y-3">
              <div className="flex items-center gap-2 px-1.5">
                <span className="flex size-5 shrink-0 items-center justify-center rounded bg-slate-200 text-[10px] font-semibold text-slate-700">
                  RK
                </span>
                <span className="truncate text-[12px] font-semibold text-slate-800">
                  Jejak Kinerja · 2026
                </span>
              </div>

              <div className="space-y-0.5">
                {MENU_SIDEBAR.map((item) => {
                  const aktif = item.kunci === babAktif.menuAktif;
                  return (
                    <div
                      key={item.kunci}
                      className={`rounded-md px-2.5 py-1.5 text-[12px] ${
                        aktif
                          ? "bg-blue-50 font-semibold text-blue-800"
                          : "text-slate-600"
                      }`}
                    >
                      {item.label}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-slate-200 pt-2.5 px-1.5">
              <p className="truncate text-[11px] font-semibold text-slate-800">
                Rina Kartika, S.E.
              </p>
              <p className="truncate text-[10px] text-slate-500">Analis Kebijakan</p>
            </div>
          </aside>

          <div className="relative min-w-0 flex-1 overflow-hidden p-4 sm:p-5">
            {babAktif.id === "impor" && <AdeganImpor progres={progresTampil} />}
            {babAktif.id === "catat" && <AdeganCatat progres={progresTampil} />}
            {babAktif.id === "draf" && <AdeganDrafLog progres={progresTampil} />}
            {babAktif.id === "realisasi" && <AdeganRealisasi progres={progresTampil} />}
            {babAktif.id === "salin" && <AdeganSalin progres={progresTampil} />}
          </div>
        </div>
      </div>

      {/* Bilah kontrol bab + tombol jeda/putar */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <div
          role="group"
          aria-label="Pilih bab demo"
          className="flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1 shadow-xs"
        >
          {BAB_DEMO.map((bab, indeks) => {
            const aktif = indeks === indeksBab;
            return (
              <button
                key={bab.id}
                type="button"
                aria-current={aktif ? "step" : undefined}
                onClick={() => pilihBab(indeks)}
                className={`relative overflow-hidden rounded-lg px-3 py-1.5 text-[12px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50 sm:text-[13px] ${
                  aktif
                    ? "bg-blue-50 font-semibold text-blue-950"
                    : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {aktif && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 bg-blue-200/70 transition-none"
                    style={{ width: `${Math.round(progresTampil * 100)}%` }}
                  />
                )}
                <span className="relative z-10">{bab.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={toggleJeda}
          aria-label={dijeda ? "Putar demo" : "Jeda demo"}
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-xs transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50"
        >
          {dijeda ? <Play className="size-4" /> : <Pause className="size-4" />}
        </button>
      </div>

      <p className="mx-auto mt-3 max-w-2xl text-center text-[12px] leading-relaxed text-slate-600">
        Video demo 5 tahap alur kerja Jejak Kinerja (dipercepat). Ingin mencoba klik sendiri lewat tur interaktif 10 langkah?{" "}
        <Link
          href="/demo"
          className="font-medium text-blue-700 underline decoration-blue-300 underline-offset-4 hover:text-blue-800"
        >
          Buka demo interaktif
        </Link>
      </p>
    </div>
  );
}
