// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

import { LANGKAH_TAMPIL_LOG, TabelLog } from "../tabel-log";
import type { LogItem, RhkOption } from "../dialog-edit-log";

const RHK_CONTOH: RhkOption[] = [
  {
    id: "rhk-1",
    code: "U-1",
    short_title: "Pembelajaran RPS",
    title: "Terlaksananya pembelajaran sesuai RPS",
    link_bukti: null,
  },
];

function buatLogBanyak(jumlah: number): LogItem[] {
  return Array.from({ length: jumlah }, (_, i) => ({
    id: `log-${i + 1}`,
    tanggal: `2026-10-${String((i % 28) + 1).padStart(2, "0")}`,
    rhk_id: "rhk-1",
    indikator_teks: null,
    nama_aktivitas: `Kegiatan harian nomor ${i + 1}`,
    deskripsi: `Deskripsi kegiatan ke-${i + 1}`,
    kuantitas: 1,
    satuan: "Dokumen",
    dokumen_pendukung: null,
    link_bukti: null,
    is_holiday: false,
    menunggu_rhk: false,
    diinput_portal_at: null,
  }));
}

describe("TabelLog progressive rendering", () => {
  afterEach(cleanup);

  it("merender 30 kartu awal dan memuat sisanya saat tombol Tampilkan lebih banyak diklik", () => {
    const logs = buatLogBanyak(45);
    render(
      <TabelLog
        logs={logs}
        rhkList={RHK_CONTOH}
        currentTw="TW4"
        tahun={2026}
        hariIni="2026-12-13"
      />,
    );

    expect(LANGKAH_TAMPIL_LOG).toBe(30);
    expect(screen.getByRole("button", { name: "Salin Berurutan (45)" })).toBeTruthy();
    expect(screen.getByText("Kegiatan harian nomor 1")).toBeTruthy();
    expect(screen.getByText("Kegiatan harian nomor 30")).toBeTruthy();
    expect(screen.queryByText("Kegiatan harian nomor 31")).toBeNull();

    const tombolMuat = screen.getByRole("button", { name: /Tampilkan lebih banyak \(15 tersisa\)/ });
    fireEvent.click(tombolMuat);

    expect(screen.getByText("Kegiatan harian nomor 31")).toBeTruthy();
    expect(screen.getByText("Kegiatan harian nomor 45")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Tampilkan lebih banyak/ })).toBeNull();
  });

  it("menampilkan badge peringatan format portal pada tombol Salin dan Salin Berurutan bila aktivitas huruf besar semua", () => {
    const logCaps: LogItem = {
      id: "log-caps-1",
      tanggal: "2026-12-16",
      rhk_id: "rhk-1",
      indikator_teks: null,
      nama_aktivitas: "RAPAT KOORDINASI KURIKULUM PRODI",
      deskripsi: "Membahas pemutakhiran silabus semester genap.",
      kuantitas: 1,
      satuan: "Kegiatan",
      dokumen_pendukung: ["Notula.pdf"],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: false,
      diinput_portal_at: null,
    };

    render(
      <TabelLog
        logs={[logCaps]}
        rhkList={RHK_CONTOH}
        currentTw="TW4"
        tahun={2026}
        hariIni="2026-12-16"
      />,
    );

    const btnSalinAktivitas = screen.getByRole("button", { name: "Salin aktivitas" });
    expect(btnSalinAktivitas.querySelector("[data-peringatan-portal]")).not.toBeNull();
    const btnSalinBerurutan = screen.getByTitle(/catatan format portal/i);
    expect(btnSalinBerurutan.querySelector("[data-peringatan-portal]")).not.toBeNull();
  });
});
