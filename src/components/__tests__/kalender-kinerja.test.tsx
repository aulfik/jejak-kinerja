// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import React from "react";
import { BannerHariKosong } from "../banner-hari-kosong";
import { KalenderKinerjaRingkas } from "../kalender-kinerja-ringkas";
import { ringkasHariKerjaMingguIni } from "@/lib/kalender";

afterEach(() => {
  cleanup();
});

describe("BannerHariKosong", () => {
  it("tidak merender apa pun saat semua hari kerja minggu ini sudah terisi", () => {
    const ringkasan = ringkasHariKerjaMingguIni({
      hariIni: "2026-12-16",
      mulaiPeriode: "2026-01-01",
      logs: [
        { tanggal: "2026-12-14", is_holiday: false },
        { tanggal: "2026-12-15", is_holiday: false },
        { tanggal: "2026-12-16", is_holiday: false },
      ],
      libur: [],
    });

    const { container } = render(<BannerHariKosong ringkasan={ringkasan} />);
    expect(container.firstChild).toBeNull();
  });

  it("menampilkan jumlah hari kerja kosong, chip tanggal ke /catat, dan tautan ke Kalender", () => {
    const ringkasan = ringkasHariKerjaMingguIni({
      hariIni: "2026-12-16",
      mulaiPeriode: "2026-01-01",
      logs: [],
      libur: [],
    });

    render(
      <BannerHariKosong
        ringkasan={ringkasan}
        kosongBulanIni={5}
        tampilkanTautanKalender
      />,
    );

    expect(screen.getByText("Minggu ini 3 hari kerja belum ada log")).toBeTruthy();
    expect(screen.getByText(/Total bulan ini 5 hari kerja belum terisi/)).toBeTruthy();

    const chipSenin = screen.getByRole("link", { name: "+ Sen 14 Des" });
    expect(chipSenin.getAttribute("href")).toBe("/catat?tanggal=2026-12-14");

    const linkKalender = screen.getByRole("link", { name: "Buka Kalender →" });
    expect(linkKalender.getAttribute("href")).toBe(
      "/log?tampilan=kalender&bulan=2026-12&tanggal=2026-12-14",
    );
  });
});

describe("KalenderKinerjaRingkas", () => {
  it("merender legenda warna status, hitungan ringkasan, dan tautan sel tanggal ke Kalender Log", () => {
    render(
      <KalenderKinerjaRingkas
        tahun={2026}
        bulan={12}
        hariIni="2026-12-03"
        mulaiPeriode="2026-01-01"
        logs={[
          { tanggal: "2026-12-01", is_holiday: false },
          { tanggal: "2026-12-02", is_holiday: true },
        ]}
        libur={[{ tanggal: "2026-12-25", nama: "Hari Raya Natal", jenis: "nasional" }]}
      />,
    );

    expect(screen.getByRole("heading", { name: "Kalender Kinerja · Desember 2026" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Buka kalender lengkap →" }).getAttribute("href")).toBe(
      "/log?tampilan=kalender&bulan=2026-12",
    );

    const legenda = screen.getByRole("list", { name: "Legenda kalender" });
    expect(legenda.textContent).toContain("Ada log: 1");
    expect(legenda.textContent).toContain("Kosong: 1");
    expect(legenda.textContent).toContain("Libur: 1");
    expect(legenda.textContent).toContain("Cuti: 1");

    const selTerisi = screen.getByRole("link", { name: /Selasa, 1 Desember 2026: Ada log/ });
    expect(selTerisi.className).toContain("bg-green-50");
    expect(selTerisi.getAttribute("href")).toBe("/log?tampilan=kalender&bulan=2026-12&tanggal=2026-12-01");

    const selKosong = screen.getByRole("link", { name: /Kamis, 3 Desember 2026: Kosong/ });
    expect(selKosong.className).toContain("bg-red-50");
    expect(selKosong.className).toContain("ring-2");

    const selLibur = screen.getByRole("link", { name: /Jumat, 25 Desember 2026: Libur \(Hari Raya Natal\)/ });
    expect(selLibur.className).toContain("bg-orange-50");

    const selCuti = screen.getByRole("link", { name: /Rabu, 2 Desember 2026: Cuti/ });
    expect(selCuti.className).toContain("bg-amber-50");
  });
});
