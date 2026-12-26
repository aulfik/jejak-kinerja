"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PanelLeft, Plus, Maximize2, Minimize2, ExternalLink } from "lucide-react";
import { useSidebar } from "@/components/layout/sidebar";
import { Button } from "@/components/notion/ui";
import { MENU_ITEMS } from "./app-sidebar";
import { NAMA_PORTAL, URL_PORTAL } from "@/lib/portal";
import { PilihTahun } from "@/components/pilih-tahun";
import { TombolTema } from "@/components/pilih-tema";
import { LoncengNotifikasi } from "@/components/lonceng-notifikasi";

const HALAMAN_TAMBAHAN = [
  { href: "/admin/token", label: "Admin · Token AI", icon: "📈" },
  { href: "/admin/pengaturan", label: "Admin · Global", icon: "🛡️" },
  { href: "/admin/pembayaran", label: "Admin · Pembayaran", icon: "💳" },
  { href: "/admin/pengguna", label: "Admin · Pengguna", icon: "👥" },
  { href: "/admin", label: "Admin", icon: "🛡️" },
  { href: "/aktivitas", label: "Aktivitas", icon: "🔔" },
  { href: "/integrasi", label: "Integrasi", icon: "🔌" },
  { href: "/pengaturan/asisten", label: "Pengaturan · Asisten", icon: "🤖" },
  { href: "/pengaturan/akun", label: "Pengaturan · Akun", icon: "🔐" },
  { href: "/pengaturan", label: "Pengaturan", icon: "⚙️" },
  { href: "/langganan", label: "Kredit & Paket", icon: "🪙" },
];

export interface TopbarProps {
  tahun: number;
  pilihanTahun: number[];
  pilihanTahunTambahan?: number[];
  denganRencana?: number[];
  denganLog?: number[];
  isFullWidth: boolean;
  notifBelumDibaca?: number;
  onToggleFullWidth: () => void;
}

export function Topbar({
  tahun,
  pilihanTahun,
  pilihanTahunTambahan = [],
  denganRencana = [],
  denganLog = [],
  isFullWidth,
  notifBelumDibaca = 0,
  onToggleFullWidth,
}: TopbarProps) {
  const { state, isMobile, toggleSidebar } = useSidebar();
  const pathname = usePathname();
  const showOpen = isMobile || state === "collapsed";

  const cocok = (m: { href: string }) =>
    m.href === "/" ? pathname === "/" : pathname === m.href || pathname.startsWith(`${m.href}/`);
  const currentPage = HALAMAN_TAMBAHAN.find(cocok) || MENU_ITEMS.find(cocok) || { label: "Halaman", icon: "📄" };

  return (
    <div className="sticky top-0 z-30 flex h-11 items-center gap-1.5 border-b border-slate-200/80 bg-white/95 px-2 backdrop-blur sm:gap-2 sm:px-3">
      {showOpen && (
        <button
          type="button"
          onClick={toggleSidebar}
          className="flex size-7 items-center justify-center rounded-md text-icon hover:bg-default/5"
          aria-label="Buka sidebar"
          title="Buka sidebar"
        >
          <PanelLeft className="size-[18px]" />
        </button>
      )}

      <nav
        className="flex min-w-0 items-center gap-1 text-[14px] text-slate-500"
        aria-label="Breadcrumb"
      >
        <span className="hidden truncate px-1 sm:inline">SKP {tahun}</span>
        <span className="hidden text-slate-500 sm:inline" aria-hidden="true">/</span>
        <span
          className="flex min-w-0 items-center gap-1 truncate rounded-md px-1 py-0.5 text-slate-800 sm:gap-1.5 sm:px-1.5"
          title={currentPage.label}
        >
          <span className="select-none text-[15px] leading-none">{currentPage.icon}</span>
          <span className="hidden truncate font-medium min-[360px]:inline">{currentPage.label}</span>
        </span>
      </nav>

      <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
        <PilihTahun
          tahun={tahun}
          pilihan={pilihanTahun}
          pilihanTambahan={pilihanTahunTambahan}
          denganRencana={denganRencana}
          denganLog={denganLog}
        />
        <a
          href={URL_PORTAL}
          target="_blank"
          rel="noopener noreferrer"
          className="hidden h-7 items-center gap-1.5 rounded-sm px-2 text-[13px] text-slate-600 hover:bg-default/5 sm:inline-flex"
          title={`Buka portal SKP ${NAMA_PORTAL} di tab baru`}
          aria-label={`Buka portal ${NAMA_PORTAL} (tab baru)`}
        >
          <ExternalLink className="size-3.5" />
          <span className="hidden sm:inline">{NAMA_PORTAL}</span>
        </a>
        <LoncengNotifikasi awalBelumDibaca={notifBelumDibaca} />
        <span className="hidden sm:inline-flex">
          <TombolTema />
        </span>
        <span className="hidden md:inline-flex">
          <Button
            variant="hint"
            size="sm"
            className="h-7 px-2 text-[13px] font-normal text-slate-600"
            onClick={onToggleFullWidth}
            title={
              isFullWidth
                ? "Beralih ke tampilan normal (boxed)"
                : "Beralih ke tampilan layar penuh"
            }
            aria-label={
              isFullWidth ? "Beralih ke tampilan Boxed" : "Beralih ke tampilan Layar Penuh"
            }
          >
            {isFullWidth ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
            <span className="hidden xl:inline">{isFullWidth ? "Boxed" : "Layar Penuh"}</span>
          </Button>
        </span>

        <Link href="/catat">
          <Button variant="blue" size="sm" className="h-7 px-2.5 text-[13px] font-medium">
            <Plus className="size-3.5" />
            <span>Catat Log</span>
          </Button>
        </Link>
      </div>
    </div>
  );
}
