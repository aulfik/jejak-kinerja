// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { PanelCerminKinerja } from "../panel-cermin-kinerja";
import { hitungCerminKinerja } from "@/lib/cermin-kinerja";

const contohRingkasan = hitungCerminKinerja({
  periode: "TW4",
  tahun: 2026,
  hariIni: "2026-12-17",
  rhk: [
    { id: "r1", code: "U-1", shortTitle: "Pengajaran Sarjana", jenis: "Utama" },
    { id: "r2", code: "U-2", shortTitle: "Penelitian Dosen", jenis: "Utama" },
  ],
  logs: [
    {
      id: "l1",
      tanggal: "2026-12-16",
      rhk_id: "r1",
      nama_aktivitas: "Mengajar Kalkulus",
      dokumen_pendukung: [],
    },
  ],
  tersimpan: {},
  kreditAiPeriode: 18,
  jumlahPanggilanAi: 2,
});

describe("PanelCerminKinerja", () => {
  afterEach(cleanup);

  it("merender perbandingan energi vs dampak dan menyaring kategori RHK", () => {
    render(<PanelCerminKinerja ringkasan={contohRingkasan} />);

    expect(screen.getByText(/Cermin Kinerja/i)).toBeDefined();
    expect(screen.getByText(/18/)).toBeDefined();
    expect(screen.getByText("Pengajaran Sarjana")).toBeDefined();
    expect(screen.getByText("Penelitian Dosen")).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: /Sibuk belum utuh/i }));
    expect(screen.getByText("Pengajaran Sarjana")).toBeDefined();
    expect(screen.queryByText("Penelitian Dosen")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Utama belum tersentuh/i }));
    expect(screen.getByText("Penelitian Dosen")).toBeDefined();
    expect(screen.queryByText("Pengajaran Sarjana")).toBeNull();
  });
});
