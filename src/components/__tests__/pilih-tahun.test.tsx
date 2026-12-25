// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";

const { refreshMock, replaceMock } = vi.hoisted(() => ({
  refreshMock: vi.fn(),
  replaceMock: vi.fn(),
}));

let mockPathname = "/";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: refreshMock, replace: replaceMock }),
  usePathname: () => mockPathname,
}));

import { COOKIE_TAHUN } from "@/lib/tata-letak";
import { PilihTahun } from "../pilih-tahun";

describe("PilihTahun dropdown", () => {
  beforeEach(() => {
    refreshMock.mockClear();
    replaceMock.mockClear();
    mockPathname = "/";
    document.cookie = `${COOKIE_TAHUN}=; path=/; max-age=0`;
    window.history.replaceState({}, "", "/");
  });

  afterEach(() => {
    cleanup();
  });

  it("tetap tampil interaktif meski baru satu tahun utama, menampilkan status dan tautan impor", () => {
    render(
      <PilihTahun
        tahun={2026}
        pilihan={[2026]}
        pilihanTambahan={[2027, 2025]}
        denganRencana={[2026]}
        denganLog={[2026]}
      />,
    );

    const pemicu = screen.getByRole("button", { name: "Pilih tahun SKP 2026" });
    expect(pemicu.getAttribute("aria-expanded")).toBe("false");

    fireEvent.click(pemicu);
    expect(pemicu.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("Tahun SKP").className).toContain("text-slate-600");
    expect(screen.getByRole("menuitemradio", { name: /SKP 2026/ })).toBeTruthy();
    expect(screen.getByText("Aktif")).toBeTruthy();
    expect(screen.getByRole("menuitemradio", { name: /SKP 2027/ })).toBeTruthy();
    expect(screen.getByRole("menuitemradio", { name: /SKP 2025/ })).toBeTruthy();
    expect(screen.getAllByText("Belum ada SKP")).toHaveLength(2);

    const linkImpor = screen.getByRole("menuitem", { name: "Impor SKP tahun lain" });
    expect(linkImpor.getAttribute("href")).toBe("/rencana/impor");
  });

  it("menampilkan status Hanya log, memindah cookie tahun, dan menutup menu dengan Escape", () => {
    render(
      <PilihTahun
        tahun={2026}
        pilihan={[2026, 2025]}
        pilihanTambahan={[2027]}
        denganRencana={[2026]}
        denganLog={[2026, 2025]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Pilih tahun SKP 2026" }));
    expect(screen.getByText("Hanya log")).toBeTruthy();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Pilih tahun SKP 2026" }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: /SKP 2025/ }));

    expect(document.cookie).toContain(`${COOKIE_TAHUN}=2025`);
    expect(replaceMock).not.toHaveBeenCalled();
    expect(refreshMock).toHaveBeenCalledTimes(1);
  });

  it("memakai panel fixed selebar layar di ponsel dan right-0 di layar sm+, lalu menutup saat klik di luar", () => {
    render(
      <PilihTahun
        tahun={2026}
        pilihan={[2026]}
        pilihanTambahan={[2027]}
        denganRencana={[2026]}
        denganLog={[2026]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Pilih tahun SKP 2026" }));
    const menu = screen.getByRole("menu");

    // Di bawah breakpoint sm: panel fixed dengan jarak 12px kiri-kanan, tepat di bawah topbar (h-11 = 44px).
    // Tanpa ini menu `right-0 w-60` melebar keluar layar kiri pada ponsel (x = -108.8 di viewport 390px).
    const kelas = menu.className.split(/\s+/);
    expect(kelas).toContain("fixed");
    expect(kelas).toContain("inset-x-3");
    expect(kelas).toContain("top-[52px]");
    expect(kelas).toContain("sm:absolute");
    expect(kelas).toContain("sm:inset-x-auto");
    expect(kelas).toContain("sm:right-0");
    expect(kelas).toContain("sm:top-full");
    expect(kelas).toContain("sm:w-60");
    expect(kelas).not.toContain("absolute");

    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("menghapus parameter bulan di kalender /log saat pindah tahun", () => {
    mockPathname = "/log";
    window.history.replaceState({}, "", "/log?tampilan=kalender&bulan=2026-12");

    render(
      <PilihTahun
        tahun={2026}
        pilihan={[2026, 2025]}
        denganRencana={[2026, 2025]}
        denganLog={[2026, 2025]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Pilih tahun SKP 2026" }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: /SKP 2025/ }));

    expect(document.cookie).toContain(`${COOKIE_TAHUN}=2025`);
    expect(replaceMock).toHaveBeenCalledWith("/log?tampilan=kalender");
    expect(refreshMock).toHaveBeenCalledTimes(1);
  });
});
