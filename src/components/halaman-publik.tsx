import Link from "next/link";
import type { ReactNode } from "react";
import { TombolTema } from "@/components/pilih-tema";
import { TombolLebar } from "@/components/pilih-lebar";
import { LogoJejakKinerja } from "@/components/logo";
import { SidebarPublik } from "@/components/sidebar-publik";
import { TautanSosial } from "@/components/tautan-sosial";
import { daftarArtikel } from "@/lib/bantuan";
import { bacaEmailKontak, tautanEmail } from "@/lib/kontak";
import { bacaTautanSosial } from "@/lib/sosial";

const MENU = [
  { href: "/fitur/catat", label: "Fitur" },
  { href: "/bantuan", label: "Bantuan" },
  { href: "/tentang", label: "Tentang" },
  { href: "/kontak", label: "Kontak" },
];

const URL_BLOG = process.env.NEXT_PUBLIC_URL_BLOG?.trim() || "https://blog.jejakkinerja.id";

/** Kerangka halaman publik (tanpa login): Fitur, Bantuan, Tentang, Kontak, Privasi, Syarat. */
export function HalamanPublik({ children, lebar = "max-w-3xl" }: { children: ReactNode; lebar?: string }) {
  const artikelBantuan = daftarArtikel().map(({ slug, judul, kategori }) => ({
    slug,
    judul,
    kategori,
  }));

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-800 antialiased">
      <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/90 backdrop-blur-md">
        <div className="jk-wadah-publik mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-5 py-3">
          <Link href="/" aria-label="Jejak Kinerja" className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40">
            <LogoJejakKinerja ukuran="md" teksClassName="max-sm:hidden" />
          </Link>
          <nav aria-label="Menu utama" className="flex flex-wrap items-center gap-1 text-[13px]">
            {MENU.map((m) => (
              <Link key={m.href} href={m.href} className="rounded-md px-2.5 py-1.5 text-slate-700 hover:bg-slate-50">
                {m.label}
              </Link>
            ))}
            <a
              href={URL_BLOG}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-md px-2.5 py-1.5 text-slate-700 hover:bg-slate-50"
            >
              Blog
            </a>
            <TombolTema />
            <TombolLebar className="max-sm:hidden" />
            <Link href="/masuk" className="ml-1 hidden rounded-md bg-blue-600 px-3 py-1.5 font-medium text-white hover:bg-blue-700 sm:inline-block">
              Masuk
            </Link>
          </nav>
        </div>
      </header>
      <div className="jk-wadah-publik mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 py-8 lg:flex-row lg:gap-8 lg:py-10">
        <SidebarPublik artikel={artikelBantuan} />
        <main className={`min-w-0 flex-1 ${lebar}`}>{children}</main>
      </div>
      <KakiPublik lebar="max-w-6xl" />
    </div>
  );
}

export function KakiPublik({ lebar = "max-w-5xl" }: { lebar?: string } = {}) {
  const sosial = bacaTautanSosial();
  const emailKontak = bacaEmailKontak();
  const linkEmail = tautanEmail(emailKontak);
  return (
    <footer className="border-t border-slate-200 bg-slate-50 px-5 py-9 text-[12px] text-slate-600">
      <div className={`jk-wadah-publik mx-auto space-y-5 ${lebar}`}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <Link href="/" className="inline-flex items-center">
              <LogoJejakKinerja ukuran="sm" />
            </Link>
            <p className="text-[12px] text-slate-500">Asisten log harian SKP &amp; realisasi untuk ASN dan dosen.</p>
            {emailKontak && linkEmail && (
              <p className="text-[12px]">
                <a
                  href={linkEmail}
                  className="font-medium text-slate-700 underline-offset-2 hover:text-slate-900 hover:underline"
                >
                  {emailKontak}
                </a>
              </p>
            )}
          </div>
          <TautanSosial items={sosial} varian="ringkas" />
        </div>

        <div className="flex flex-col gap-3 border-t border-slate-200/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <nav aria-label="Tautan kaki" className="flex flex-wrap gap-x-4 gap-y-1.5">
            {[
              ...MENU,
              { href: "/privasi", label: "Kebijakan Privasi" },
              { href: "/syarat", label: "Syarat Layanan" },
              { href: "/masuk", label: "Masuk" },
            ].map((m) => (
              <Link key={m.href} href={m.href} className="underline-offset-2 hover:text-slate-900 hover:underline">
                {m.label}
              </Link>
            ))}
            <a
              href={URL_BLOG}
              target="_blank"
              rel="noopener noreferrer"
              className="underline-offset-2 hover:text-slate-900 hover:underline"
            >
              Blog
            </a>
          </nav>
          <p className="text-[12px] text-slate-500">Lisensi sumber terbuka AGPL-3.0</p>
        </div>

        <p className="leading-relaxed text-slate-600">
          Jejak Kinerja adalah perangkat lunak independen dan tidak berafiliasi dengan BKN, KemenPANRB,
          Kemdiktisaintek, atau instansi pemerintah lainnya. Seluruh hasil wajib diperiksa pengguna.
        </p>
      </div>
    </footer>
  );
}
