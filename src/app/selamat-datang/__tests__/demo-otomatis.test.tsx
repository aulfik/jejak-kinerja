// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { DemoOtomatisBeranda } from "../demo-otomatis";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("DemoOtomatisBeranda", () => {
  it("merender lima tombol bab, tombol jeda, dan tautan ke demo interaktif", () => {
    render(<DemoOtomatisBeranda />);

    const labelBab = ["Impor SKP", "Catat", "Draf Log", "Realisasi", "Salin e-SKP"];
    for (const label of labelBab) {
      expect(screen.getByRole("button", { name: label })).toBeTruthy();
    }

    expect(screen.getByRole("button", { name: "Jeda demo" })).toBeTruthy();

    const tautanDemo = screen.getByRole("link", { name: "Buka demo interaktif" });
    expect(tautanDemo.getAttribute("href")).toBe("/demo");
  });

  it("menandai bab pertama aktif saat awal dan berpindah saat bab lain diklik", () => {
    render(<DemoOtomatisBeranda />);

    const tombolImpor = screen.getByRole("button", { name: "Impor SKP" });
    const tombolRealisasi = screen.getByRole("button", { name: "Realisasi" });

    expect(tombolImpor.getAttribute("aria-current")).toBe("step");
    expect(tombolRealisasi.getAttribute("aria-current")).toBeNull();

    fireEvent.click(tombolRealisasi);

    expect(tombolRealisasi.getAttribute("aria-current")).toBe("step");
    expect(tombolImpor.getAttribute("aria-current")).toBeNull();
  });

  it("mengubah status jeda dan putar saat tombol diklik", () => {
    render(<DemoOtomatisBeranda />);

    const tombolJeda = screen.getByRole("button", { name: "Jeda demo" });
    fireEvent.click(tombolJeda);

    const tombolPutar = screen.getByRole("button", { name: "Putar demo" });
    expect(tombolPutar).toBeTruthy();

    fireEvent.click(tombolPutar);
    expect(screen.getByRole("button", { name: "Jeda demo" })).toBeTruthy();
  });

  it("memulai dalam kondisi dijeda ketika prefers-reduced-motion aktif", () => {
    const matchMediaMock = vi.fn().mockImplementation((query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)",
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: matchMediaMock,
    });

    render(<DemoOtomatisBeranda />);

    expect(screen.getByRole("button", { name: "Putar demo" })).toBeTruthy();
  });
});
