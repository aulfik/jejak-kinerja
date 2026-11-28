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
});
