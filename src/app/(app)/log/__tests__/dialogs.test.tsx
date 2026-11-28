// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import React from "react";
import { DialogEditLog, type LogItem, type RhkOption } from "../dialog-edit-log";
import { DialogSalinBerurutan } from "../dialog-salin-berurutan";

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
});
