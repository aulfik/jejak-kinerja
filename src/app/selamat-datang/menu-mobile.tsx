"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";

const MENU_MOBILE = [
  { href: "/fitur/catat", label: "Fitur" },
  { href: "/demo", label: "Demo" },
  { href: "/bantuan", label: "Bantuan" },
  { href: "/tentang", label: "Tentang" },
  { href: "/kontak", label: "Kontak" },
] as const;

export function MenuMobile() {
  const [terbuka, setTerbuka] = useState(false);
  const idPanel = useId();
  const tombolRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);

  const tutup = (kembalikanFokus = false) => {
    setTerbuka(false);
    if (kembalikanFokus) tombolRef.current?.focus();
  };

  // Escape menutup menu dan mengembalikan fokus ke tombol toggle.
  useEffect(() => {
    if (!terbuka) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        tutup(true);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [terbuka]);

  // Saat menu dibuka, pindahkan fokus ke link pertama.
  useEffect(() => {
    if (!terbuka) return;
    panelRef.current?.querySelector<HTMLAnchorElement>("a")?.focus();
  }, [terbuka]);

  return (
    <div className="sm:hidden">
      <button
        ref={tombolRef}
        type="button"
        aria-label={terbuka ? "Tutup menu navigasi" : "Buka menu navigasi"}
        aria-expanded={terbuka}
        aria-controls={idPanel}
        aria-haspopup="true"
        onClick={() => setTerbuka((v) => !v)}
        className="inline-flex size-8 items-center justify-center rounded-md text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 transition-colors"
      >
        {terbuka ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
      </button>

      {terbuka && (
        <nav
          ref={panelRef}
          id={idPanel}
          aria-label="Menu mobile"
          className="absolute left-0 right-0 top-[calc(100%+1px)] z-40 border-b border-slate-200 bg-white px-5 py-3 shadow-lg"
        >
          <ul className="space-y-1">
            {MENU_MOBILE.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => tutup()}
                  className="block rounded-md px-3 py-2.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}
