// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import React from "react";
import { PanelPentingTertunda } from "../panel-penting-tertunda";

describe("PanelPentingTertunda", () => {
  afterEach(cleanup);

  it("menampilkan daftar pekerjaan tertunda berurutan urgensi dengan dampak dan tautan", () => {
    render(
      <PanelPentingTertunda
        labelPeriode="Triwulan IV (Okt–Des)"
        items={[
          {
            id: "narasi-tertunda",
            kategori: "narasi",
            urgensi: "kritis",
            skorUrgensi: 90,
            judul: "2 RHK belum memiliki narasi realisasi TW4 (U-1, U-2)",
            dampak: "Tanpa narasi tersimpan, capaian kerja pada RHK terkait tidak tercatat.",
            tautan: "/realisasi?periode=TW4&status=belum",
            labelAksi: "Susun narasi",
          },
          {
            id: "hari-kosong-minggu-ini",
            kategori: "hari_kosong",
            urgensi: "sedang",
            skorUrgensi: 50,
            judul: "1 hari kerja minggu ini belum tercatat lognya",
            dampak: "Detail kegiatan lebih cepat terlupa.",
            tautan: "/catat?tanggal=2026-12-16",
            labelAksi: "Catat sekarang",
          },
        ]}
      />,
    );

    expect(screen.getByText("Penting tapi tertunda")).toBeDefined();
    expect(screen.getByText("2 prioritas")).toBeDefined();
    expect(screen.getByText("Kritis")).toBeDefined();
    expect(screen.getByText("2 RHK belum memiliki narasi realisasi TW4 (U-1, U-2)")).toBeDefined();
    expect(screen.getByRole("link", { name: "Susun narasi" })).toBeDefined();
  });

  it("menampilkan pesan tuntas saat tidak ada pekerjaan tertunda", () => {
    render(<PanelPentingTertunda labelPeriode="Triwulan IV (Okt–Des)" items={[]} />);

    expect(screen.getByText("Tuntas")).toBeDefined();
    expect(screen.getByText(/Tidak ada pekerjaan penting yang tertunda/i)).toBeDefined();
  });
});
