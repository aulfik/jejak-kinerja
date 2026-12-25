"use client";

import React, { Suspense, useEffect, useSyncExternalStore } from "react";
import { SidebarProvider, SidebarInset } from "@/components/layout/sidebar";
import { AppSidebar, type AppSidebarProfile } from "./app-sidebar";
import { Topbar } from "./topbar";
import { COOKIE_LEBAR, bacaLebarCookie } from "@/lib/tata-letak";
import { ACARA_UBAH_LEBAR, pasangLebar } from "@/components/pilih-lebar";
import { PenjagaPerubahanProvider } from "@/components/penjaga-perubahan";
import { ToastProvider } from "@/components/toast";
import { BilahNavigasi } from "@/components/bilah-navigasi";

// Kunci lama di localStorage; dipindahkan sekali ke cookie.
const KUNCI_LAMA = "skp_layout_full_width";

const subscribeLebarShell = (cb: () => void) => {
  window.addEventListener(ACARA_UBAH_LEBAR, cb);
  return () => window.removeEventListener(ACARA_UBAH_LEBAR, cb);
};

export interface AppShellProps {
  profile: AppSidebarProfile | null;
  tahun: number;
  /** Tahun yang bisa dipilih di topbar, terbaru dulu. */
  pilihanTahun: number[];
  pilihanTahunTambahan?: number[];
  denganRencana?: number[];
  denganLog?: number[];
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
  pilihanTahunTambahan = [],
  denganRencana = [],
  denganLog = [],
  logCount,
  kredit,
  isAdmin = false,
  notifBelumDibaca = 0,
  awalPenuh,
  children,
}: AppShellProps) {
  const isFullWidth = useSyncExternalStore(
    subscribeLebarShell,
    () => bacaLebarCookie(document.cookie, awalPenuh ? "penuh" : "boxed") === "penuh",
    () => awalPenuh,
  );

  // Pengguna lama yang pilihannya masih di localStorage: pindahkan ke cookie (sekali saja).
  useEffect(() => {
    try {
      const lama = localStorage.getItem(KUNCI_LAMA);
      if (lama !== null) {
        localStorage.removeItem(KUNCI_LAMA);
        if (!document.cookie.includes(`${COOKIE_LEBAR}=`)) {
          const penuh = lama === "true";
          pasangLebar(penuh ? "penuh" : "boxed");
          return;
        }
      }
    } catch {
      // localStorage bisa tidak tersedia (mis. mode privat).
    }
    document.documentElement.dataset.lebar = awalPenuh ? "penuh" : "boxed";
  }, [awalPenuh]);

  const handleToggleFullWidth = () => {
    pasangLebar(isFullWidth ? "boxed" : "penuh");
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
              pilihanTahunTambahan={pilihanTahunTambahan}
              denganRencana={denganRencana}
              denganLog={denganLog}
              isFullWidth={isFullWidth}
              notifBelumDibaca={notifBelumDibaca}
              onToggleFullWidth={handleToggleFullWidth}
            />
            <main
              data-lebar={isFullWidth ? "penuh" : "boxed"}
              className={`flex-1 w-full px-4 sm:px-6 py-6 ${isFullWidth ? "max-w-none" : "max-w-5xl mx-auto"}`}
            >
              {children}
            </main>
          </SidebarInset>
        </SidebarProvider>
      </PenjagaPerubahanProvider>
    </ToastProvider>
  );
}
