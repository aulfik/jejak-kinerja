// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import React from "react";
import { DialogEditLog, type LogItem, type RhkOption } from "../dialog-edit-log";
import { DialogHubungkanRhk } from "../dialog-hubungkan-rhk";
import { DialogSalinBerurutan } from "../dialog-salin-berurutan";
import { TombolHapusLog } from "../tombol-hapus";

const refreshMock = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: refreshMock,
  }),
}));

const mockLog: LogItem = {
  id: "log-1",
  tanggal: "2026-03-15",
  rhk_id: "rhk-1",
  nama_aktivitas: "Mengajar Kelas Rekayasa",
  deskripsi: "Perkuliahan tatap muka minggu ke-3",
  kuantitas: 2,
  satuan: "SKS",
  dokumen_pendukung: ["https://example.com/bap.pdf"],
  is_holiday: false,
};

const mockRhkList: RhkOption[] = [
  {
    id: "rhk-1",
    code: "RHK 1",
    short_title: "Pengajaran",
    title: "Melaksanakan proses pengajaran sarjana",
    default_satuan: "SKS",
  },
];

describe("DialogEditLog", () => {
  afterEach(() => {
    cleanup();
  });

  it("merender form edit saat terbuka dengan data log", () => {
    const handleClose = vi.fn();
    const handleSaved = vi.fn();

    render(
      <DialogEditLog
        open={true}
        onOpenChange={handleClose}
        onSaved={handleSaved}
        log={mockLog}
        rhkList={mockRhkList}
      />,
    );

    expect(screen.getByText("Ubah Log Kegiatan")).toBeDefined();
    expect(screen.getByDisplayValue("Mengajar Kelas Rekayasa")).toBeDefined();
    expect(screen.getByDisplayValue("Perkuliahan tatap muka minggu ke-3")).toBeDefined();
    expect(screen.getByDisplayValue("https://example.com/bap.pdf")).toBeDefined();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(handleClose).toHaveBeenCalledWith(false);
  });

  it("menampilkan link_bukti dan indikator_teks serta mengirim keduanya saat simpan", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ ok: true }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const handleClose = vi.fn();
    const handleSaved = vi.fn();
    const logDenganLink: LogItem = {
      id: "log-osdm-1",
      tanggal: "2026-01-05",
      rhk_id: "rhk-1",
      indikator_teks: "Laporan Kegiatan",
      nama_aktivitas: "Penyusunan Dokumen Akreditasi",
      deskripsi: "Mengisi data LKPS program studi secara lengkap.",
      kuantitas: 1,
      satuan: "Dokumen Draf",
      dokumen_pendukung: [],
      link_bukti: "https://drive.google.com/drive/folders/1nZGCx",
      is_holiday: false,
    };

    render(
      <DialogEditLog
        open={true}
        onOpenChange={handleClose}
        onSaved={handleSaved}
        log={logDenganLink}
        rhkList={mockRhkList}
      />,
    );

    expect(screen.getByDisplayValue("Laporan Kegiatan")).toBeDefined();
    expect(screen.getByDisplayValue("https://drive.google.com/drive/folders/1nZGCx")).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Simpan Perubahan" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const payload = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(payload.indikatorTeks).toBe("Laporan Kegiatan");
    expect(payload.linkBukti).toBe("https://drive.google.com/drive/folders/1nZGCx");
    expect(payload.dokumenPendukung).toEqual([]);
    expect(handleSaved).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  it("tidak merender dialog saat open=false", () => {
    render(
      <DialogEditLog
        open={false}
        onOpenChange={vi.fn()}
        onSaved={vi.fn()}
        log={mockLog}
        rhkList={mockRhkList}
      />,
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("DialogSalinBerurutan", () => {
  beforeEach(() => {
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });
  });

  it("merender log dan memungkinkan navigasi prev/next serta salin", () => {
    const rhkMap = new Map<string, RhkOption>();
    rhkMap.set("rhk-1", mockRhkList[0]);

    const logs: LogItem[] = [
      mockLog,
      {
        id: "log-2",
        tanggal: "2026-03-16",
        rhk_id: "rhk-1",
        nama_aktivitas: "Praktikum Laboratorium",
        deskripsi: "Bimbingan praktikum sesi 1",
        kuantitas: 1,
        satuan: "Kegiatan",
        dokumen_pendukung: [],
        is_holiday: false,
      },
    ];

    const handleClose = vi.fn();

    render(
      <DialogSalinBerurutan
        open={true}
        onOpenChange={handleClose}
        logs={logs}
        rhkMap={rhkMap}
        initialIndex={0}
      />,
    );

    expect(screen.getByText("Salin Berurutan ke e-Kinerja")).toBeDefined();
    expect(screen.getByText("1 / 2")).toBeDefined();
    expect(screen.getByText("Mengajar Kelas Rekayasa")).toBeDefined();

    // Navigasi ke next
    const btnNext = screen.getByRole("button", { name: "Berikutnya" });
    fireEvent.click(btnNext);

    expect(screen.getByText("2 / 2")).toBeDefined();
    expect(screen.getByText("Praktikum Laboratorium")).toBeDefined();
  });

  it("menampilkan kotak catatan dan badge peringatan format portal bila ada field huruf kapital semua atau menunggu RHK", () => {
    const rhkMap = new Map<string, RhkOption>();
    const logBermasalah: LogItem = {
      id: "log-caps",
      tanggal: "2026-12-16",
      rhk_id: null,
      nama_aktivitas: "MENGAJAR MATA KULIAH KALKULUS LANJUT",
      deskripsi: "Pertemuan tatap muka",
      kuantitas: 2,
      satuan: "SKS",
      dokumen_pendukung: [],
      is_holiday: false,
      menunggu_rhk: true,
    };

    render(
      <DialogSalinBerurutan
        open={true}
        onOpenChange={vi.fn()}
        logs={[logBermasalah]}
        rhkMap={rhkMap}
      />,
    );

    expect(screen.getByText(/Periksa format portal sebelum salin/i)).toBeDefined();
    const btnSalinAktivitas = screen.getByTitle(/huruf kapital semua/i);
    expect(btnSalinAktivitas.querySelector("[data-peringatan-portal]")).not.toBeNull();
  });
});

describe("DialogHubungkanRhk", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("meminta usulan AI untuk log terpilih dan menyimpan hubungan ke RHK", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          usulan: {
            "log-m1": { rhkId: "rhk-1", alasan: "Sesuai pengajaran sarjana" },
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ diterapkan: 1, sisa: 0 }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const onSaved = vi.fn();
    const onOpenChange = vi.fn();
    const logMenunggu: LogItem = {
      id: "log-m1",
      tanggal: "2026-10-12",
      rhk_id: null,
      nama_aktivitas: "Rapat Prodi",
      deskripsi: "Koordinasi jadwal kuliah",
      kuantitas: 1,
      satuan: "Kegiatan",
      dokumen_pendukung: [],
      is_holiday: false,
      menunggu_rhk: true,
    };

    render(
      <DialogHubungkanRhk
        open={true}
        onOpenChange={onOpenChange}
        judul="Hubungkan dengan RHK · 2026-10-12"
        tahun={2026}
        logs={[logMenunggu]}
        rhkList={mockRhkList}
        onSaved={onSaved}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Usulkan dengan AI" }));
    expect(await screen.findByText(/Alasan AI: Sesuai pengajaran sarjana/)).toBeDefined();
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      tahun: 2026,
      logIds: ["log-m1"],
    });

    fireEvent.click(screen.getByRole("button", { name: /Simpan Hubungan RHK/i }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(fetchMock.mock.calls[1][1].method).toBe("PUT");
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe("TombolHapusLog", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    refreshMock.mockReset();
  });

  it("membuka dialog konfirmasi in-app dan menghapus log saat dikonfirmasi", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ ok: true }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<TombolHapusLog id="log-99" judul="Rapat Tim Akreditasi" />);
    fireEvent.click(screen.getByRole("button", { name: "Hapus" }));

    expect(screen.getByRole("dialog")).toBeDefined();
    expect(screen.getByText("Hapus log kegiatan?")).toBeDefined();
    expect(screen.getByText(/Rapat Tim Akreditasi/)).toBeDefined();
    expect(fetchMock).not.toHaveBeenCalled();

    const semuaHapus = screen.getAllByRole("button", { name: "Hapus" });
    fireEvent.click(semuaHapus[semuaHapus.length - 1]);

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(fetchMock.mock.calls[0][0]).toBe("/api/log/log-99");
    expect(fetchMock.mock.calls[0][1].method).toBe("DELETE");
    expect(refreshMock).toHaveBeenCalledTimes(1);
  });
});
