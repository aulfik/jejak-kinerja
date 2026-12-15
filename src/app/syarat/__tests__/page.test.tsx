// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import React from "react";
import HalamanSyarat from "../page";

vi.mock("@/components/halaman-publik", () => ({
  HalamanPublik: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

afterEach(() => {
  cleanup();
});

describe("HalamanSyarat", () => {
  it("merender seksi ketentuan khusus penggunaan ekstensi browser dengan id #ekstensi", () => {
    const { container } = render(<HalamanSyarat />);

    const seksiEkstensi = container.querySelector("#ekstensi");
    expect(seksiEkstensi).toBeTruthy();

    const heading = screen.getByRole("heading", {
      level: 2,
      name: "4. Ketentuan Khusus Penggunaan Ekstensi Browser",
    });
    expect(heading).toBeTruthy();
    expect(seksiEkstensi?.contains(heading)).toBe(true);
  });

  it("menjelaskan ketergantungan pada situs OSDM, sifat layanan yang dapat berubah, serta alternatif gratis", () => {
    const { container } = render(<HalamanSyarat />);

    const seksiEkstensi = container.querySelector("#ekstensi");
    const teks = seksiEkstensi?.textContent ?? "";

    expect(teks).toContain("osdm.kemdiktisaintek.go.id/skp");
    expect(teks).toContain("dapat berubah, terganggu sementara, atau tidak lagi bekerja");
    expect(teks).toContain("mengubah, membatasi, menangguhkan, atau menghentikan fitur tertentu");
    expect(teks).toContain("Salin Berurutan");
    expect(teks).toContain("Ekspor CSV");
  });

  it("menjaga penomoran seksi 1 sampai 7 berurutan tanpa loncatan atau duplikasi", () => {
    render(<HalamanSyarat />);

    const headings = screen.getAllByRole("heading", { level: 2 });
    const awalan = headings.map((h) => h.textContent?.match(/^(\d+)\./)?.[1]);
    expect(awalan).toEqual(["1", "2", "3", "4", "5", "6", "7"]);
  });
});
