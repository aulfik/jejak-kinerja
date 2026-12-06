"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronDown, PanelLeft, X } from "lucide-react";
import { FITUR } from "@/lib/fitur";
import { KATEGORI_BANTUAN, type KategoriBantuan } from "@/lib/bantuan-kategori";

export interface ItemArtikelSidebar {
  slug: string;
  judul: string;
  kategori: KategoriBantuan;
}

const KELOMPOK_INFORMASI = [
  { href: "/tentang", label: "Tentang" },
  { href: "/kontak", label: "Kontak" },
  { href: "/demo", label: "Demo Interaktif" },
] as const;

const KELOMPOK_HUKUM = [
  { href: "/privasi", label: "Kebijakan Privasi" },
  { href: "/syarat", label: "Syarat Layanan" },
] as const;

function TautanSidebar({
  href,
  label,
  aktif,
  onNavigate,
}: {
  href: string;
  label: string;
  aktif: boolean;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href={href}
      aria-current={aktif ? "page" : undefined}
      onClick={onNavigate}
      className={`block rounded-md px-2.5 py-1.5 text-[13px] leading-snug transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 ${
        aktif
          ? "bg-blue-50 font-semibold text-blue-800"
          : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
      }`}
    >
      {label}
    </Link>
  );
}

function IsiNavigasiPublik({
  artikel,
  pathname,
  bukaPanduan,
  onTogglePanduan,
  onNavigate,
}: {
  artikel: ItemArtikelSidebar[];
  pathname: string;
  bukaPanduan: boolean;
  onTogglePanduan: () => void;
  onNavigate?: () => void;
}) {
  const kategoriPanduan = KATEGORI_BANTUAN.filter(
    (k): k is { id: KategoriBantuan; label: string } => k.id !== "semua",
  );

  return (
    <div className="space-y-5">
      {/* Kelompok Fitur */}
      <section className="space-y-1">
        <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
          Fitur
        </p>
        <ul className="space-y-0.5">
          <li>
            <TautanSidebar
              href="/fitur"
              label="Ringkasan Fitur"
              aktif={pathname === "/fitur"}
              onNavigate={onNavigate}
            />
          </li>
          {FITUR.map((f) => {
            const href = `/fitur/${f.slug}`;
            return (
              <li key={f.slug}>
                <TautanSidebar
                  href={href}
                  label={f.nama}
                  aktif={pathname === href}
                  onNavigate={onNavigate}
                />
              </li>
            );
          })}
        </ul>
      </section>

      {/* Kelompok Bantuan */}
      <section className="space-y-1">
        <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
          Bantuan
        </p>
        <ul className="space-y-0.5">
          <li>
            <TautanSidebar
              href="/bantuan"
              label="Pusat Bantuan"
              aktif={pathname === "/bantuan"}
              onNavigate={onNavigate}
            />
          </li>
          <li>
            <TautanSidebar
              href="/bantuan/istilah"
              label="Daftar Istilah"
              aktif={pathname === "/bantuan/istilah"}
              onNavigate={onNavigate}
            />
          </li>
        </ul>

        <div className="pt-1">
          <button
            type="button"
            aria-expanded={bukaPanduan}
            onClick={onTogglePanduan}
            className="flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-[13px] font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
          >
            <span>Daftar panduan ({artikel.length})</span>
            <ChevronDown
              aria-hidden="true"
              className={`size-3.5 shrink-0 text-slate-600 transition-transform duration-150 ${
                bukaPanduan ? "rotate-180" : ""
              }`}
            />
          </button>

          {bukaPanduan && (
            <div className="mt-1.5 space-y-3 border-l border-slate-200 pl-2.5 ml-2.5">
              {kategoriPanduan.map((kat) => {
                const daftarKat = artikel.filter((a) => a.kategori === kat.id);
                if (daftarKat.length === 0) return null;
                return (
                  <div key={kat.id} className="space-y-1">
                    <p className="px-2 text-[11px] font-semibold text-slate-600">
                      {kat.label}
                    </p>
                    <ul className="space-y-0.5">
                      {daftarKat.map((a) => {
                        const href = `/bantuan/${a.slug}`;
                        return (
                          <li key={a.slug}>
                            <TautanSidebar
                              href={href}
                              label={a.judul}
                              aktif={pathname === href}
                              onNavigate={onNavigate}
                            />
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Kelompok Informasi */}
      <section className="space-y-1">
        <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
          Informasi
        </p>
        <ul className="space-y-0.5">
          {KELOMPOK_INFORMASI.map((item) => (
            <li key={item.href}>
              <TautanSidebar
                href={item.href}
                label={item.label}
                aktif={pathname === item.href}
                onNavigate={onNavigate}
              />
            </li>
          ))}
        </ul>
      </section>

      {/* Kelompok Hukum */}
      <section className="space-y-1">
        <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
          Hukum
        </p>
        <ul className="space-y-0.5">
          {KELOMPOK_HUKUM.map((item) => (
            <li key={item.href}>
              <TautanSidebar
                href={item.href}
                label={item.label}
                aktif={pathname === item.href}
                onNavigate={onNavigate}
              />
            </li>
          ))}
        </ul>
      </section>

      {/* Ajakan mulai */}
      <div className="border-t border-slate-200/80 pt-4">
        <Link
          href="/masuk"
          onClick={onNavigate}
          className="block rounded-lg bg-blue-600 px-3 py-2 text-center text-[13px] font-medium text-white shadow-xs transition-colors hover:bg-blue-700"
        >
          Coba gratis (100 kredit)
        </Link>
      </div>
    </div>
  );
}

export function SidebarPublik({ artikel }: { artikel: ItemArtikelSidebar[] }) {
  const pathname = usePathname() || "/";
  const diArtikelPanduan =
    pathname.startsWith("/bantuan/") && pathname !== "/bantuan/istilah";

  const [prevPathname, setPrevPathname] = useState(pathname);
  const [bukaMobile, setBukaMobile] = useState(false);
  const [bukaPanduanManual, setBukaPanduanManual] = useState<boolean | null>(null);

  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setBukaMobile(false);
    setBukaPanduanManual(null);
  }

  const bukaPanduan = bukaPanduanManual ?? diArtikelPanduan;

  useEffect(() => {
    if (!bukaMobile) return;
    const tanganiTombol = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setBukaMobile(false);
      }
    };
    window.addEventListener("keydown", tanganiTombol);
    return () => window.removeEventListener("keydown", tanganiTombol);
  }, [bukaMobile]);

  const togglePanduan = () => {
    setBukaPanduanManual(!bukaPanduan);
  };

  return (
    <>
      {/* Sidebar Desktop */}
      <aside
        aria-label="Sidebar halaman publik"
        className="hidden w-60 shrink-0 lg:block"
      >
        <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto border-r border-slate-200/80 pr-4 pb-6">
          <nav aria-label="Navigasi publik">
            <IsiNavigasiPublik
              artikel={artikel}
              pathname={pathname}
              bukaPanduan={bukaPanduan}
              onTogglePanduan={togglePanduan}
            />
          </nav>
        </div>
      </aside>

      {/* Navigasi Lipat Ponsel */}
      <div className="mb-6 lg:hidden">
        <button
          type="button"
          aria-expanded={bukaMobile}
          aria-controls="panel-sidebar-publik-ponsel"
          onClick={() => setBukaMobile((v) => !v)}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[13px] font-medium text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
        >
          {bukaMobile ? (
            <X className="size-4 text-slate-600" aria-hidden="true" />
          ) : (
            <PanelLeft className="size-4 text-slate-600" aria-hidden="true" />
          )}
          <span>Menu navigasi</span>
        </button>

        {bukaMobile && (
          <div
            id="panel-sidebar-publik-ponsel"
            className="mt-3 rounded-xl border border-slate-200 bg-slate-50/80 p-4"
          >
            <nav aria-label="Navigasi publik ponsel">
              <IsiNavigasiPublik
                artikel={artikel}
                pathname={pathname}
                bukaPanduan={bukaPanduan}
                onTogglePanduan={togglePanduan}
                onNavigate={() => setBukaMobile(false)}
              />
            </nav>
          </div>
        )}
      </div>
    </>
  );
}
