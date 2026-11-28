// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { DaftarIstilah } from "../daftar-istilah";
import { DAFTAR_ISTILAH } from "@/lib/istilah";

afterEach(cleanup);

describe("DaftarIstilah", () => {
  it("menampilkan seluruh istilah dan dapat disaring dengan pencarian serta kategori", () => {
    render(<DaftarIstilah daftar={DAFTAR_ISTILAH} />);

    expect(screen.getByText(/RHK \(Rencana Hasil Kerja\)/)).toBeTruthy();
    expect(screen.getByText(/Kredit AI/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Log & Bukti" }));
    expect(screen.queryByText(/Kredit AI/)).toBeNull();
    expect(screen.getByText(/Bukti Dukung/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Semua" }));
    const input = screen.getByLabelText("Cari istilah kinerja");
    fireEvent.change(input, { target: { value: "Bahasa Hasil" } });
    expect(screen.getByText(/Bahasa Hasil/)).toBeTruthy();
    expect(screen.queryByText(/Pejabat Penilai Kinerja/)).toBeNull();

    fireEvent.change(input, { target: { value: "zzzzzz" } });
    expect(screen.getByText(/Tidak ada istilah yang cocok/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tampilkan semua istilah" }));
    expect(screen.getByText(/Kredit AI/)).toBeTruthy();
  });
});
