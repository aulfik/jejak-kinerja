// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { PanelKesiapan } from "../panel-kesiapan";
import { hitungKesiapanPeriode } from "@/lib/kesiapan";

afterEach(() => {
  cleanup();
});

const ringkasanContoh = hitungKesiapanPeriode({
  periode: "TW4",
  tahun: 2026,
  hariIni: "2026-12-16",
  rhk: [
    { id: "r1", code: "U-1", shortTitle: "Pengajaran", jenis: "Utama" },
    { id: "r2", code: "U-2", shortTitle: "Penelitian", jenis: "Utama" },
  ],
  logs: [
    {
      id: "l1",
      tanggal: "2026-11-02",
      rhk_id: "r1",
      nama_aktivitas: "Mengajar",
      dokumen_pendukung: ["BAP.pdf"],
    },
  ],
  tersimpan: { r1: "Narasi U-1 selesai." },
});

describe("PanelKesiapan", () => {
  it("merender mode lengkap dengan matriks RHK, filter hanya gap, dan 6 item checklist", () => {
    render(<PanelKesiapan ringkasan={ringkasanContoh} />);

    expect(screen.getByText(/Mode Kesiapan Akhir Tahun/)).toBeTruthy();
    expect(screen.getByText("50%")).toBeTruthy();
    expect(screen.getByText("Pengajaran")).toBeTruthy();
    expect(screen.getByText("Penelitian")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Hanya yang ada gap (1)" }));
    expect(screen.queryByText("Pengajaran")).toBeNull();
    expect(screen.getByText("Penelitian")).toBeTruthy();

    expect(screen.getByText("Checklist Sebelum Evaluasi")).toBeTruthy();
    expect(screen.getByText("Semua log harian sudah terhubung ke RHK")).toBeTruthy();
    expect(screen.getByText("Siap salin ke portal e-Kinerja dan unduh arsip")).toBeTruthy();
  });

  it("merender mode ringkas dengan skor kesiapan, tag gap, dan tautan Mode Kesiapan", () => {
    render(<PanelKesiapan ringkasan={ringkasanContoh} ringkas />);

    expect(screen.getByText("1/2 RHK siap")).toBeTruthy();
    expect(screen.getByText(/2 gap/)).toBeTruthy();
    const link = screen.getByRole("link", { name: "Buka Mode Kesiapan →" });
    expect(link.getAttribute("href")).toBe("/realisasi?periode=TW4&mode=kesiapan");
  });
});
