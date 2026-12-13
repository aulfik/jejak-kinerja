// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, within } from "@testing-library/react";
import React from "react";
import type { DataTokenAdmin } from "@/lib/token-admin";
import type { SnapshotRiverConsole } from "@/lib/token-admin-server";
import type { HargaLayananKredit } from "@/lib/kredit";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

import { DashboardToken } from "../dashboard-token";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function dataUji(): DataTokenAdmin {
  return {
    saldoRiver: {
      totalTopupUsd: 100,
      totalPenyesuaianUsd: -1,
      totalLedgerUsd: 99,
      totalBiayaRiverUsd: 20,
      sisaSaldoUsd: 79,
      rataHarian7Usd: 1.5,
      rataHarian30Usd: 1.2,
      runwayHari: 52,
      kursIdr: 16500,
    },
    ringkasan: {
      hari: 30,
      totalPanggilan: 120,
      panggilanSukses: 118,
      panggilanOverhead: 2,
      inputBaru: 12_000,
      cacheRead: 80_000,
      outputTokens: 9_000,
      cacheHitPersen: 86.9,
      biayaSuksesUsd: 3.2,
      biayaTerbuangUsd: 0.1,
      totalBiayaUsd: 3.3,
      kreditTerpakai: 400,
      hargaRataPerKreditIdr: 25,
    },
    trenHarian: [
      {
        tanggal: "2026-12-12",
        panggilan: 20,
        sukses: 19,
        overhead: 1,
        inputBaru: 2_000,
        cacheRead: 15_000,
        outputTokens: 1_500,
        biayaUsd: 0.55,
        biayaTerbuangUsd: 0.02,
      },
    ],
    perFitur: [
      {
        fitur: "realisasi",
        model: "deepseek-ai/DeepSeek-V4.1-Flash",
        penyedia: "river",
        panggilan: 60,
        sukses: 59,
        overhead: 1,
        inputBaru: 6_000,
        cacheRead: 40_000,
        outputTokens: 4_500,
        biayaUsd: 1.65,
        kreditTertagih: 200,
      },
    ],
    perKonfig: [
      {
        label: "RIVER_PRIMARY_KEY_PANJANG",
        peran: "utama",
        penyedia: "river",
        panggilan: 100,
        sukses: 98,
        gagal: 2,
        rataDurasiMs: 2345,
        biayaUsd: 3.1,
      },
    ],
    perSaluran: [
      {
        saluran: "web",
        panggilan: 120,
        sukses: 118,
        gagal: 2,
        inputBaru: 12_000,
        cacheRead: 80_000,
        outputTokens: 9_000,
        biayaUsd: 3.3,
      },
    ],
    logTerbaru: [
      {
        id: "log-1",
        createdAt: "2026-12-13T01:12:00.000Z",
        fitur: "realisasi",
        saluran: "web",
        model: "deepseek-ai/DeepSeek-V4.1-Flash",
        penyedia: "river",
        konfigLabel: "RIVER_PRIMARY_KEY_PANJANG",
        providerRequestId: "req_01HZXABCDEFGHIJKLMNOPQRSTUVWXYZ",
        inputTokens: 1234,
        cacheReadTokens: 56_789,
        outputTokens: 678,
        biayaUsd: 0.0123,
        kreditTertagih: 12,
        durasiMs: 1234,
        statusPanggilan: "sukses",
        tagih: true,
      },
      {
        id: "log-2",
        createdAt: "2026-12-13T02:12:00.000Z",
        fitur: "catat-log-harian",
        saluran: "telegram",
        model: "deepseek-ai/DeepSeek-V4.1-Flash",
        penyedia: "river",
        konfigLabel: null,
        providerRequestId: null,
        inputTokens: 900,
        cacheReadTokens: 12_000,
        outputTokens: 300,
        biayaUsd: 0.004,
        kreditTertagih: 0,
        durasiMs: null,
        statusPanggilan: "gagal_api",
        tagih: false,
      },
    ],
    tarif: [
      {
        id: "tarif-1",
        penyedia: "river",
        model: "deepseek-ai/DeepSeek-V4.1-Flash",
        hargaInput1m: 0.12,
        hargaCache1m: 0.0024,
        hargaOutput1m: 0.48,
        catatan: "Sinkron API River",
        updatedBy: "admin",
        updatedAt: "2026-12-10T00:00:00Z",
      },
    ],
    ledger: [
      {
        id: "ledger-1",
        penyedia: "river",
        jenis: "topup",
        jumlahUsd: 25,
        kursIdr: 16500,
        nominalIdr: 412_500,
        referensi: "INV-RIVER-2026-001",
        catatan: "Top-up saldo via kartu",
        tanggal: "2026-12-01",
        createdBy: "admin",
        createdAt: "2026-12-01T00:00:00Z",
      },
    ],
  };
}

function riverUji(): SnapshotRiverConsole {
  return {
    saldo: {
      ok: true,
      balanceUsd: 79,
      availableUsd: 79,
      creditLimitUsd: 0,
      heldUsd: 0,
      status: "active",
      teamId: "team-1",
      balanceUpdatedAt: "2026-12-13T00:00:00Z",
    },
    live: {
      ok: true,
      totalInputTokens: 1200,
      totalCachedTokens: 900,
      totalOutputTokens: 300,
      errors: { success: 10, rateLimited: 0, clientError: 0, serverError: 0, timeout: 0 },
      perModel: [],
    },
    exports: [],
    exportsGalat: null,
  };
}

const hargaUji = (): HargaLayananKredit => ({
  mode: "tarif_plus_layanan",
  kursIdr: 16500,
  nilaiPerKreditIdr: 20,
  markupPersen: 100,
  biayaTetapIdr: 0,
  minimalKredit: 1,
});

function renderDashboard() {
  render(<DashboardToken awal={dataUji()} riverAwal={riverUji()} hargaLayananAwal={hargaUji()} />);
}

function seksi(id: string) {
  const el = document.querySelector(`section[aria-labelledby="${id}"]`);
  if (!el) throw new Error(`Seksi ${id} tidak ditemukan`);
  return within(el as HTMLElement);
}

function kolom(id: string, teks: string) {
  return seksi(id).getByRole("columnheader", { name: teks });
}

function tersembunyiDiMobile(el: HTMLElement) {
  return el.className.includes("hidden") && el.className.includes("sm:table-cell");
}

describe("DashboardToken · responsif mobile", () => {
  it("log audit hanya menampilkan kolom esensial di mobile", () => {
    renderDashboard();

    for (const teks of ["Waktu", "Fitur & Model", "Saluran", "Biaya USD", "Status"]) {
      expect(tersembunyiDiMobile(kolom("judul-log-audit", teks) as HTMLElement), teks).toBe(false);
    }
    for (const teks of ["Penyedia", "Request ID", "Token (In / Cache / Out)", "Kredit"]) {
      expect(tersembunyiDiMobile(kolom("judul-log-audit", teks) as HTMLElement), teks).toBe(true);
    }
  });

  it("durasi panggilan di sel Waktu disembunyikan di mobile", () => {
    renderDashboard();
    const durasi = seksi("judul-log-audit").getByText("1234 ms");
    expect(durasi.className).toContain("hidden");
    expect(durasi.className).toContain("sm:block");
  });

  it("tabel margin per fitur menyembunyikan kolom sekunder di mobile dan mempertahankan margin", () => {
    renderDashboard();

    expect(tersembunyiDiMobile(kolom("judul-per-fitur", "Panggilan") as HTMLElement)).toBe(true);
    expect(tersembunyiDiMobile(kolom("judul-per-fitur", "Kredit") as HTMLElement)).toBe(true);
    expect(tersembunyiDiMobile(kolom("judul-per-fitur", "Margin") as HTMLElement)).toBe(false);
    expect(tersembunyiDiMobile(kolom("judul-per-fitur", "Biaya") as HTMLElement)).toBe(false);
  });

  it("tabel per konfig menyembunyikan rata durasi di mobile", () => {
    renderDashboard();

    expect(tersembunyiDiMobile(kolom("judul-per-konfig", "Rata Durasi") as HTMLElement)).toBe(true);
    expect(tersembunyiDiMobile(kolom("judul-per-konfig", "Sukses / Gagal") as HTMLElement)).toBe(false);
    expect(tersembunyiDiMobile(kolom("judul-per-konfig", "Biaya USD") as HTMLElement)).toBe(false);
  });

  it("tabel tren harian menyembunyikan kolom token di mobile", () => {
    renderDashboard();

    for (const teks of ["Input Baru", "Cache Hit", "Output"]) {
      expect(tersembunyiDiMobile(kolom("judul-tren", teks) as HTMLElement), teks).toBe(true);
    }
    for (const teks of ["Tanggal", "Panggilan", "Biaya USD"]) {
      expect(tersembunyiDiMobile(kolom("judul-tren", teks) as HTMLElement), teks).toBe(false);
    }
  });

  it("setiap baris tabel punya jumlah sel sama dengan header", () => {
    renderDashboard();

    const tabel = document.querySelectorAll("table");
    expect(tabel.length).toBeGreaterThan(0);
    tabel.forEach((t) => {
      const kolom = t.querySelectorAll("thead tr th").length;
      expect(kolom).toBeGreaterThan(0);
      t.querySelectorAll("tbody tr").forEach((tr) => {
        expect(tr.querySelectorAll("td").length).toBe(kolom);
      });
    });
  });
});
