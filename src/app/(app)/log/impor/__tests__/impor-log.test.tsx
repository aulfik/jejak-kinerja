// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock("@/components/penjaga-perubahan", () => ({
  usePenjagaPerubahan: () => {},
}));

import { ImporLog } from "../impor-log";
import type { RhkPilihan } from "@/lib/petakan-log";

const RHK_2026: RhkPilihan[] = [
  {
    id: "rhk-1",
    code: "U-1",
    title: "Terlaksananya perkuliahan sesuai RPS",
    short_title: "Perkuliahan RPS",
    default_satuan: "Pertemuan",
  },
];

describe("ImporLog tombol unduh template CSV", () => {
  let asliCreateObjectURL: typeof URL.createObjectURL;
  let asliRevokeObjectURL: typeof URL.revokeObjectURL;
  let clickSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    asliCreateObjectURL = URL.createObjectURL;
    asliRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => "blob:mock-template");
    URL.revokeObjectURL = vi.fn();
    clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  });

  afterEach(() => {
    URL.createObjectURL = asliCreateObjectURL;
    URL.revokeObjectURL = asliRevokeObjectURL;
    clickSpy.mockRestore();
    cleanup();
  });

  it("menampilkan tombol Unduh template CSV di mode CSV, mengunduh template standar, dan menyembunyikannya di tab PDF", async () => {
    render(<ImporLog rhkPerTahun={{ 2026: RHK_2026 }} waAdmin={null} />);

    const tombolUnduh = screen.getByRole("button", { name: "Unduh template CSV" });
    expect(tombolUnduh).toBeTruthy();

    fireEvent.click(tombolUnduh);

    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    const blobArg = (URL.createObjectURL as ReturnType<typeof vi.fn>).mock.calls[0]?.[0] as Blob;
    expect(blobArg).toBeInstanceOf(Blob);
    expect(blobArg.type).toContain("text/csv");

    const teksCsv = await blobArg.text();
    expect(teksCsv).toContain("Tanggal,RHK,Aktivitas,Deskripsi,Kuantitas,Satuan,Bukti");
    expect(teksCsv).toContain("2026-01-05");
    expect(teksCsv).toContain("U-1 - Perkuliahan RPS");
    expect(clickSpy).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("tab", { name: /PDF e-Kinerja/i }));
    expect(screen.queryByRole("button", { name: "Unduh template CSV" })).toBeNull();
  });

  it("menolak berkas PDF di atas 4 MB di sisi klien tanpa memanggil fetch (REAUDIT-29)", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const { container } = render(<ImporLog rhkPerTahun={{ 2026: RHK_2026 }} waAdmin={null} />);
    fireEvent.click(screen.getByRole("tab", { name: /PDF e-Kinerja/i }));
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    expect(input).toBeTruthy();

    const besar = new File([new Uint8Array(4 * 1024 * 1024 + 1)], "besar.pdf", {
      type: "application/pdf",
    });
    fireEvent.change(input, { target: { files: [besar] } });

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toMatch(/4 MB/i);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
