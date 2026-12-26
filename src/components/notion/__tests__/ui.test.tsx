// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import React from "react";
import {
  Button,
  MenuLabel,
  PageHeader,
  Callout,
  Tag,
  ViewTabs,
  ViewTab,
  Pill,
  SectionTitle,
  inputClass,
} from "../ui";

describe("Notion UI components", () => {
  it("PageHeader menampilkan icon, judul, dan deskripsi", () => {
    render(
      <PageHeader
        icon="📋"
        title="Ringkasan SKP"
        description="Deskripsi ringkasan kinerja dosen"
      />,
    );
    expect(screen.getByText("Ringkasan SKP")).toBeDefined();
    expect(screen.getByText("Deskripsi ringkasan kinerja dosen")).toBeDefined();
    expect(screen.getByText("📋")).toBeDefined();
  });

  it("PageHeader menjaga lebar minimal judul dan mengizinkan actions turun baris saat ruang sempit", () => {
    render(
      <PageHeader
        title="Log Harian 2026"
        description="Daftar log kegiatan harian."
        actions={<button type="button">Catat Baru</button>}
      />,
    );

    const heading = screen.getByRole("heading", { name: "Log Harian 2026" });
    const titleContainer = heading.parentElement;
    const row = titleContainer?.parentElement;
    const actionsWrapper = screen.getByRole("button", { name: "Catat Baru" }).parentElement;

    expect(titleContainer?.className).toContain("min-w-[min(100%,20rem)]");
    expect(titleContainer?.className).toContain("flex-1");
    expect(row?.className).toContain("flex-wrap");
    expect(actionsWrapper?.className).toContain("flex-wrap");
    expect(actionsWrapper?.className).not.toContain("shrink-0");
  });

  it("Callout menampilkan konten dan icon dengan tepat", () => {
    render(
      <Callout icon="💡" tone="blue">
        Perhatian: data telah sinkron.
      </Callout>,
    );
    expect(screen.getByText("Perhatian: data telah sinkron.")).toBeDefined();
    expect(screen.getByText("💡")).toBeDefined();
  });

  it("Tag merender teks label dengan warna yang sesuai", () => {
    render(<Tag color="green">Selesai</Tag>);
    const el = screen.getByText("Selesai");
    expect(el).toBeDefined();
    expect(el.className).toContain("bg-green-100");
  });

  it("ViewTabs dan ViewTab dapat dirender dengan status aktif", () => {
    render(
      <ViewTabs>
        <ViewTab active>Semua</ViewTab>
        <ViewTab>Terjadwal</ViewTab>
      </ViewTabs>,
    );
    const tabAktif = screen.getByRole("tab", { name: "Semua" });
    expect(tabAktif.getAttribute("aria-selected")).toBe("true");
    const tabNonAktif = screen.getByRole("tab", { name: "Terjadwal" });
    expect(tabNonAktif.getAttribute("aria-selected")).toBe("false");
  });

  it("Pill chip merender dengan status aktif dan non-aktif", () => {
    render(
      <div>
        <Pill active>Utama</Pill>
        <Pill>Tambahan</Pill>
      </div>,
    );
    const pillUtama = screen.getByRole("button", { name: "Utama" });
    expect(pillUtama.className).toContain("bg-blue-50");
  });

  it("SectionTitle menampilkan judul dan meta", () => {
    render(<SectionTitle meta="10 RHK">Daftar RHK</SectionTitle>);
    expect(screen.getByText("Daftar RHK")).toBeDefined();
    expect(screen.getByText("10 RHK")).toBeDefined();
  });

  it("Button merender varian dan tetap memakai class override tinggi", () => {
    render(
      <div>
        <Button variant="blue" size="sm" className="h-7 px-2">
          Simpan
        </Button>
        <Button variant="white" size="sm">
          Batal
        </Button>
        <MenuLabel title="SKP 2026" />
      </div>,
    );
    const btnBlue = screen.getByRole("button", { name: "Simpan" });
    expect(btnBlue.className).toContain("bg-blue");
    expect(btnBlue.className).toContain("h-7");
    expect(btnBlue.className).not.toContain("h-8");
    const btnWhite = screen.getByRole("button", { name: "Batal" });
    expect(btnWhite.className).toContain("text-slate-700");
    expect(screen.getByText("SKP 2026")).toBeDefined();
  });

  it("inputClass memakai placeholder:text-slate-500 agar kontras memenuhi ambang WCAG (UI-K02)", () => {
    const daftarKelasKonstanta = inputClass.split(/\s+/);
    expect(daftarKelasKonstanta).toContain("placeholder:text-slate-500");
    expect(daftarKelasKonstanta).not.toContain("placeholder:text-slate-400");

    render(<input className={inputClass} placeholder="Cari" />);
    const input = screen.getByPlaceholderText("Cari");
    const daftarKelasInput = input.className.split(/\s+/);
    expect(daftarKelasInput).toContain("placeholder:text-slate-500");
    expect(daftarKelasInput).not.toContain("placeholder:text-slate-400");
  });
});
