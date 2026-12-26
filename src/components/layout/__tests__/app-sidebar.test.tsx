// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import React from "react";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ refresh: vi.fn(), replace: vi.fn(), push: vi.fn() }),
}));

import { SidebarProvider } from "../sidebar";
import { AppSidebar } from "../app-sidebar";

describe("AppSidebar", () => {
  beforeEach(() => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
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

  it("memakai latar bg-slate-200 dan teks text-slate-700 pada avatar inisial JK agar kontras di tema gelap (UI-K01)", () => {
    render(
      <SidebarProvider>
        <AppSidebar
          profile={{ nama: null, nip: null, jabatan: null, unit_kerja: null, instansi: null }}
          tahun={2026}
        />
      </SidebarProvider>,
    );

    const avatar = screen.getByText("JK");
    const daftarKelas = avatar.className.split(/\s+/);
    expect(daftarKelas).toContain("bg-slate-200");
    expect(daftarKelas).not.toContain("bg-[#e5e3df]");
    expect(daftarKelas).toContain("text-slate-700");
  });
});
