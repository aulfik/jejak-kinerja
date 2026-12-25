// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import React from "react";

const usePathnameMock = vi.fn<() => string>();

vi.mock("next/navigation", () => ({
  usePathname: () => usePathnameMock(),
}));

import { NavAdmin } from "../nav-admin";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const TAB = ["Ikhtisar", "Token & Biaya", "Pengguna", "Pembayaran", "Pengaturan Global"];

describe("NavAdmin", () => {
  it("merender 5 tab dengan title tooltip dan menandai rute aktif", () => {
    usePathnameMock.mockReturnValue("/admin/pengguna");
    render(<NavAdmin />);

    for (const label of TAB) {
      const link = screen.getByRole("link", { name: label });
      expect(link.getAttribute("title")).toBe(label);
      expect(link.getAttribute("aria-label")).toBe(label);
    }

    const aktif = screen.getByRole("link", { name: "Pengguna" });
    expect(aktif.getAttribute("aria-current")).toBe("page");
    expect(aktif.className).toContain("border-b-2");

    const lain = screen.getByRole("link", { name: "Pembayaran" });
    expect(lain.getAttribute("aria-current")).toBeNull();
    expect(lain.className).not.toContain("border-b-2");
  });

  it("menyembunyikan label di mobile dan menampilkannya di sm+", () => {
    usePathnameMock.mockReturnValue("/admin");
    render(<NavAdmin />);

    for (const label of TAB) {
      const span = screen.getByText(label);
      expect(span.className).toContain("hidden");
      expect(span.className).toContain("sm:inline");
    }
  });

  it("memberi target hit area minimal 44px di mobile (icon-only)", () => {
    usePathnameMock.mockReturnValue("/admin");
    render(<NavAdmin />);

    for (const label of TAB) {
      const link = screen.getByRole("link", { name: label });
      // 44px di mobile, kembali ke tinggi compact di sm+
      expect(link.className).toContain("h-11");
      expect(link.className).toContain("min-w-11");
      expect(link.className).toContain("sm:h-9");
      expect(link.className).toContain("sm:min-w-0");
    }
  });
});
