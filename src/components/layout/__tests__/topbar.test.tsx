// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import React from "react";

const pathnameMock = vi.fn(() => "/admin");
vi.mock("next/navigation", () => ({
  usePathname: () => pathnameMock(),
  useRouter: () => ({ refresh: vi.fn(), replace: vi.fn(), push: vi.fn() }),
}));

import { SidebarProvider } from "../sidebar";
import { Topbar } from "../topbar";

function kelasDari(el: Element | null): string[] {
  return (el?.className || "").split(/\s+/).filter(Boolean);
}

describe("Topbar", () => {
  beforeEach(() => {
    // jsdom tidak menyediakan matchMedia; SidebarProvider memakainya untuk deteksi layar ponsel.
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: true,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })) as unknown as typeof window.matchMedia;
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  function renderTopbar() {
    return render(
      <SidebarProvider>
        <Topbar tahun={2026} pilihanTahun={[2026]} isFullWidth={false} onToggleFullWidth={() => {}} />
      </SidebarProvider>,
    );
  }

  it("menampilkan label halaman dan hanya kontrol esensial di layar ponsel", () => {
    pathnameMock.mockReturnValue("/admin");
    renderTopbar();

    const breadcrumb = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(breadcrumb.textContent).toContain("Admin");

    // Tautan portal OSDM disembunyikan di bawah sm agar topbar tidak melebar ke luar layar 360px.
    const portal = screen.getByRole("link", { name: /Buka portal/i });
    expect(kelasDari(portal)).toContain("hidden");
    expect(kelasDari(portal)).toContain("sm:inline-flex");

    // Tombol tema disembunyikan di bawah sm (masih tersedia di halaman Pengaturan).
    const tema = screen.getByRole("button", { name: /^Tema:/ });
    expect(kelasDari(tema.closest("span"))).toContain("hidden");
    expect(kelasDari(tema.closest("span"))).toContain("sm:inline-flex");

    // Tombol Layar Penuh/Boxed disembunyikan di bawah md.
    const layarPenuh = screen.getByRole("button", { name: /Beralih ke tampilan/i });
    expect(kelasDari(layarPenuh.closest("span"))).toContain("hidden");
    expect(kelasDari(layarPenuh.closest("span"))).toContain("md:inline-flex");

    // Kontrol esensial tetap tampil.
    expect(screen.getByRole("link", { name: /Aktivitas & notifikasi/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Pilih tahun SKP 2026" })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Catat Log/i })).toBeTruthy();
  });

  it("menampilkan label Admin · Token AI pada rute /admin/token (REAUDIT-30)", () => {
    pathnameMock.mockReturnValue("/admin/token");
    renderTopbar();
    const breadcrumb = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(breadcrumb.textContent).toContain("Admin · Token AI");
  });

  it("pemisah breadcrumb memakai text-slate-500 dan aria-hidden=true (UI-K05)", () => {
    pathnameMock.mockReturnValue("/admin");
    renderTopbar();
    const breadcrumb = screen.getByRole("navigation", { name: "Breadcrumb" });
    const pemisah = [...breadcrumb.querySelectorAll("span")].find(
      (s) => s.textContent?.trim() === "/",
    );
    expect(pemisah).toBeTruthy();
    const daftarKelas = pemisah!.className.split(/\s+/);
    expect(daftarKelas).toContain("text-slate-500");
    expect(daftarKelas).not.toContain("text-slate-300");
    expect(pemisah!.getAttribute("aria-hidden")).toBe("true");
  });
});
