// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

import { FormPenyediaAi } from "../form-penyedia-ai";

afterEach(() => {
  cleanup();
});

describe("FormPenyediaAi — baris tombol aksi responsif (UI-05)", () => {
  it("menata tombol Simpan Penyedia, Uji Koneksi, dan Batal dengan grid 2 kolom di layar sempit", () => {
    render(
      <FormPenyediaAi
        daftarAwal={[]}
        konfigAwal={{ penyediaAktif: null, failoverAktif: true }}
        envProvider="anthropic"
        modeProduksi={false}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Tambah Penyedia/i }));

    const simpan = screen.getByRole("button", { name: "Simpan Penyedia" });
    const uji = screen.getByRole("button", { name: "Uji Koneksi" });
    const batal = screen.getByRole("button", { name: "Batal" });

    const wadah = simpan.parentElement!;
    expect(wadah.className).toContain("grid-cols-2");
    expect(wadah.className).toContain("sm:flex");
    expect(simpan.className).toContain("col-span-2");
    expect(simpan.className).toContain("sm:col-span-1");
    expect(uji.className).toContain("justify-center");
    expect(batal.className).toContain("justify-center");
  });
});
