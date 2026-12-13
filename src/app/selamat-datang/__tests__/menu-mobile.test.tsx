// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { MenuMobile } from "../menu-mobile";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("MenuMobile", () => {
  it("merender tombol toggle dengan aria-label dan aria-expanded=false saat tertutup", () => {
    render(<MenuMobile />);

    const tombol = screen.getByRole("button", { name: /menu navigasi/i });
    expect(tombol).toBeTruthy();
    expect(tombol.getAttribute("aria-expanded")).toBe("false");
    expect(tombol.getAttribute("aria-controls")).toBeTruthy();
  });

  it("membuka menu saat tombol toggle diklik (aria-expanded=true, link terlihat)", () => {
    render(<MenuMobile />);

    const tombol = screen.getByRole("button", { name: /menu navigasi/i });
    fireEvent.click(tombol);

    expect(tombol.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("link", { name: "Fitur" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Demo" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Bantuan" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Tentang" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Kontak" })).toBeTruthy();
  });

  it("menutup menu saat tombol toggle diklik lagi (aria-expanded=false)", () => {
    render(<MenuMobile />);

    const tombol = screen.getByRole("button", { name: /menu navigasi/i });
    fireEvent.click(tombol); // buka
    expect(tombol.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(tombol); // tutup
    expect(tombol.getAttribute("aria-expanded")).toBe("false");
  });

  it("menutup menu setelah salah satu link diklik", () => {
    render(<MenuMobile />);

    const tombol = screen.getByRole("button", { name: /menu navigasi/i });
    fireEvent.click(tombol); // buka
    expect(tombol.getAttribute("aria-expanded")).toBe("true");

    const linkFitur = screen.getByRole("link", { name: "Fitur" });
    fireEvent.click(linkFitur);

    expect(tombol.getAttribute("aria-expanded")).toBe("false");
  });

  it("semua link menuju ke rute yang benar", () => {
    render(<MenuMobile />);

    const tombol = screen.getByRole("button", { name: /menu navigasi/i });
    fireEvent.click(tombol);

    const linkDemo = screen.getByRole("link", { name: "Demo" });
    expect(linkDemo.getAttribute("href")).toBe("/demo");

    const linkKontak = screen.getByRole("link", { name: "Kontak" });
    expect(linkKontak.getAttribute("href")).toBe("/kontak");
  });

  it("memindahkan fokus ke link pertama saat menu dibuka", () => {
    render(<MenuMobile />);

    fireEvent.click(screen.getByRole("button", { name: /menu navigasi/i }));

    expect(document.activeElement).toBe(screen.getByRole("link", { name: "Fitur" }));
  });

  it("menutup menu dan mengembalikan fokus ke tombol saat Escape ditekan", () => {
    render(<MenuMobile />);

    const tombol = screen.getByRole("button", { name: /menu navigasi/i });
    fireEvent.click(tombol);
    expect(tombol.getAttribute("aria-expanded")).toBe("true");

    fireEvent.keyDown(document, { key: "Escape" });

    expect(tombol.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(tombol);
  });
});
