// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import React from "react";
import { PanelAuditKonsistensi, TombolSalinDenganAudit } from "../panel-audit-konsistensi";
import { auditKonsistensiRhk } from "@/lib/audit-konsistensi";

const auditSiap = auditKonsistensiRhk({
  rhk: {
    id: "rhk-1",
    code: "U-1",
    shortTitle: "Pengajaran Sarjana",
    indikator: ["Jumlah SKS pengajaran"],
    targetDeskripsi: "12 SKS per semester",
  },
  logs: [
    {
      id: "log-1",
      tanggal: "2026-03-10",
      nama_aktivitas: "Mengajar Kalkulus",
      dokumen_pendukung: ["BAP-Kalkulus.pdf"],
    },
  ],
  narasi: "Terlaksana pengajaran 12 SKS perkuliahan; Sumber data: BAP-Kalkulus.pdf;",
  periode: "TW1",
});

const auditAdaGap = auditKonsistensiRhk({
  rhk: {
    id: "rhk-2",
    code: "U-2",
    shortTitle: "Penelitian Dosen",
    indikator: ["Jumlah naskah artikel terbit"],
    targetDeskripsi: "2 naskah artikel per tahun",
  },
  logs: [],
  narasi: "Kegiatan penelitian berjalan lancar; Sumber data: Surat Tugas Riset;",
  periode: "TW1",
  umpanBalik: { teks: "Cantumkan judul artikel yang diajukan.", ditindaklanjuti: false },
});

describe("PanelAuditKonsistensi", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("menampilkan skor, 4 indikator status, rincian kesenjangan, dan form umpan balik atasan", async () => {
    const onSimpanUmpan = vi.fn().mockResolvedValue(undefined);

    render(
      <PanelAuditKonsistensi
        audit={auditAdaGap}
        periode="TW1"
        umpanBalik={{ teks: "Cantumkan judul artikel yang diajukan.", ditindaklanjuti: false }}
        onSimpanUmpanBalik={onSimpanUmpan}
      />,
    );

    expect(screen.getByText(/Skor \d+\/100/)).toBeDefined();
    expect(screen.getByText(/kesenjangan/)).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: /Rincian audit/i }));
    expect(screen.getByText(/Daftar kesenjangan/i)).toBeDefined();
    expect(screen.getByText(/Bukti yang disebut di narasi belum tercatat/)).toBeDefined();

    const checkbox = screen.getByRole("checkbox", { name: /Sudah ditindaklanjuti/i });
    fireEvent.click(checkbox);
    fireEvent.click(screen.getByRole("button", { name: "Simpan catatan atasan" }));

    await waitFor(() => expect(onSimpanUmpan).toHaveBeenCalledTimes(1));
    expect(onSimpanUmpan).toHaveBeenCalledWith("Cantumkan judul artikel yang diajukan.", true);
  });
});

describe("TombolSalinDenganAudit", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("langsung menyalin ke clipboard tanpa dialog saat tidak ada kesenjangan", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });

    render(
      <TombolSalinDenganAudit
        nilai="Narasi lengkap siap salin"
        label="realisasi U-1"
        audit={auditSiap}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Salin realisasi U-1" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("Narasi lengkap siap salin"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("membuka dialog skor dan daftar kesenjangan sebelum salin saat masih ada gap", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });

    render(
      <TombolSalinDenganAudit
        nilai="Narasi belum lengkap"
        label="realisasi U-2"
        audit={auditAdaGap}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Salin realisasi U-2" }));
    expect(screen.getByRole("dialog")).toBeDefined();
    expect(screen.getByText("Periksa konsistensi sebelum salin ke portal")).toBeDefined();
    expect(screen.getByText(/Skor konsistensi U-2/i)).toBeDefined();
    expect(writeText).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Tetap salin" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("Narasi belum lengkap"));
  });
});
