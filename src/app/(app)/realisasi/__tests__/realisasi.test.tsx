// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import React from "react";
import { Realisasi } from "../realisasi";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
}));

describe("Realisasi Component", () => {
  const mockRhk = [
    {
      id: "rhk-1",
      code: "U-1",
      shortTitle: "Pengajaran Sarjana",
      title: "Melaksanakan pengajaran program sarjana",
      jenis: "Utama" as const,
    },
  ];

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("merender tab periode dan daftar RHK dengan data tersimpan", () => {
    const mockTersimpan = {
      "rhk-1": "Realisasi terlaksana 100% dengan bukti BAP terlampir.",
    };

    render(
      <Realisasi
        periode="TW1"
        tahun={2026}
        rhk={mockRhk}
        tersimpan={mockTersimpan}
      />,
    );

    // Tab periode harus ada
    expect(screen.getByRole("tab", { name: "Triwulan I (Jan–Mar)" })).toBeDefined();
    expect(screen.getByRole("tab", { name: "Triwulan II (Apr–Jun)" })).toBeDefined();

    // RHK code & shortTitle harus tampil
    expect(screen.getByText("Pengajaran Sarjana")).toBeDefined();

    // Data teks tersimpan harus muncul
    expect(screen.getByText("Realisasi terlaksana 100% dengan bukti BAP terlampir.")).toBeDefined();

    // Tombol Salin harus ada
    expect(screen.getByText("Salin")).toBeDefined();
  });

  it("menampilkan saldo dan perkiraan kredit", () => {
    render(<Realisasi periode="TW1" tahun={2026} rhk={mockRhk} tersimpan={{}} kredit={120} />);

    expect(screen.getByText(/Saldo 120 kredit/i)).toBeDefined();
    expect(screen.getByRole("button", { name: /Susun dengan AI/i })).toBeDefined();
  });

  it("menampilkan kotak kredit tidak cukup dan paket saat API menjawab 402", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 402,
        json: async () => ({ galat: "Kredit Anda sudah habis.", kreditHabis: true }),
      }),
    );
    render(
      <Realisasi periode="TW1" tahun={2026} rhk={mockRhk} tersimpan={{}} waAdmin="62812345678" kredit={0} />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Susun dengan AI/i }));
    expect(await screen.findByText("Kredit tidak cukup")).toBeDefined();
    expect(screen.getByText("Kredit Anda sudah habis.")).toBeDefined();
    expect(screen.getAllByText("Beli lewat WhatsApp").length).toBeGreaterThan(0);
    vi.unstubAllGlobals();
  });

  it("memanggil API realisasi per RHK dengan putaranId saat susun diklik", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        ok: true,
        item: {
          rhkCode: "U-1",
          narasi: "Hasil narasi AI untuk U-1",
          kondisi: "terisi",
          jejak: "BAP",
          peringatan: [],
          kekurangan: [],
        },
      }),
    });
    global.fetch = fetchMock;

    render(
      <Realisasi
        periode="TW3"
        tahun={2026}
        rhk={mockRhk}
        tersimpan={{}}
      />,
    );

    const tombolSusun = screen.getByRole("button", { name: /Susun dengan AI/i });
    fireEvent.click(tombolSusun);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    const callBody = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(callBody.periode).toBe("TW3");
    expect(callBody.rhkCode).toBe("U-1");
    expect(callBody.putaranId).toBeDefined();

    await waitFor(() => {
      expect(screen.getByText("Hasil narasi AI untuk U-1")).toBeDefined();
    });
  });
});
