// @vitest-environment jsdom
import { describe, expect, it, afterEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import React from "react";
import { Progres } from "../progres";

afterEach(cleanup);

describe("Progres", () => {
  it("menandai tahap lewat, tahap berjalan, dan persen", () => {
    render(<Progres judul="Membaca" tahap={["Unggah", "Baca", "Susun"]} aktif={1} />);
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("50");
    expect(screen.getByText("Baca").closest("li")?.getAttribute("aria-current")).toBe("step");
  });
  it("selesai = 100% dan galat diumumkan", () => {
    const { rerender } = render(<Progres judul="Selesai" tahap={["A", "B"]} aktif={0} status="selesai" />);
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("100");
    rerender(<Progres judul="Gagal" tahap={["A", "B"]} aktif={1} status="galat" persen={40} keterangan="Koneksi terputus" />);
    expect(screen.getByRole("status").textContent).toContain("Koneksi terputus");
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("40");
  });
});
