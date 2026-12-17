// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import React from "react";
import { KartuSkorKelengkapan } from "../kartu-skor-kelengkapan";
import type { SkorKelengkapanData } from "@/lib/kesiapan";

const contohBelumLengkap: SkorKelengkapanData = {
  skor: 72,
  tingkat: "cukup",
  labelTingkat: "Cukup baik",
  periode: "TW4",
  tahun: 2026,
  labelPeriode: "Triwulan IV (Okt–Des)",
  butir: [
    {
      kode: "profil",
      label: "Profil pegawai",
      skor: 10,
      skorMaks: 10,
      persen: 100,
      lengkap: true,
      ringkasan: "Semua 5 data profil lengkap.",
      tautan: "/pengaturan/akun",
      labelAksi: "Lengkapi profil",
    },
    {
      kode: "bukti_dukung",
      label: "Bukti dukung kegiatan",
      skor: 15,
      skorMaks: 25,
      persen: 60,
      lengkap: false,
      ringkasan: "2 dari 5 log belum memiliki bukti dukung.",
      tautan: "/log?tw=TW4&jenis=TanpaBukti",
      labelAksi: "Lengkapi bukti",
    },
  ],
  belumLengkap: [
    {
      kode: "bukti_dukung",
      label: "Bukti dukung kegiatan",
      skor: 15,
      skorMaks: 25,
      persen: 60,
      lengkap: false,
      ringkasan: "2 dari 5 log belum memiliki bukti dukung.",
      tautan: "/log?tw=TW4&jenis=TanpaBukti",
      labelAksi: "Lengkapi bukti",
    },
  ],
};

describe("KartuSkorKelengkapan", () => {
  afterEach(cleanup);

  it("menampilkan skor kelengkapan dan rincian item yang belum lengkap", () => {
    render(<KartuSkorKelengkapan data={contohBelumLengkap} />);

    expect(screen.getByText("Skor Kelengkapan Data Kinerja")).toBeDefined();
    expect(screen.getByText("72")).toBeDefined();
    expect(screen.getByText("Cukup baik")).toBeDefined();
    expect(screen.getByText("Item yang belum lengkap (1)")).toBeDefined();
    expect(screen.getByText("2 dari 5 log belum memiliki bukti dukung.")).toBeDefined();
    expect(screen.getByRole("link", { name: "Lengkapi bukti" })).toBeDefined();
  });

  it("menampilkan status tuntas saat semua aspek lengkap", () => {
    render(
      <KartuSkorKelengkapan
        data={{
          ...contohBelumLengkap,
          skor: 100,
          tingkat: "sangat_lengkap",
          labelTingkat: "Lengkap",
          belumLengkap: [],
        }}
      />,
    );

    expect(screen.getByText(/Seluruh data dan bukti kinerja pada periode ini sudah terbaca lengkap/i)).toBeDefined();
  });
});
