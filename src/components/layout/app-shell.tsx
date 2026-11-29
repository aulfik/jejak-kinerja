"use client";

import React, { Suspense, useState, useEffect } from "react";
import { SidebarProvider, SidebarInset } from "@/components/layout/sidebar";
import { AppSidebar, type AppSidebarProfile } from "./app-sidebar";
import { Topbar } from "./topbar";
import { COOKIE_LEBAR } from "@/lib/tata-letak";
import { PenjagaPerubahanProvider } from "@/components/penjaga-perubahan";
import { ToastProvider } from "@/components/toast";
import { BilahNavigasi } from "@/components/bilah-navigasi";

// Kunci lama di localStorage; dipindahkan sekali ke cookie.
const KUNCI_LAMA = "skp_layout_full_width";

function simpanCookie(penuh: boolean) {
  document.cookie = `${COOKIE_LEBAR}=${penuh ? "penuh" : "boxed"}; path=/; max-age=31536000; samesite=lax`;
}

export interface AppShellProps {
  profile: AppSidebarProfile | null;
  tahun: number;
  /** Tahun yang bisa dipilih di topbar, terbaru dulu. */
  pilihanTahun: number[];
  logCount?: number;
  /** Saldo kredit; null bila gagal dibaca. */
  kredit?: number | null;
  /** Hanya true untuk akun terdaftar di admin_users. */
  isAdmin?: boolean;
  /** Jumlah notifikasi belum dibaca di topbar. */
  notifBelumDibaca?: number;
  /** Nilai dari cookie di server. */
  awalPenuh: boolean;
  children: React.ReactNode;
}

export function AppShell({
  profile,
  tahun,
  pilihanTahun,
  logCount,
  kredit,
  isAdmin = false,
  notifBelumDibaca = 0,
  awalPenuh,
  children,
}: AppShellProps) {
  const [isFullWidth, setIsFullWidth] = useState<boolean>(awalPenuh);

  // Pengguna lama yang pilihannya masih di localStorage: pindahkan ke cookie (sekali saja).
  useEffect(() => {
    try {
      const lama = localStorage.getItem(KUNCI_LAMA);
      if (lama === null) return;
      localStorage.removeItem(KUNCI_LAMA);
      if (document.cookie.includes(`${COOKIE_LEBAR}=`)) return;
      simpanCookie(lama === "true");
      setIsFullWidth(lama === "true");
    } catch {
      // localStorage bisa tidak tersedia (mis. mode privat).
    }
  }, []);

  const handleToggleFullWidth = () => {
    const next = !isFullWidth;
    setIsFullWidth(next);
    simpanCookie(next);
  };

  return (
    <ToastProvider>
      <Suspense fallback={null}>
        <BilahNavigasi />
      </Suspense>
      <PenjagaPerubahanProvider>
        <SidebarProvider>
          <AppSidebar profile={profile} tahun={tahun} logCount={logCount} kredit={kredit} isAdmin={isAdmin} />
          <SidebarInset className="flex min-w-0 flex-1 flex-col bg-main">
            <Topbar
              tahun={tahun}
              pilihanTahun={pilihanTahun}
              isFullWidth={isFullWidth}
              notifBelumDibaca={notifBelumDibaca}
              onToggleFullWidth={handleToggleFullWidth}
            />
            <main className={`flex-1 w-full px-4 sm:px-6 py-6 ${isFullWidth ? "max-w-none" : "max-w-5xl mx-auto"}`}>
              {children}
            </main>
          </SidebarInset>
        </SidebarProvider>
      </PenjagaPerubahanProvider>
    </ToastProvider>
  );
}
