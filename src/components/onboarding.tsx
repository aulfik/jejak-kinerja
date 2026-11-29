"use client";

import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Lightbulb, X } from "lucide-react";
import type { KunciOnboarding, StatusOnboarding } from "@/lib/onboarding";

// Status onboarding dibaca sekali di layout dan dibagikan lewat context. Penandaan bersifat optimistis:
// tampilan langsung berubah, lalu disimpan ke profil (gagal simpan hanya berarti kiat bisa muncul lagi).

type Ctx = { sudah: (k: KunciOnboarding) => boolean; tandai: (...k: KunciOnboarding[]) => void; mulaiTur: () => void; turAktif: boolean; tutupTur: () => void };

const KonteksOnboarding = createContext<Ctx | null>(null);

export function OnboardingProvider({ awal, children }: { awal: StatusOnboarding; children: ReactNode }) {
  const [status, setStatus] = useState<StatusOnboarding>(awal);
  const [turAktif, setTurAktif] = useState(false);
  const pathname = usePathname();

  const tandai = useCallback((...kunci: KunciOnboarding[]) => {
    setStatus((s) => {
      const baru = { ...s };
      for (const k of kunci) baru[k] = true;
      return baru;
    });
    fetch("/api/pengguna/onboarding", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tandai: kunci }),
      // Tetap terkirim walau pengguna langsung memuat ulang atau pindah halaman.
      keepalive: true,
    }).catch(() => {});
  }, []);

  // Tur otomatis sekali, di Beranda.
  useEffect(() => {
    if (!status.tur && pathname === "/") setTurAktif(true);
  }, [status.tur, pathname]);

  const nilai: Ctx = {
    sudah: (k) => !!status[k],
    tandai,
    mulaiTur: () => setTurAktif(true),
    turAktif,
    tutupTur: () => {
      setTurAktif(false);
      if (!status.tur) tandai("tur");
    },
  };
  return (
    <KonteksOnboarding.Provider value={nilai}>
      {children}
      {turAktif && <TurAplikasi />}
    </KonteksOnboarding.Provider>
  );
}

export function useOnboarding(): Ctx {
  return (
    useContext(KonteksOnboarding) ?? {
      sudah: () => true,
      tandai: () => {},
      mulaiTur: () => {},
      turAktif: false,
      tutupTur: () => {},
    }
  );
}

/** Kiat singkat saat pertama kali membuka halaman; hilang setelah ditutup (lintas perangkat). */
export function KiatHalaman({ kunci, judul, children }: { kunci: KunciOnboarding; judul: string; children: ReactNode }) {
  const { sudah, tandai } = useOnboarding();
  const [siap, setSiap] = useState(false);
  useEffect(() => setSiap(true), []);
  if (!siap || sudah(kunci)) return null;
  return (
    <aside aria-label={`Kiat: ${judul}`} className="mb-5 flex gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3.5">
      <Lightbulb className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden />
      <div className="min-w-0 flex-1 text-[13px] text-slate-800">
        <p className="font-semibold">{judul}</p>
        <div className="mt-0.5 space-y-1 text-slate-700">{children}</div>
      </div>
      <button
        type="button"
        onClick={() => tandai(kunci)}
        className="h-7 shrink-0 rounded-md border border-amber-300 bg-white px-2.5 text-[12px] font-medium text-slate-800 hover:bg-amber-100"
      >
        Mengerti
      </button>
    </aside>
  );
}

/** Istilah dengan penjelasan: hover, fokus keyboard, atau ketuk (layar sentuh). */
export function Istilah({ children, arti }: { children: ReactNode; arti: string }) {
  const [buka, setBuka] = useState(false);
  const id = useId();
  return (
    <span className="relative inline-block">
      <button
        type="button"
        aria-describedby={buka ? id : undefined}
        aria-expanded={buka}
        onClick={() => setBuka((b) => !b)}
        onMouseEnter={() => setBuka(true)}
        onMouseLeave={() => setBuka(false)}
        onFocus={() => setBuka(true)}
        onBlur={() => setBuka(false)}
        onKeyDown={(e) => e.key === "Escape" && setBuka(false)}
        className="cursor-help border-b border-dotted border-slate-500 text-inherit"
      >
        {children}
      </button>
      {buka && (
        <span
          id={id}
          role="tooltip"
          className="absolute left-0 top-full z-40 mt-1 w-64 rounded-md bg-slate-900 px-2.5 py-1.5 text-[12px] font-normal normal-case leading-snug tracking-normal text-white shadow-lg"
        >
          {arti}
        </span>
      )}
    </span>
  );
}


/** Tautan sidebar untuk mengulang tur. */
export function TombolUlangTur({ className, icon }: { className?: string; icon?: React.ReactNode }) {
  const { mulaiTur } = useOnboarding();
  return (
    <button type="button" onClick={mulaiTur} className={className}>
      {icon}
      <span>Tur aplikasi</span>
    </button>
  );
}

// ---------- Tur ----------

const LANGKAH_TUR: { target: string; judul: string; isi: string }[] = [
  { target: "catat", judul: "Catat kegiatan", isi: "Ceritakan kegiatan dengan bahasa sehari-hari. AI menyusun draf log per RHK; Anda yang menyetujui." },
  { target: "log", judul: "Log Harian", isi: "Semua log tersimpan. Salin ke portal e-Kinerja dengan Salin Berurutan, atau impor log lama dari CSV/PDF." },
  { target: "realisasi", judul: "Realisasi", isi: "Narasi realisasi triwulan dan tahunan per RHK, disusun dari log Anda sendiri." },
  { target: "rencana", judul: "Rencana SKP", isi: "Daftar RHK, indikator, dan Pohon Kinerja. Revisi Rencana SKP di sini bila ada perubahan." },
  { target: "kredit", judul: "Kredit", isi: "Fitur AI memakai kredit sesuai pemakaian. Saldo, paket, dan kuitansi ada di halaman Kredit & Paket." },
  { target: "bantuan", judul: "Bantuan", isi: "Panduan lengkap dan tombol untuk mengulang tur ini kapan saja." },
];

function TurAplikasi() {
  const { tutupTur } = useOnboarding();
  const [i, setI] = useState(0);
  const [kotak, setKotak] = useState<DOMRect | null>(null);
  const tombolLanjut = useRef<HTMLButtonElement>(null);
  const langkah = LANGKAH_TUR[i];
  const judulId = useId();

  useLayoutEffect(() => {
    const ukur = () => {
      const el = document.querySelector<HTMLElement>(`[data-tur="${langkah.target}"]`);
      const r = el?.getBoundingClientRect();
      setKotak(r && r.width > 0 && r.height > 0 && r.right > 0 ? r : null);
    };
    ukur();
    window.addEventListener("resize", ukur);
    window.addEventListener("scroll", ukur, true);
    return () => {
      window.removeEventListener("resize", ukur);
      window.removeEventListener("scroll", ukur, true);
    };
  }, [langkah.target]);

  useEffect(() => {
    tombolLanjut.current?.focus();
  }, [i]);

  useEffect(() => {
    const tombol = (e: KeyboardEvent) => {
      if (e.key === "Escape") tutupTur();
      if (e.key === "ArrowRight") setI((x) => Math.min(x + 1, LANGKAH_TUR.length - 1));
      if (e.key === "ArrowLeft") setI((x) => Math.max(x - 1, 0));
    };
    window.addEventListener("keydown", tombol);
    return () => window.removeEventListener("keydown", tombol);
  }, [tutupTur]);

  // Di samping target bila terlihat (desktop); di ponsel (sidebar tertutup) kartu di bawah layar.
  const gaya: React.CSSProperties = kotak
    ? { position: "fixed", left: Math.min(kotak.right + 12, window.innerWidth - 336), top: Math.max(8, Math.min(kotak.top - 8, window.innerHeight - 220)) }
    : { position: "fixed", left: 16, right: 16, bottom: 16 };

  return (
    <>
      {kotak && (
        <div
          aria-hidden
          className="pointer-events-none fixed z-[60] rounded-md ring-2 ring-blue-600 ring-offset-2 motion-safe:transition-all"
          style={{ left: kotak.left, top: kotak.top, width: kotak.width, height: kotak.height }}
        />
      )}
      <div
        role="dialog"
        aria-modal="false"
        aria-labelledby={judulId}
        className="z-[61] w-auto max-w-sm rounded-lg border border-slate-200 bg-white p-4 shadow-xl sm:w-80"
        style={gaya}
      >
        <div className="flex items-start gap-2">
          <p id={judulId} className="flex-1 text-[14px] font-semibold text-slate-900">
            {langkah.judul}
          </p>
          <span className="text-[12px] tabular-nums text-slate-600">
            {i + 1}/{LANGKAH_TUR.length}
          </span>
          <button type="button" onClick={tutupTur} aria-label="Tutup tur" className="rounded p-0.5 text-slate-600 hover:bg-slate-100">
            <X className="size-4" />
          </button>
        </div>
        <p className="mt-1 text-[13px] leading-relaxed text-slate-700">{langkah.isi}</p>
        <div className="mt-3 flex items-center gap-2">
          <button type="button" onClick={tutupTur} className="mr-auto text-[12px] font-medium text-slate-600 hover:text-slate-900">
            Lewati
          </button>
          {i > 0 && (
            <button type="button" onClick={() => setI(i - 1)} className="h-8 rounded-md border border-slate-200 px-3 text-[13px] text-slate-700 hover:bg-slate-50">
              Kembali
            </button>
          )}
          <button
            ref={tombolLanjut}
            type="button"
            onClick={() => (i + 1 < LANGKAH_TUR.length ? setI(i + 1) : tutupTur())}
            className="h-8 rounded-md bg-blue-600 px-3 text-[13px] font-medium text-white hover:bg-blue-700"
          >
            {i + 1 < LANGKAH_TUR.length ? "Lanjut" : "Selesai"}
          </button>
        </div>
      </div>
    </>
  );
}
