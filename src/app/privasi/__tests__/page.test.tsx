// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

vi.mock("server-only", () => ({}));
import HalamanPrivasi from "../page";

afterEach(() => {
  cleanup();
});

describe("HalamanPrivasi (REAUDIT-26)", () => {
  it("mencantumkan subprosesor Sentry, PostHog, Mayar, dan kebijakan retensi", () => {
    render(<HalamanPrivasi />);
    expect(screen.getByText(/Sentry/i)).toBeTruthy();
    expect(screen.getByText(/PostHog/i)).toBeTruthy();
    expect(screen.getByText(/Mayar/i)).toBeTruthy();
    expect(screen.getByText(/selama akun aktif/i)).toBeTruthy();
  });

  it("membungkus setiap elemen code dengan kelas break-all agar URL panjang tidak meluap di 320px (UI-A01)", () => {
    const { container } = render(<HalamanPrivasi />);
    const daftarKode = container.querySelectorAll("code");
    expect(daftarKode.length).toBeGreaterThan(0);
    for (const elemen of daftarKode) {
      expect(elemen.className.split(/\s+/)).toContain("break-all");
    }
  });
});
