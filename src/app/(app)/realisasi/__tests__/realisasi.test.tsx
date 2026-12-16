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

    // Data teks tersimpan harus muncul di editor manual
    expect(screen.getByDisplayValue("Realisasi terlaksana 100% dengan bukti BAP terlampir.")).toBeDefined();

    // Tombol Salin harus ada
    expect(screen.getByText("Salin")).toBeDefined();
  });

  it("menampilkan tombol kecil log harian terhubung & pratinjau ringkas sebelum AI serta simpan manual", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ok: true }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <Realisasi
        periode="TW1"
        tahun={2026}
        rhk={mockRhk}
        tersimpan={{}}
        logsByRhk={{
          "rhk-1": [
            {
              id: "log-1",
              tanggal: "2026-02-10",
              nama_aktivitas: "Mengajar Kalkulus",
              deskripsi: "Pertemuan minggu kedua di kelas A",
              kuantitas: 2,
              satuan: "SKS",
              dokumen_pendukung: ["BAP-2.pdf"],
            },
          ],
        }}
        jumlahMenungguRhk={2}
      />,
    );

    // Peringatan log menunggu RHK & tombol pil log harian muncul
    expect(screen.getByText(/2 log harian/i)).toBeDefined();
    expect(screen.getByText("Log harian terhubung (1)")).toBeDefined();
    const pilLog = screen.getByRole("button", { name: /Mengajar Kalkulus/i });
    fireEvent.click(pilLog);
    expect(screen.getByText("Pertemuan minggu kedua di kelas A")).toBeDefined();
    expect(screen.getByText(/Bukti: BAP-2.pdf/)).toBeDefined();

    // Edit manual & simpan tanpa Susun AI
    const editor = screen.getByPlaceholderText(/Tulis realisasi U-1 secara manual/i);
    fireEvent.change(editor, { target: { value: "Terlaksana 2 SKS perkuliahan Kalkulus." } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(fetchMock.mock.calls[0][0]).toBe("/api/realisasi/simpan");
    vi.unstubAllGlobals();
  });

  it("tombol Susun RHK dengan AI hanya menyusun baris RHK yang dipilih", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        ok: true,
        item: {
          rhkCode: "U-2",
          narasi: "Narasi AI khusus U-2",
          kondisi: "terisi",
          jejak: "BAP",
          peringatan: [],
          kekurangan: [],
        },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <Realisasi
        periode="TW2"
        tahun={2026}
        rhk={[
          ...mockRhk,
          { id: "rhk-2", code: "U-2", shortTitle: "Penelitian Dosen", title: "Melaksanakan penelitian", jenis: "Utama" },
        ]}
        tersimpan={{}}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Susun U-2 dengan AI" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.rhkCode).toBe("U-2");
    expect(await screen.findByDisplayValue("Narasi AI khusus U-2")).toBeDefined();
    vi.unstubAllGlobals();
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

    const tombolSusun = screen.getByRole("button", { name: "Susun dengan AI" });
    fireEvent.click(tombolSusun);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    const callBody = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(callBody.periode).toBe("TW3");
    expect(callBody.rhkCode).toBe("U-1");
    expect(callBody.putaranId).toBeDefined();

    await waitFor(() => {
      expect(screen.getByDisplayValue("Hasil narasi AI untuk U-1")).toBeDefined();
    });
  });

  it("menampilkan peringatan kualitas log jika ada duplikat atau log tanpa bukti dukung", () => {
    render(
      <Realisasi
        periode="TW1"
        tahun={2026}
        hariIni="2026-03-25"
        rhk={mockRhk}
        tersimpan={{}}
        logsByRhk={{
          "rhk-1": [
            {
              id: "l-1",
              tanggal: "2026-03-10",
              nama_aktivitas: "Mengajar Kalkulus",
              deskripsi: "Pertemuan 1",
              kuantitas: 2,
              satuan: "SKS",
              dokumen_pendukung: [],
            },
            {
              id: "l-2",
              tanggal: "2026-03-10",
              nama_aktivitas: "Mengajar Kalkulus",
              deskripsi: "Entri ganda",
              kuantitas: 2,
              satuan: "SKS",
              dokumen_pendukung: [],
            },
          ],
        }}
      />,
    );

    expect(screen.getByText(/6 hari menjelang akhir TW1 2026/i)).toBeDefined();
    expect(screen.getByText(/2 log kemungkinan duplikat/i)).toBeDefined();
    expect(screen.getByText(/2 log tanpa bukti dukung/i)).toBeDefined();
  });

  it("menampilkan tombol Batal setelah Susun ulang RHK membentuk draf AI dan mengembalikan teks tersimpan saat diklik", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        ok: true,
        item: {
          rhkCode: "U-1",
          narasi: "Draf baru hasil susun ulang AI",
          kondisi: "terisi",
          jejak: "BAP",
          peringatan: [],
          kekurangan: [],
        },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <Realisasi
        periode="TW1"
        tahun={2026}
        rhk={mockRhk}
        tersimpan={{ "rhk-1": "Narasi tersimpan awal." }}
      />,
    );

    expect(screen.queryByRole("button", { name: "Batal" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Susun ulang U-1 dengan AI" }));

    expect(await screen.findByDisplayValue("Draf baru hasil susun ulang AI")).toBeDefined();
    const btnBatal = screen.getByRole("button", { name: "Batal" });
    fireEvent.click(btnBatal);

    expect(screen.getByDisplayValue("Narasi tersimpan awal.")).toBeDefined();
    expect(screen.queryByRole("button", { name: "Batal" })).toBeNull();
    vi.unstubAllGlobals();
  });

  it("membuka dialog konfirmasi in-app saat menyimpan timpa realisasi tersimpan", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ok: true }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <Realisasi
        periode="TW1"
        tahun={2026}
        rhk={mockRhk}
        tersimpan={{ "rhk-1": "Narasi tersimpan lama." }}
      />,
    );

    const editor = screen.getByDisplayValue("Narasi tersimpan lama.");
    fireEvent.change(editor, { target: { value: "Narasi realisasi yang diperbarui." } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan (timpa)" }));

    expect(screen.getByRole("dialog")).toBeDefined();
    expect(screen.getByText("Timpa realisasi U-1?")).toBeDefined();
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Ya, Timpa" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(fetchMock.mock.calls[0][0]).toBe("/api/realisasi/simpan");
    vi.unstubAllGlobals();
  });

  it("mempertahankan teks tersimpan saat RHK 0 log dikosongkan AI dan mengizinkan Kosongkan realisasi", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url === "/api/realisasi") {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ok: true,
            item: {
              rhkCode: "U-1",
              narasi: "",
              kondisi: "dikosongkan",
              jejak: "Tidak ada log pada periode ini",
              peringatan: [],
              kekurangan: [],
            },
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <Realisasi
        periode="TW2"
        tahun={2026}
        rhk={mockRhk}
        tersimpan={{ "rhk-1": "Narasi tersimpan dari portal." }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Susun ulang U-1 dengan AI" }));

    expect(await screen.findByText(/Narasi tersimpan tetap dipertahankan/i)).toBeDefined();
    expect(screen.getByDisplayValue("Narasi tersimpan dari portal.")).toBeDefined();
    expect(screen.queryByText("Alasan tidak aktif (dari Anda):")).toBeNull();
    expect(screen.queryByText("Belum disimpan")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Kosongkan editor" }));
    expect(screen.getByText("Belum disimpan")).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Kosongkan realisasi" }));
    expect(screen.getByText("Kosongkan realisasi U-1?")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Ya, Kosongkan" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    const simpanCall = fetchMock.mock.calls[1] as unknown as [string, RequestInit];
    expect(simpanCall[0]).toBe("/api/realisasi/simpan");
    expect(JSON.parse(String(simpanCall[1].body))).toMatchObject({
      rhkId: "rhk-1",
      periode: "TW2",
      tahun: 2026,
      teks: "",
    });
    await waitFor(() => expect(screen.queryByText("Belum disimpan")).toBeNull());
    vi.unstubAllGlobals();
  });

  it("menampilkan label tanpa log saat RHK 0 log tidak memiliki teks tersimpan", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          item: {
            rhkCode: "U-1",
            narasi: "",
            kondisi: "dikosongkan",
            jejak: "Tidak ada log pada periode ini",
            peringatan: [],
            kekurangan: [],
          },
        }),
      }),
    );

    render(<Realisasi periode="TW2" tahun={2026} rhk={mockRhk} tersimpan={{}} />);

    fireEvent.click(screen.getByRole("button", { name: "Susun dengan AI" }));

    expect(await screen.findByText("Tidak ada log terhubung di periode ini:")).toBeDefined();
    expect(screen.queryByText("Alasan tidak aktif (dari Anda):")).toBeNull();
    vi.unstubAllGlobals();
  });

  it("membuka dan menutup dashboard Mode Kesiapan saat tombol diklik", () => {
    render(
      <Realisasi
        periode="TW4"
        tahun={2026}
        hariIni="2026-12-16"
        rhk={mockRhk}
        tersimpan={{}}
      />,
    );

    const tombol = screen.getByRole("button", { name: "Mode Kesiapan" });
    expect(tombol.getAttribute("aria-expanded")).toBe("false");

    fireEvent.click(tombol);
    expect(screen.getByRole("button", { name: "Tutup Mode Kesiapan" }).getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("Matriks Kesiapan per RHK")).toBeDefined();
    expect(screen.getByText("Checklist Sebelum Evaluasi")).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Tutup Mode Kesiapan" }));
    expect(screen.queryByText("Matriks Kesiapan per RHK")).toBeNull();
  });

  it("menampilkan skor audit konsistensi dan dialog gerbang sebelum salin serta menyimpan umpan balik atasan", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ok: true }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <Realisasi
        periode="TW1"
        tahun={2026}
        rhk={[
          {
            ...mockRhk[0],
            indikator: ["Jumlah SKS pengajaran"],
            targetDeskripsi: "12 SKS per semester",
          },
        ]}
        tersimpan={{ "rhk-1": "Kegiatan berjalan lancar; Sumber data: SK Dekan;" }}
      />,
    );

    expect(screen.getByText(/Konsistensi \d+\/100/)).toBeDefined();
    expect(screen.getByText("Audit konsistensi")).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Salin realisasi U-1" }));
    expect(screen.getByRole("dialog")).toBeDefined();
    expect(screen.getByText("Periksa konsistensi sebelum salin ke portal")).toBeDefined();
    expect(writeText).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Tetap salin" }));
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith("Kegiatan berjalan lancar; Sumber data: SK Dekan;"),
    );

    fireEvent.click(screen.getByRole("button", { name: /Rincian audit/i }));
    const textareaUmpan = screen.getByLabelText("Catatan umpan balik atasan U-1");
    fireEvent.change(textareaUmpan, { target: { value: "Tambahkan jumlah SKS pada kalimat pertama." } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan catatan atasan" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
      rhkId: "rhk-1",
      periode: "TW1",
      tahun: 2026,
      umpanBalikAtasan: "Tambahkan jumlah SKS pada kalimat pertama.",
      umpanBalikDitindaklanjuti: false,
    });
    vi.unstubAllGlobals();
  });
});
