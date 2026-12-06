// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";

const usePathnameMock = vi.fn<() => string>();

vi.mock("next/navigation", () => ({
  usePathname: () => usePathnameMock(),
}));

import { SidebarPublik, type ItemArtikelSidebar } from "../sidebar-publik";

const CONTOH_ARTIKEL: ItemArtikelSidebar[] = [
  { slug: "01-memulai", judul: "Memulai Jejak Kinerja", kategori: "mulai" },
  { slug: "03-mencatat-kegiatan", judul: "Mencatat Kegiatan", kategori: "log" },
];

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("SidebarPublik", () => {
  it("merender empat kelompok navigasi dan menandai rute aktif", () => {
    usePathnameMock.mockReturnValue("/tentang");
    render(<SidebarPublik artikel={CONTOH_ARTIKEL} />);

    expect(screen.getByText("Fitur")).toBeTruthy();
    expect(screen.getByText("Bantuan")).toBeTruthy();
    expect(screen.getByText("Informasi")).toBeTruthy();
    expect(screen.getByText("Hukum")).toBeTruthy();

    const linkTentang = screen.getByRole("link", { name: "Tentang" });
    expect(linkTentang.getAttribute("aria-current")).toBe("page");

    const linkKontak = screen.getByRole("link", { name: "Kontak" });
    expect(linkKontak.getAttribute("aria-current")).toBeNull();
  });

  it("menandai rute fitur aktif seperti /fitur/mcp", () => {
    usePathnameMock.mockReturnValue("/fitur/mcp");
    render(<SidebarPublik artikel={CONTOH_ARTIKEL} />);

    const linkMcp = screen.getByRole("link", { name: "Server MCP" });
    expect(linkMcp.getAttribute("aria-current")).toBe("page");
  });

  it("menutup daftar panduan di /bantuan secara bawaan dan membukanya saat diklik", () => {
    usePathnameMock.mockReturnValue("/bantuan");
    render(<SidebarPublik artikel={CONTOH_ARTIKEL} />);

    expect(screen.queryByRole("link", { name: "Memulai Jejak Kinerja" })).toBeNull();

    const tombolPanduan = screen.getByRole("button", { name: "Daftar panduan (2)" });
    expect(tombolPanduan.getAttribute("aria-expanded")).toBe("false");

    fireEvent.click(tombolPanduan);
    expect(tombolPanduan.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("link", { name: "Memulai Jejak Kinerja" })).toBeTruthy();
  });

  it("otomatis membuka daftar panduan dan menandai artikel aktif di /bantuan/01-memulai", () => {
    usePathnameMock.mockReturnValue("/bantuan/01-memulai");
    render(<SidebarPublik artikel={CONTOH_ARTIKEL} />);

    const tombolPanduan = screen.getByRole("button", { name: "Daftar panduan (2)" });
    expect(tombolPanduan.getAttribute("aria-expanded")).toBe("true");

    const linkArtikel = screen.getByRole("link", { name: "Memulai Jejak Kinerja" });
    expect(linkArtikel.getAttribute("aria-current")).toBe("page");
  });

  it("membuka dan menutup panel navigasi ponsel saat tombol Menu navigasi diklik", () => {
    usePathnameMock.mockReturnValue("/kontak");
    render(<SidebarPublik artikel={CONTOH_ARTIKEL} />);

    const tombolMobile = screen.getByRole("button", { name: "Menu navigasi" });
    expect(tombolMobile.getAttribute("aria-expanded")).toBe("false");
    expect(document.getElementById("panel-sidebar-publik-ponsel")).toBeNull();

    fireEvent.click(tombolMobile);
    expect(tombolMobile.getAttribute("aria-expanded")).toBe("true");
    expect(document.getElementById("panel-sidebar-publik-ponsel")).toBeTruthy();

    fireEvent.click(tombolMobile);
    expect(tombolMobile.getAttribute("aria-expanded")).toBe("false");
    expect(document.getElementById("panel-sidebar-publik-ponsel")).toBeNull();
  });
});
