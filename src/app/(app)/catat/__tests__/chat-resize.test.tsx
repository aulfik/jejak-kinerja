// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import React from "react";
import { Chat } from "../chat";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

describe("Kolom input Chat Catat Kegiatan", () => {
  beforeEach(() => {
    window.localStorage.clear();
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("mengizinkan resize-y dan menyesuaikan tinggi lewat pegangan keyboard serta klik ganda", () => {
    render(
      <Chat
        awal={[]}
        rhkPerTahun={{}}
        hariIni="2026-12-10"
        waAdmin={null}
      />,
    );

    const textarea = screen.getByLabelText("Cerita kegiatan") as HTMLTextAreaElement;
    expect(textarea.className).toContain("resize-y");
    expect(textarea.className).not.toContain("resize-none");

    const pegangan = screen.getByRole("separator", { name: "Ubah tinggi kolom chat" });
    expect(pegangan.getAttribute("aria-valuemin")).toBe("48");
    expect(Number(pegangan.getAttribute("aria-valuemax"))).toBeGreaterThanOrEqual(200);
    expect(pegangan.getAttribute("aria-valuenow")).toBe("68");

    // ArrowUp menambah tinggi dari dasar 68px -> 92px dan menyimpan ke localStorage.
    fireEvent.keyDown(pegangan, { key: "ArrowUp" });
    expect(textarea.style.height).toBe("92px");
    expect(pegangan.getAttribute("aria-valuenow")).toBe("92");
    expect(window.localStorage.getItem("jk:catat:tinggi-input")).toBe("92");

    // ArrowDown mengurangi tinggi (dengan tinggi 92 dari state saat getBoundingClientRect() == 0 di jsdom) -> 68px.
    fireEvent.keyDown(pegangan, { key: "ArrowDown" });
    expect(textarea.style.height).toBe("68px");
    expect(pegangan.getAttribute("aria-valuenow")).toBe("68");
    expect(window.localStorage.getItem("jk:catat:tinggi-input")).toBe("68");

    // Klik ganda mengembalikan ke tinggi bawaan dan menghapus preferensi tersimpan.
    fireEvent.doubleClick(pegangan);
    expect(textarea.style.height).toBe("");
    expect(pegangan.getAttribute("aria-valuenow")).toBe("68");
    expect(window.localStorage.getItem("jk:catat:tinggi-input")).toBeNull();
  });
});
