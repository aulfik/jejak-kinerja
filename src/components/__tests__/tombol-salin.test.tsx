// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import React from "react";
import { TombolSalin } from "../tombol-salin";
import { ToastProvider } from "../toast";

describe("TombolSalin", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("merender tombol salin bersih tanpa badge peringatan saat format portal sesuai", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });

    render(
      <ToastProvider>
        <TombolSalin
          nilai="Mengajar mata kuliah Kalkulus pertemuan 1"
          label="aktivitas"
          jenisPortal="aktivitas"
          wajibPortal
        />
      </ToastProvider>,
    );

    const btn = screen.getByRole("button", { name: "Salin aktivitas" });
    expect(btn.querySelector("[data-peringatan-portal]")).toBeNull();

    fireEvent.click(btn);
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith("Mengajar mata kuliah Kalkulus pertemuan 1"),
    );
    expect(screen.getByText("Teks aktivitas disalin ke papan klip.")).toBeDefined();
  });

  it("menampilkan badge peringatan format portal untuk huruf kapital semua dan tetap dapat disalin", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });

    render(
      <ToastProvider>
        <TombolSalin
          nilai="RAPAT EVALUASI KURIKULUM PRODI S1"
          label="aktivitas"
          jenisPortal="aktivitas"
          wajibPortal
        />
      </ToastProvider>,
    );

    const btn = screen.getByRole("button", { name: "Salin aktivitas" });
    const badge = btn.querySelector("[data-peringatan-portal]");
    expect(badge).not.toBeNull();
    expect(badge?.getAttribute("data-peringatan-portal")).toBe("1");
    expect(btn.getAttribute("title")).toContain("huruf kapital semua");

    fireEvent.click(btn);
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith("RAPAT EVALUASI KURIKULUM PRODI S1"),
    );
    expect(screen.getByText(/disalin \(periksa format portal:/i)).toBeDefined();
  });
});
