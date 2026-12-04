"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus, ChevronsLeft, LogOut, Settings, Coins, HelpCircle, Shield, Plug, Compass } from "lucide-react";
import { bersihkanSemuaDrafImporLokal } from "@/lib/draf-impor";
import { TombolUlangTur } from "@/components/onboarding";
import {
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/layout/sidebar";
import { MenuLabel } from "@/components/notion/ui";

export interface AppSidebarProfile {
  nama: string | null;
  nip: string | null;
  jabatan: string | null;
  unit_kerja: string | null;
  instansi: string | null;
}

export interface AppSidebarProps {
  profile: AppSidebarProfile | null;
  tahun: number;
  logCount?: number;
  kredit?: number | null;
  isAdmin?: boolean;
}

export const MENU_ITEMS = [
  { href: "/", label: "Beranda", icon: "📋", hint: "Ringkasan SKP & capaian", tur: "beranda" },
  { href: "/catat", label: "Catat", icon: "✨", hint: "Cerita kegiatan via AI", tur: "catat" },
  { href: "/log", label: "Log Harian", icon: "📝", hint: "Daftar log kegiatan SKP", tur: "log" },
  { href: "/realisasi", label: "Realisasi", icon: "📊", hint: "Realisasi periodik & narasi", tur: "realisasi" },
  { href: "/rencana", label: "Rencana SKP", icon: "🎯", hint: "RHK & indikator aktif", tur: "rencana" },
  { href: "/pohon", label: "Pohon Kinerja", icon: "🌳", hint: "Alur RHK, log, dan realisasi", tur: "pohon" },
];

function getInitials(name?: string | null): string {
  if (!name) return "JK";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Menu sebagai <Link> supaya halaman tujuan di-prefetch dan bisa dibuka di tab baru.
 * SidebarMenuItem notion-kit selalu merender <div>, jadi fokus dan klik dipegang <a> pembungkusnya.
 */
function NavItem({
  href,
  selected,
  onNavigate,
  className,
  tur,
  ...props
}: {
  href: string;
  tur?: string;
  selected?: boolean;
  onNavigate: () => void;
  label: React.ReactNode;
  icon?: React.ReactNode;
  hint?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={selected ? "page" : undefined}
      data-tur={tur}
      className="block rounded-md outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
    >
      {/* role="none": notion-kit memberi role="menuitem", yang membuat tautan kehilangan nama aksesibelnya. */}
      <SidebarMenuItem
        role="none"
        className={`${selected ? "bg-default/5 font-medium text-slate-900" : ""} ${className ?? ""}`}
        {...props}
      />
    </Link>
  );
}

export function AppSidebar({ profile, tahun, logCount, kredit, isAdmin = false }: AppSidebarProps) {
  const pathname = usePathname();
  const { isMobile, setOpenMobile, toggleSidebar } = useSidebar();

  // Di ponsel, sidebar ditutup setelah memilih menu.
  const tutupDiPonsel = () => {
    if (isMobile) setOpenMobile(false);
  };

  const displayName = profile?.nama || "Pegawai ASN";
  const displayTitle = profile?.jabatan || "ASN / Fungsional";
  const displayUnit = profile?.unit_kerja || profile?.instansi || "Instansi";
  const initials = getInitials(profile?.nama);

  return (
    <Sidebar>
      <SidebarHeader className="px-1 pt-2">
        <div className="group flex h-8 items-center gap-2 rounded-md px-2 mx-1 hover:bg-default/5">
          <div className="flex size-[22px] shrink-0 items-center justify-center rounded-[5px] bg-[#e5e3df] text-[11px] font-semibold text-slate-700">
            {initials}
          </div>
          <div className="min-w-0 flex-1 truncate text-[14px] font-medium text-slate-800">
            Jejak Kinerja · {tahun}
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
          <NavItem
            icon={<Plus className="size-[18px] text-icon" />}
            label="Catat Log Baru"
            href="/catat"
            onNavigate={tutupDiPonsel}
          />
        </SidebarGroup>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <MenuLabel title={`SKP ${tahun}`} />
          {MENU_ITEMS.map((item) => {
            const isSelected =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <NavItem
                key={item.href}
                icon={<span className="select-none text-[15px] leading-none">{item.icon}</span>}
                label={item.label}
                href={item.href}
                tur={item.tur}
                selected={isSelected}
                onNavigate={tutupDiPonsel}
              >
                {item.href === "/log" && typeof logCount === "number" && logCount > 0 && (
                  <span className="ml-auto pl-2 text-[12px] font-normal text-slate-500 tabular-nums">
                    {logCount}
                  </span>
                )}
              </NavItem>
            );
          })}
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="px-3 pb-3">
        <div className="rounded-md border border-slate-200/70 bg-slate-50/70 px-2.5 py-2.5 text-[12px] leading-snug">
          <div className="border-b border-slate-200/70 pb-2">
            <div className="truncate text-[12.5px] font-medium text-slate-800">{displayName}</div>
            <div className="truncate text-[11px] text-slate-500">
              {displayTitle} · {displayUnit}
            </div>
            {kredit != null && (
              <Link
                href="/langganan"
                data-tur="kredit"
                onClick={tutupDiPonsel}
                className={`mt-1.5 inline-flex items-center gap-1.5 text-[12px] font-medium hover:underline ${
                  kredit <= 0 ? "text-red-700" : "text-slate-800"
                }`}
                title="Saldo kredit AI"
              >
                <Coins className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="tabular-nums">{kredit.toLocaleString("id-ID")} kredit</span>
              </Link>
            )}
          </div>

          <div className="grid grid-cols-2 gap-x-1 gap-y-0.5 py-1.5">
            <Link
              href="/pengaturan"
              onClick={tutupDiPonsel}
              className="inline-flex w-full items-center gap-1.5 rounded px-1.5 py-1 text-[11.5px] text-slate-600 hover:bg-default/5 hover:text-slate-900 transition-colors whitespace-nowrap"
              title="Profil, akun, dan asisten"
            >
              <Settings className="size-3 shrink-0" aria-hidden="true" />
              <span>Pengaturan</span>
            </Link>
            <Link
              href="/integrasi"
              onClick={tutupDiPonsel}
              className="inline-flex w-full items-center gap-1.5 rounded px-1.5 py-1 text-[11.5px] text-slate-600 hover:bg-default/5 hover:text-slate-900 transition-colors whitespace-nowrap"
              title="Google Drive, iCal, ekstensi, dan Telegram"
            >
              <Plug className="size-3 shrink-0" aria-hidden="true" />
              <span>Integrasi</span>
            </Link>
            <Link
              href="/bantuan"
              data-tur="bantuan"
              onClick={tutupDiPonsel}
              className="inline-flex w-full items-center gap-1.5 rounded px-1.5 py-1 text-[11.5px] text-slate-600 hover:bg-default/5 hover:text-slate-900 transition-colors whitespace-nowrap"
              title="Pusat bantuan"
            >
              <HelpCircle className="size-3 shrink-0" aria-hidden="true" />
              <span>Bantuan</span>
            </Link>
            <TombolUlangTur
              icon={<Compass className="size-3 shrink-0" aria-hidden="true" />}
              className="inline-flex w-full items-center gap-1.5 rounded px-1.5 py-1 text-left text-[11.5px] text-slate-600 hover:bg-default/5 hover:text-slate-900 transition-colors whitespace-nowrap"
            />
          </div>

          <div className="grid grid-cols-2 gap-x-1 border-t border-slate-200/70 pt-1.5">
            {isAdmin && (
              <Link
                href="/admin"
                onClick={tutupDiPonsel}
                className="inline-flex w-full items-center gap-1.5 rounded px-1.5 py-1 text-[11.5px] text-slate-600 hover:bg-default/5 hover:text-slate-900 transition-colors whitespace-nowrap"
                title="Panel pengelola sistem"
              >
                <Shield className="size-3 shrink-0" aria-hidden="true" />
                <span>Admin</span>
              </Link>
            )}
            <form
              action="/auth/keluar"
              method="post"
              onSubmit={() => bersihkanSemuaDrafImporLokal()}
              className={isAdmin ? "" : "col-span-2"}
            >
              <button
                type="submit"
                className="inline-flex w-full items-center gap-1.5 rounded px-1.5 py-1 text-[11.5px] text-slate-600 hover:bg-default/5 hover:text-red-600 transition-colors whitespace-nowrap"
                title="Keluar dari akun"
              >
                <LogOut className="size-3 shrink-0" aria-hidden="true" />
                <span>Keluar</span>
              </button>
            </form>
          </div>
        </div>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
