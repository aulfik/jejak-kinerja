"use client";

import React, { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronsLeft,
  Coins,
  Compass,
  LogOut,
  Maximize2,
  Minimize2,
  PanelLeft,
  Plug,
  Plus,
  RotateCcw,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarInset,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  useSidebar,
} from "@/components/layout/sidebar";
import { Button, MenuLabel } from "@/components/notion/ui";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/notion/dialog";
import { ToastProvider } from "@/components/toast";
import { TombolTema } from "@/components/pilih-tema";
import { TAHUN_DEMO } from "@/lib/demo-data";
import { useDemo } from "./demo-provider";
import { ModalSambutanDemo, TurDemoOverlay } from "./tur-demo";

const MENU_DEMO = [
  { href: "/demo", label: "Beranda", icon: "📋" },
  { href: "/demo/catat", label: "Catat", icon: "✨" },
  { href: "/demo/log", label: "Log Harian", icon: "📝" },
  { href: "/demo/realisasi", label: "Realisasi", icon: "📊" },
  { href: "/demo/rencana", label: "Rencana SKP", icon: "🎯" },
  { href: "/demo/pohon", label: "Pohon Kinerja", icon: "🌳" },
] as const;

const HALAMAN_DEMO = [
  ...MENU_DEMO,
  { href: "/demo/integrasi", label: "Integrasi & Kredit", icon: "🔌" },
] as const;

function getInitials(name?: string | null): string {
  if (!name) return "JK";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function NavItemDemo({
  href,
  selected,
  onNavigate,
  label,
  icon,
  children,
}: {
  href: string;
  selected?: boolean;
  onNavigate: () => void;
  label: ReactNode;
  icon?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={selected ? "page" : undefined}
      className="block rounded-md outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
    >
      <SidebarMenuItem
        role="none"
        icon={icon ? <span className="select-none text-[15px] leading-none">{icon}</span> : undefined}
        label={label}
        className={selected ? "bg-default/5 font-medium text-slate-900" : ""}
      >
        {children}
      </SidebarMenuItem>
    </Link>
  );
}

function SidebarDemo() {
  const pathname = usePathname();
  const { isMobile, setOpenMobile, toggleSidebar } = useSidebar();
  const { dataset, saldoDemo, mulaiTur } = useDemo();

  const tutupDiPonsel = () => {
    if (isMobile) setOpenMobile(false);
  };

  const { profil, logs } = dataset;
  const initials = getInitials(profil.nama);

  return (
    <Sidebar>
      <SidebarHeader className="px-1 pt-2">
        <div className="group mx-1 flex h-8 items-center gap-2 rounded-md px-2 hover:bg-default/5">
          <div className="flex size-[22px] shrink-0 items-center justify-center rounded-[5px] bg-slate-200 text-[11px] font-semibold text-slate-700">
            {initials}
          </div>
          <div className="min-w-0 flex-1 truncate text-[14px] font-medium text-slate-800">
            Jejak Kinerja · {TAHUN_DEMO}
          </div>
          <button
            type="button"
            onClick={toggleSidebar}
            className="hidden size-6 items-center justify-center rounded text-icon opacity-0 transition group-hover:opacity-100 hover:bg-default/10 md:flex"
            title="Tutup sidebar"
            aria-label="Tutup sidebar"
          >
            <ChevronsLeft className="size-4" />
          </button>
        </div>

        <SidebarGroup className="py-0.5">
          <NavItemDemo
            href="/demo/catat"
            icon={<Plus className="size-[18px] text-icon" />}
            label="Catat Log Baru"
            onNavigate={tutupDiPonsel}
          />
        </SidebarGroup>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <MenuLabel title={`SKP ${TAHUN_DEMO} (Demo)`} />
          {MENU_DEMO.map((item) => {
            const isSelected =
              item.href === "/demo"
                ? pathname === "/demo"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <NavItemDemo
                key={item.href}
                href={item.href}
                icon={item.icon}
                label={item.label}
                selected={isSelected}
                onNavigate={tutupDiPonsel}
              >
                {item.href === "/demo/log" && (
                  <span className="ml-auto pl-2 text-[12px] font-normal tabular-nums text-slate-500">
                    {logs.length}
                  </span>
                )}
              </NavItemDemo>
            );
          })}
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="px-3 pb-3">
        <div className="rounded-md border border-slate-200/70 bg-slate-50/70 px-2.5 py-2.5 text-[12px] leading-snug">
          <div className="border-b border-slate-200/70 pb-2">
            <div className="truncate text-[12.5px] font-medium text-slate-800">{profil.nama}</div>
            <div className="truncate text-[11px] text-slate-500">
              {profil.jabatan} · {profil.unit_kerja}
            </div>
            <Link
              href="/demo/integrasi"
              onClick={tutupDiPonsel}
              className="mt-1.5 inline-flex items-center gap-1.5 text-[12px] font-medium text-slate-800 hover:underline"
              title="Simulasi saldo kredit demo"
            >
              <Coins className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="tabular-nums">{saldoDemo.toLocaleString("id-ID")} kredit (simulasi)</span>
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-x-1 gap-y-0.5 py-1.5">
            <Link
              href="/demo/integrasi"
              onClick={tutupDiPonsel}
              className="inline-flex w-full items-center gap-1.5 whitespace-nowrap rounded px-1.5 py-1 text-[11.5px] text-slate-600 transition-colors hover:bg-default/5 hover:text-slate-900"
            >
              <Plug className="size-3 shrink-0" aria-hidden="true" />
              <span>Integrasi</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                tutupDiPonsel();
                mulaiTur(true);
              }}
              className="inline-flex w-full items-center gap-1.5 whitespace-nowrap rounded px-1.5 py-1 text-left text-[11.5px] text-slate-600 transition-colors hover:bg-default/5 hover:text-slate-900"
            >
              <Compass className="size-3 shrink-0" aria-hidden="true" />
              <span>Tur interaktif 10 langkah</span>
            </button>
          </div>

          <div className="border-t border-slate-200/70 pt-1.5">
            <Link
              href="/"
              className="inline-flex w-full items-center gap-1.5 whitespace-nowrap rounded px-1.5 py-1 text-[11.5px] text-slate-600 transition-colors hover:bg-default/5 hover:text-slate-900"
            >
              <LogOut className="size-3 shrink-0" aria-hidden="true" />
              <span>Keluar demo</span>
            </Link>
          </div>
        </div>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

function TopbarDemo({
  isFullWidth,
  onToggleFullWidth,
}: {
  isFullWidth: boolean;
  onToggleFullWidth: () => void;
}) {
  const { state, isMobile, toggleSidebar } = useSidebar();
  const pathname = usePathname();
  const showOpen = isMobile || state === "collapsed";

  const currentPage =
    HALAMAN_DEMO.find((m) =>
      m.href === "/demo" ? pathname === "/demo" : pathname === m.href || pathname.startsWith(`${m.href}/`),
    ) ?? HALAMAN_DEMO[0];

  return (
    <div className="sticky top-0 z-30 flex h-11 items-center gap-2 border-b border-slate-200/80 bg-white/95 px-3 backdrop-blur">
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

      <nav className="flex min-w-0 items-center gap-1 text-[14px] text-slate-500" aria-label="Breadcrumb demo">
        <span className="hidden truncate px-1 sm:inline">SKP {TAHUN_DEMO}</span>
        <span className="hidden text-slate-300 sm:inline">/</span>
        <span className="flex min-w-0 items-center gap-1.5 truncate rounded-md px-1.5 py-0.5 text-slate-800">
          <span className="select-none text-[15px] leading-none">{currentPage.icon}</span>
          <span className="truncate font-medium">{currentPage.label}</span>
        </span>
      </nav>

      <div className="ml-auto flex items-center gap-1.5">
        <TombolTema />
        <Button
          variant="hint"
          size="sm"
          className="h-7 px-2 text-[13px] font-normal text-slate-600"
          onClick={onToggleFullWidth}
          title={isFullWidth ? "Beralih ke tampilan normal (boxed)" : "Beralih ke tampilan layar penuh"}
        >
          {isFullWidth ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
          <span className="hidden xl:inline">{isFullWidth ? "Boxed" : "Layar Penuh"}</span>
        </Button>
        <Link href="/demo/catat">
          <Button variant="blue" size="sm" className="h-7 px-2.5 text-[13px] font-medium">
            <Plus className="size-3.5" />
            <span>Catat Log</span>
          </Button>
        </Link>
      </div>
    </div>
  );
}

function BilahModeDemo() {
  const { peran, gantiPeran, resetDemo, mulaiTur } = useDemo();

  return (
    <div className="border-b border-amber-200 bg-amber-50/90 px-3 py-2 text-[12px] text-amber-950">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2">
        <span className="font-semibold">Mode Demo (Data Fiktif)</span>
        <span className="hidden text-amber-800 sm:inline">· Tanpa login, perubahan hanya di browser ini.</span>

        <div className="inline-flex rounded-md border border-amber-300 bg-white p-0.5" role="group" aria-label="Pilih peran demo">
          <button
            type="button"
            onClick={() => gantiPeran("asn")}
            className={`rounded px-2 py-0.5 text-[11.5px] font-medium transition-colors ${
              peran === "asn" ? "bg-blue-600 text-white" : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            ASN Umum
          </button>
          <button
            type="button"
            onClick={() => gantiPeran("dosen")}
            className={`rounded px-2 py-0.5 text-[11.5px] font-medium transition-colors ${
              peran === "dosen" ? "bg-blue-600 text-white" : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            Dosen ASN
          </button>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => mulaiTur(true)}
            className="inline-flex h-7 items-center gap-1 rounded-md border border-amber-300 bg-white px-2.5 text-[11.5px] font-medium text-slate-800 hover:bg-amber-100"
          >
            <Compass className="size-3.5 text-blue-600" />
            <span>Tur interaktif 10 langkah</span>
          </button>
          <button
            type="button"
            onClick={resetDemo}
            className="inline-flex h-7 items-center gap-1 rounded-md border border-amber-300 bg-white px-2.5 text-[11.5px] font-medium text-slate-800 hover:bg-amber-100"
            title="Kembalikan data demo ke kondisi awal"
          >
            <RotateCcw className="size-3" />
            <span>Reset</span>
          </button>
          <Link
            href="/masuk"
            className="inline-flex h-7 items-center rounded-md bg-blue-600 px-2.5 text-[11.5px] font-semibold text-white hover:bg-blue-700"
          >
            Daftar gratis
          </Link>
        </div>
      </div>
    </div>
  );
}

function DialogBatasanDemo() {
  const { batasanAktif, tutupBatasan } = useDemo();

  return (
    <Dialog open={Boolean(batasanAktif)} onOpenChange={(buka) => !buka && tutupBatasan()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{batasanAktif?.judul || "Fitur terbatas di mode demo"}</DialogTitle>
          <DialogDescription>{batasanAktif?.detail}</DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:justify-end">
          <Button variant="hint" size="sm" onClick={tutupBatasan}>
            Lanjut lihat demo
          </Button>
          <Link
            href="/masuk"
            className="inline-flex h-8 items-center justify-center rounded-md bg-blue-600 px-3 text-[13px] font-semibold text-white hover:bg-blue-700"
          >
            Daftar gratis (100 kredit)
          </Link>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function DemoShell({ children }: { children: ReactNode }) {
  const [isFullWidth, setIsFullWidth] = useState(false);

  return (
    <ToastProvider>
      <SidebarProvider>
        <SidebarDemo />
        <SidebarInset className="flex min-w-0 flex-1 flex-col bg-main">
          <BilahModeDemo />
          <TopbarDemo isFullWidth={isFullWidth} onToggleFullWidth={() => setIsFullWidth((x) => !x)} />
          <main className={`flex-1 w-full px-4 py-6 sm:px-6 ${isFullWidth ? "max-w-none" : "mx-auto max-w-5xl"}`}>
            {children}
          </main>
        </SidebarInset>
      </SidebarProvider>
      <ModalSambutanDemo />
      <TurDemoOverlay />
      <DialogBatasanDemo />
    </ToastProvider>
  );
}
