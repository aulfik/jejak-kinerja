import Link from "next/link";
import type { ReactNode } from "react";
import { TombolTema } from "@/components/pilih-tema";

const MENU = [
  { href: "/fitur/catat", label: "Fitur" },
  { href: "/bantuan", label: "Bantuan" },
  { href: "/tentang", label: "Tentang" },
  { href: "/kontak", label: "Kontak" },
];

/** Kerangka halaman publik (tanpa login): Fitur, Bantuan, Tentang, Kontak, Privasi, Syarat. */
export function HalamanPublik({ children, lebar = "max-w-3xl" }: { children: ReactNode; lebar?: string }) {
  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-800 antialiased">
      <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-5 py-3">
          <Link href="/" className="flex items-center gap-2">
            <span className="select-none text-xl" aria-hidden="true">
              📋
            </span>
            <span className="text-[16px] font-bold tracking-tight text-slate-900">Jejak Kinerja</span>
          </Link>
          <nav aria-label="Menu utama" className="flex flex-wrap items-center gap-1 text-[13px]">
            {MENU.map((m) => (
              <Link key={m.href} href={m.href} className="rounded-md px-2.5 py-1.5 text-slate-700 hover:bg-slate-50">
                {m.label}
              </Link>
            ))}
            <TombolTema />
            <Link href="/masuk" className="ml-1 rounded-md bg-blue-600 px-3 py-1.5 font-medium text-white hover:bg-blue-700">
              Masuk
            </Link>
          </nav>
        </div>
      </header>
      <main className={`mx-auto w-full flex-1 px-5 py-10 ${lebar}`}>{children}</main>
      <KakiPublik />
    </div>
  );
}

export function KakiPublik() {
  return (
    <footer className="border-t border-slate-200 bg-slate-50 px-5 py-8 text-[12px] text-slate-600">
      <div className="mx-auto max-w-5xl space-y-3">
        <nav aria-label="Tautan kaki" className="flex flex-wrap gap-x-4 gap-y-1">
          {[...MENU, { href: "/privasi", label: "Kebijakan Privasi" }, { href: "/syarat", label: "Syarat & Ketentuan" }].map((m) => (
            <Link key={m.href} href={m.href} className="underline-offset-2 hover:text-slate-900 hover:underline">
              {m.label}
            </Link>
          ))}
        </nav>
        <p>
          Jejak Kinerja adalah perangkat lunak independen dan tidak berafiliasi dengan BKN, Kementerian PANRB,
          Kemdiktisaintek, atau instansi pemerintah lainnya. Seluruh hasil wajib diperiksa pengguna.
        </p>
      </div>
    </footer>
  );
}
