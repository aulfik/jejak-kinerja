"use client";

import React, { useEffect, useId, useLayoutEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Compass, GraduationCap, Briefcase, X, List, ArrowRight } from "lucide-react";
import { useDemo } from "./demo-provider";
import type { PeranDemo } from "@/lib/demo-data";

export interface LangkahTurDemo {
  rute: string;
  target: string;
  judul: string;
  isi: string;
}

export const LANGKAH_TUR_DEMO: LangkahTurDemo[] = [
  {
    rute: "/demo",
    target: "ringkasan-beranda",
    judul: "Beranda & Progres SKP",
    isi: "Pantau keterisian RHK, jumlah log kegiatan per triwulan, dan ringkasan Rencana SKP aktif dalam satu layar.",
  },
  {
    rute: "/demo",
    target: "pengingat-beranda",
    judul: "Pengingat Hari Kosong & Tenggat",
    isi: "Sistem menandai hari kerja yang belum memiliki catatan dan mengingatkan tenggat penyusunan realisasi triwulanan.",
  },
  {
    rute: "/demo/rencana",
    target: "daftar-rhk",
    judul: "Rencana SKP & Indikator RHK",
    isi: "RHK Utama dan Tambahan beserta indikator keberhasilan menjadi acuan AI saat mengelompokkan catatan harian Anda.",
  },
  {
    rute: "/demo/catat",
    target: "kotak-catat",
    judul: "Catat Kegiatan Lewat Chat Santai",
    isi: "Ketik kegiatan dengan bahasa sehari-hari atau klik salah satu contoh cerita. AI tidak pernah mengarang angka atau bukti di luar cerita Anda.",
  },
  {
    rute: "/demo/catat",
    target: "kartu-draf",
    judul: "Persetujuan Manusia & Perintah ingat:",
    isi: "AI hanya menyusun draf. Anda meninjau lalu menekan Setujui & Simpan. Perintah ingat: menyimpan kebiasaan kerja tanpa memotong kredit.",
  },
  {
    rute: "/demo/log",
    target: "saringan-log",
    judul: "Log Harian, Filter, & Kalender Kerja",
    isi: "Saring log per triwulan, RHK, atau status Menunggu RHK, lalu pindah ke tampilan Kalender untuk memeriksa kekosongan hari kerja.",
  },
  {
    rute: "/demo/log",
    target: "salin-berurutan",
    judul: "Salin Berurutan Gratis ke e-Kinerja",
    isi: "Pindahkan kolom aktivitas, deskripsi, volume, satuan, dan tautan bukti satu per satu ke portal e-Kinerja secara gratis tanpa kredit.",
  },
  {
    rute: "/demo/realisasi",
    target: "kartu-realisasi",
    judul: "Narasi Realisasi & Pemeriksaan Bukti",
    isi: "Rangkum log pada suatu periode menjadi narasi realisasi per RHK lengkap dengan pemeriksaan bukti dukung sebelum disalin.",
  },
  {
    rute: "/demo/pohon",
    target: "pohon-kinerja",
    judul: "Pohon Kinerja Tahunan",
    isi: "Lihat alur utuh dari RHK, capaian tiap triwulan, kelompok aktivitas, sampai realisasi tahunan dalam satu struktur.",
  },
  {
    rute: "/demo/integrasi",
    target: "ekstensi-integrasi",
    judul: "Ekstensi Portal, Integrasi, & Kredit",
    isi: "Pembeli paket kredit (mulai Rp49.000, tidak hangus) mendapat akses ekstensi Chrome pengisi portal e-Kinerja serta integrasi Drive, Telegram, dan BYOK.",
  },
];

export function ModalSambutanDemo() {
  const { sudahPilihPeran, peran, pilihPeranAwal } = useDemo();
  const [dipilih, setDipilih] = useState<PeranDemo>(peran);

  if (sudahPilihPeran) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="judul-sambutan-demo"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-2xl space-y-5">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-800 border border-blue-200">
            <Compass className="size-3.5 text-blue-600" />
            <span>Mode Demo Interaktif · Data Fiktif</span>
          </div>
          <h2 id="judul-sambutan-demo" className="text-xl font-bold text-slate-900">
            Pilih peran kerja untuk melihat simulasi
          </h2>
          <p className="text-[13px] leading-relaxed text-slate-600">
            Seluruh RHK, log harian, dan narasi di demo ini adalah data contoh fiktif yang hanya tersimpan sementara di browser Anda, tanpa login dan tanpa panggilan AI berbayar.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setDipilih("asn")}
            className={`rounded-lg border p-3.5 text-left transition-all ${
              dipilih === "asn"
                ? "border-blue-600 bg-blue-50/70 ring-2 ring-blue-600/20"
                : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
            }`}
          >
            <div className="flex items-center gap-2 font-semibold text-[14px] text-slate-900">
              <Briefcase className="size-4 text-blue-600 shrink-0" />
              <span>ASN Fungsional &amp; Pelaksana</span>
            </div>
            <p className="mt-1 text-[12px] text-slate-600">
              Contoh Analis Kebijakan: telaahan staf, pemutakhiran SOP, rapat koordinasi, dan Zona Integritas.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setDipilih("dosen")}
            className={`rounded-lg border p-3.5 text-left transition-all ${
              dipilih === "dosen"
                ? "border-blue-600 bg-blue-50/70 ring-2 ring-blue-600/20"
                : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
            }`}
          >
            <div className="flex items-center gap-2 font-semibold text-[14px] text-slate-900">
              <GraduationCap className="size-4 text-blue-600 shrink-0" />
              <span>Dosen ASN</span>
            </div>
            <p className="mt-1 text-[12px] text-slate-600">
              Contoh Lektor Prodi Sistem Informasi: perkuliahan, penelitian, pengabdian, RPS, dan tim akreditasi.
            </p>
          </button>
        </div>

        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => pilihPeranAwal(dipilih, false)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-4 text-[13px] font-medium text-slate-700 hover:bg-slate-50"
          >
            Jelajahi sendiri
          </button>
          <button
            type="button"
            onClick={() => pilihPeranAwal(dipilih, true)}
            className="inline-flex h-9 items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-blue-600 px-3 text-[12px] font-semibold text-white hover:bg-blue-700 sm:gap-1.5 sm:px-4 sm:text-[13px]"
          >
            <span>Mulai tur lengkap (10 langkah)</span>
            <ArrowRight className="size-3.5 shrink-0" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function TurDemoOverlay() {
  const { turAktif, indeksTur, tutupTur, lanjutTur, kembaliTur, lompatTur } = useDemo();
  const pathname = usePathname();
  const router = useRouter();
  const judulId = useId();
  const [kotakState, setKotakState] = useState<{ kunci: string; rect: DOMRect } | null>(null);
  const [daftarBuka, setDaftarBuka] = useState(false);

  const langkah = LANGKAH_TUR_DEMO[indeksTur] ?? LANGKAH_TUR_DEMO[0];
  const kunciKotak = `${langkah.rute}|${langkah.target}`;

  useEffect(() => {
    if (!turAktif) return;
    if (pathname !== langkah.rute) {
      router.push(langkah.rute);
    }
  }, [turAktif, pathname, langkah.rute, router]);

  useLayoutEffect(() => {
    if (!turAktif || pathname !== langkah.rute) return;

    let timer: ReturnType<typeof setTimeout> | null = null;
    const ukur = () => {
      const el = document.querySelector<HTMLElement>(`[data-tur-demo="${langkah.target}"]`);
      if (!el) {
        setKotakState(null);
        return;
      }
      const r = el.getBoundingClientRect();
      setKotakState(r.width > 0 && r.height > 0 ? { kunci: kunciKotak, rect: r } : null);
    };

    const fokuskan = () => {
      const el = document.querySelector<HTMLElement>(`[data-tur-demo="${langkah.target}"]`);
      if (el) {
        if (typeof el.scrollIntoView === "function") {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
        }
        timer = setTimeout(ukur, 260);
      }
      ukur();
    };

    fokuskan();
    window.addEventListener("resize", ukur);
    window.addEventListener("scroll", ukur, true);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener("resize", ukur);
      window.removeEventListener("scroll", ukur, true);
    };
  }, [turAktif, pathname, langkah.rute, langkah.target, kunciKotak]);

  const kotak =
    turAktif && pathname === langkah.rute && kotakState?.kunci === kunciKotak ? kotakState.rect : null;

  useEffect(() => {
    if (!turAktif) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") tutupTur();
      if (e.key === "ArrowRight") lanjutTur();
      if (e.key === "ArrowLeft") kembaliTur();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [turAktif, tutupTur, lanjutTur, kembaliTur]);

  if (!turAktif) return null;

  const langkahTerakhir = indeksTur === LANGKAH_TUR_DEMO.length - 1;

  return (
    <>
      {kotak && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-[60] rounded-lg ring-2 ring-blue-600 ring-offset-2 motion-safe:transition-all"
          style={{
            left: Math.max(4, kotak.left),
            top: Math.max(4, kotak.top),
            width: Math.min(kotak.width, window.innerWidth - 8),
            height: Math.min(kotak.height, window.innerHeight - 8),
          }}
        />
      )}

      <div
        role="dialog"
        aria-modal="false"
        aria-labelledby={judulId}
        className="fixed bottom-4 right-4 left-4 z-[65] mx-auto w-auto max-w-md rounded-xl border border-slate-200 bg-white p-4 shadow-2xl sm:left-auto sm:mx-0 sm:w-96"
      >
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-blue-800">
                Langkah {indeksTur + 1}/{LANGKAH_TUR_DEMO.length}
              </span>
              <button
                type="button"
                onClick={() => setDaftarBuka((b) => !b)}
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
              >
                <List className="size-3" />
                <span>Daftar babak</span>
              </button>
            </div>
            <p id={judulId} className="mt-1 text-[14px] font-bold text-slate-900">
              {langkah.judul}
            </p>
          </div>
          <button
            type="button"
            onClick={tutupTur}
            aria-label="Tutup tur"
            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            <X className="size-4" />
          </button>
        </div>

        {daftarBuka ? (
          <ol className="mt-2.5 max-h-52 space-y-1 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-2 text-[12px]">
            {LANGKAH_TUR_DEMO.map((item, idx) => (
              <li key={item.target}>
                <button
                  type="button"
                  onClick={() => {
                    lompatTur(idx);
                    setDaftarBuka(false);
                  }}
                  className={`flex w-full items-center gap-2 rounded px-2 py-1 text-left ${
                    idx === indeksTur
                      ? "bg-blue-600 font-semibold text-white"
                      : "text-slate-700 hover:bg-slate-200/70"
                  }`}
                >
                  <span className="tabular-nums opacity-80">{idx + 1}.</span>
                  <span className="truncate">{item.judul}</span>
                </button>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-1.5 text-[13px] leading-relaxed text-slate-700">{langkah.isi}</p>
        )}

        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={tutupTur}
            className="mr-auto text-[12px] font-medium text-slate-600 hover:text-slate-900"
          >
            Lewati
          </button>
          {indeksTur > 0 && (
            <button
              type="button"
              onClick={kembaliTur}
              className="h-8 rounded-md border border-slate-200 bg-white px-3 text-[12.5px] font-medium text-slate-700 hover:bg-slate-50"
            >
              Kembali
            </button>
          )}
          {langkahTerakhir ? (
            <>
              <button
                type="button"
                onClick={tutupTur}
                className="h-8 rounded-md border border-slate-200 bg-white px-3 text-[12.5px] font-medium text-slate-700 hover:bg-slate-50"
              >
                Selesai
              </button>
              <Link
                href="/masuk"
                className="inline-flex h-8 items-center rounded-md bg-blue-600 px-3 text-[12.5px] font-semibold text-white hover:bg-blue-700"
              >
                Daftar gratis (100 kredit)
              </Link>
            </>
          ) : (
            <button
              type="button"
              onClick={lanjutTur}
              className="h-8 rounded-md bg-blue-600 px-3 text-[12.5px] font-semibold text-white hover:bg-blue-700"
            >
              Lanjut
            </button>
          )}
        </div>
      </div>
    </>
  );
}
