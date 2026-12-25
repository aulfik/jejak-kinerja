// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: () => "/demo",
  useRouter: () => ({ push: pushMock, replace: vi.fn(), refresh: vi.fn() }),
}));

import { DemoProvider, TOTAL_LANGKAH_TUR_DEMO, useDemo } from "../demo-provider";
import { DemoShell } from "../demo-shell";
import { LANGKAH_TUR_DEMO, ModalSambutanDemo, TurDemoOverlay } from "../tur-demo";

afterEach(() => {
  cleanup();
  pushMock.mockReset();
});

function PengujiDemo() {
  const { dataset, peran, gantiPeran, kirimCatatDemo, setujuiDrafDemo, mulaiTur } = useDemo();
  return (
    <div>
      <span data-testid="peran-aktif">{peran}</span>
      <span data-testid="nama-profil">{dataset.profil.nama}</span>
      <span data-testid="jumlah-log">{dataset.logs.length}</span>
      <div data-tur-demo="ringkasan-beranda">Ringkasan</div>
      <button type="button" onClick={() => gantiPeran("dosen")}>
        Ke Dosen
      </button>
      <button
        type="button"
        onClick={() => kirimCatatDemo("Menyusun 1 naskah telaahan staf baru hari ini")}
      >
        Kirim Catat
      </button>
      <button
        type="button"
        onClick={() => {
          const terakhir = dataset.chatAwal[dataset.chatAwal.length - 1];
          if (terakhir?.entri?.length) setujuiDrafDemo(terakhir.id, 0);
        }}
      >
        Setujui Draf Terakhir
      </button>
      <button type="button" onClick={() => mulaiTur(true)}>
        Buka Tur
      </button>
    </div>
  );
}

describe("Komponen Mode Demo", () => {
  it("menampilkan pilihan peran saat sambutan dan memulai tur 10 langkah", () => {
    render(
      <DemoProvider>
        <ModalSambutanDemo />
        <TurDemoOverlay />
        <PengujiDemo />
      </DemoProvider>,
    );

    expect(screen.getByText("Pilih peran kerja untuk melihat simulasi")).toBeTruthy();
    fireEvent.click(screen.getByText("Dosen ASN"));
    fireEvent.click(screen.getByText("Mulai tur lengkap (10 langkah)"));

    expect(screen.getByTestId("peran-aktif").textContent).toBe("dosen");
    expect(screen.getByTestId("nama-profil").textContent).toContain("Hendra Wijaya");
    expect(screen.getByText(`Langkah 1/${TOTAL_LANGKAH_TUR_DEMO}`)).toBeTruthy();
    expect(LANGKAH_TUR_DEMO).toHaveLength(10);

    fireEvent.click(screen.getByText("Lanjut"));
    expect(screen.getByText(`Langkah 2/${TOTAL_LANGKAH_TUR_DEMO}`)).toBeTruthy();
  });

  it("bisa mengganti peran, menyusun draf simulasi, dan menyimpan log ke state demo", () => {
    render(
      <DemoProvider>
        <ModalSambutanDemo />
        <PengujiDemo />
      </DemoProvider>,
    );

    fireEvent.click(screen.getByText("Jelajahi sendiri"));
    const awal = Number(screen.getByTestId("jumlah-log").textContent);

    fireEvent.click(screen.getByText("Kirim Catat"));
    fireEvent.click(screen.getByText("Setujui Draf Terakhir"));
    expect(Number(screen.getByTestId("jumlah-log").textContent)).toBe(awal + 1);

    fireEvent.click(screen.getByText("Ke Dosen"));
    expect(screen.getByTestId("peran-aktif").textContent).toBe("dosen");
    expect(Number(screen.getByTestId("jumlah-log").textContent)).toBe(18);
  });

  it("tautan footer Tur interaktif 10 langkah di sidebar demo tidak dipaksa nowrap dalam grid 2 kolom sempit (UI-03)", () => {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation(() => ({
        matches: false,
        media: "",
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    render(
      <DemoProvider>
        <DemoShell>
          <div>Konten Demo</div>
        </DemoShell>
      </DemoProvider>,
    );

    const aside = document.querySelector("aside")!;
    const tombolTur = aside.querySelector("button")!;
    const semuaTombolTur = [...aside.querySelectorAll("button")].find((b) =>
      b.textContent?.includes("Tur interaktif 10 langkah"),
    )!;
    expect(semuaTombolTur).toBeTruthy();
    const gridWadah = semuaTombolTur.parentElement!;
    // Tidak boleh memakai grid-cols-2 sekaligus whitespace-nowrap yang meluber keluar 260px
    const duaKolom = gridWadah.className.includes("grid-cols-2");
    const tanpaWrap = semuaTombolTur.className.includes("whitespace-nowrap");
    expect(duaKolom && tanpaWrap).toBe(false);
    expect(tombolTur).toBeTruthy();
  });
});
