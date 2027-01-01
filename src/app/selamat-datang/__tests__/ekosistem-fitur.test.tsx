// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { EkosistemFiturBeranda } from "../ekosistem-fitur";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("EkosistemFiturBeranda", () => {
  it("menampilkan keempat kartu kanal dan tautan fitur yang sesuai", () => {
    const { container } = render(<EkosistemFiturBeranda />);

    expect(container.querySelector("#ekosistem-ai")).toBeTruthy();
    expect(container.querySelector("#ekosistem-telegram")).toBeTruthy();
    const kartuEkstensi = container.querySelector("#ekosistem-ekstensi");
    expect(kartuEkstensi).toBeTruthy();
    expect(kartuEkstensi?.textContent).toContain("OSDM");
    expect(kartuEkstensi?.textContent).toContain("e-Kinerja BKN");
    expect(container.querySelector("#ekosistem-mcp")).toBeTruthy();

    expect(screen.getByRole("link", { name: "Lihat detail Catat" }).getAttribute("href")).toBe(
      "/fitur/catat",
    );
    expect(screen.getByRole("link", { name: "Lihat detail Telegram" }).getAttribute("href")).toBe(
      "/fitur/telegram",
    );
    expect(screen.getByRole("link", { name: "Lihat detail Ekstensi" }).getAttribute("href")).toBe(
      "/fitur/ekstensi",
    );
    expect(screen.getByRole("link", { name: "Lihat detail MCP" }).getAttribute("href")).toBe(
      "/fitur/mcp",
    );
    expect(screen.getByRole("link", { name: "Spesifikasi /llms.txt" }).getAttribute("href")).toBe(
      "/llms.txt",
    );
  });

  it("berpindah dari tab Cara kerja ke tab Konfigurasi Server MCP", () => {
    render(<EkosistemFiturBeranda />);

    const tabUmum = screen.getByRole("tab", { name: "Cara kerja" });
    const tabKonfigurasi = screen.getByRole("tab", { name: "Konfigurasi" });

    expect(tabUmum.getAttribute("aria-selected")).toBe("true");
    expect(tabKonfigurasi.getAttribute("aria-selected")).toBe("false");

    fireEvent.click(tabKonfigurasi);

    expect(tabUmum.getAttribute("aria-selected")).toBe("false");
    expect(tabKonfigurasi.getAttribute("aria-selected")).toBe("true");
    expect(screen.getByText("https://jejakkinerja.id/api/mcp")).toBeTruthy();
  });

  it("menyalin URL endpoint MCP ke clipboard saat tombol Salin URL diklik", async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      writable: true,
      configurable: true,
      value: { writeText: writeTextMock },
    });

    render(<EkosistemFiturBeranda />);

    fireEvent.click(screen.getByRole("tab", { name: "Konfigurasi" }));
    const tombolSalin = screen.getByRole("button", { name: "Salin URL" });
    fireEvent.click(tombolSalin);

    expect(writeTextMock).toHaveBeenCalledWith("https://jejakkinerja.id/api/mcp");
    expect(await screen.findByText("Tersalin")).toBeTruthy();
  });
});
