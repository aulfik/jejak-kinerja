// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";

vi.mock("server-only", () => ({}));
import HalamanFitur from "../page";

afterEach(() => {
  cleanup();
});

describe("HalamanFitur", () => {
  it("memakai text-white solid pada balon pesan Telegram agar rasio kontras memenuhi 4.5:1 (UI-K04)", async () => {
    const ui = await HalamanFitur({ params: Promise.resolve({ slug: "telegram" }) });
    render(ui);

    const pratinjau = screen.getByRole("region", { name: "Pratinjau antarmuka" });
    const paragraf = within(pratinjau).getByText(/Baru selesai rapat koordinasi revisi SOP layanan/);
    const daftarKelas = paragraf.className.split(/\s+/);
    expect(daftarKelas).toContain("text-white");
    expect(daftarKelas).not.toContain("text-white/95");
  });
});
