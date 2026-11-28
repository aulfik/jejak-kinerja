"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

type SidebarContextValue = {
  state: "expanded" | "collapsed";
  open: boolean;
  setOpen: (open: boolean) => void;
  openMobile: boolean;
  setOpenMobile: (open: boolean) => void;
  isMobile: boolean;
  toggleSidebar: () => void;
};

const SidebarContext = createContext<SidebarContextValue | null>(null);

export function useSidebar() {
  const ctx = useContext(SidebarContext);
  if (!ctx) throw new Error("useSidebar must be used inside <SidebarProvider>");
  return ctx;
}

/** Provides desktop collapsible & mobile drawer sidebar state plus Cmd/Ctrl+B shortcut. */
export function SidebarProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  const [openMobile, setOpenMobile] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const toggleSidebar = useCallback(() => {
    if (isMobile) {
      setOpenMobile((prev) => !prev);
    } else {
      setOpen((prev) => !prev);
    }
  }, [isMobile]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggleSidebar]);

  const state = open ? "expanded" : "collapsed";

  return (
    <SidebarContext.Provider
      value={{ state, open, setOpen, openMobile, setOpenMobile, isMobile, toggleSidebar }}
    >
      <div className="flex min-h-svh w-full bg-main">{children}</div>
    </SidebarContext.Provider>
  );
}

export function Sidebar({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const { open, openMobile, setOpenMobile, isMobile } = useSidebar();

  useEffect(() => {
    if (!isMobile || !openMobile) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpenMobile(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isMobile, openMobile, setOpenMobile]);

  if (isMobile) {
    if (!openMobile) return null;
    return (
      <>
        <div
          className="fixed inset-0 z-[64] bg-black/30 md:hidden"
          onClick={() => setOpenMobile(false)}
          aria-hidden="true"
        />
        <aside
          role="dialog"
          aria-modal="true"
          aria-label="Navigasi utama"
          className={`fixed inset-y-0 left-0 z-[65] flex w-[260px] max-w-[85vw] flex-col border-r border-border bg-sidebar text-sidebar-primary shadow-xl md:hidden ${className}`}
        >
          {children}
        </aside>
      </>
    );
  }

  if (!open) return null;

  return (
    <aside
      aria-label="Navigasi utama"
      className={`sticky top-0 hidden h-svh w-[240px] shrink-0 flex-col border-r border-border bg-sidebar text-sidebar-primary md:flex ${className}`}
    >
      {children}
    </aside>
  );
}

export function SidebarInset({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return <div className={`flex min-w-0 flex-1 flex-col bg-main ${className}`}>{children}</div>;
}

export function SidebarHeader({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return <div className={`flex flex-col gap-1 ${className}`}>{children}</div>;
}

export function SidebarContent({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return <div className={`flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-1 py-1 ${className}`}>{children}</div>;
}

export function SidebarFooter({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return <div className={`mt-auto ${className}`}>{children}</div>;
}

export function SidebarGroup({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return <div className={`flex flex-col gap-0.5 py-1 ${className}`}>{children}</div>;
}

export interface SidebarMenuItemProps extends React.HTMLAttributes<HTMLDivElement> {
  icon?: React.ReactNode;
  label: React.ReactNode;
  hint?: string;
}

export function SidebarMenuItem({
  icon,
  label,
  hint,
  className = "",
  children,
  ...props
}: SidebarMenuItemProps) {
  return (
    <div
      title={hint}
      className={`mx-1 flex min-h-7 w-[calc(100%-8px)] cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-[14px] text-sidebar-primary select-none transition-colors hover:bg-default/5 ${className}`}
      {...props}
    >
      {icon && <span className="flex size-5 shrink-0 items-center justify-center">{icon}</span>}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {children}
    </div>
  );
}

export function SidebarRail() {
  const { toggleSidebar } = useSidebar();
  return (
    <button
      type="button"
      tabIndex={-1}
      onClick={toggleSidebar}
      aria-label="Tutup sidebar"
      title="Tutup sidebar"
      className="absolute inset-y-0 -right-1 hidden w-2 cursor-ew-resize bg-transparent transition-colors hover:bg-border md:block"
    />
  );
}
