// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import React from "react";
import { TautanSosial } from "../tautan-sosial";
import type { TautanSosialItem } from "@/lib/sosial";

afterEach(() => {
  cleanup();
});

const CONTOH_ITEM: TautanSosialItem[] = [
  {
    id: "github",
    nama: "GitHub",
    keterangan: "Kode sumber, rilis & pelaporan isu yang cukup panjang di layar sempit",
    url: "https://github.com/aulfik/jejak-kinerja",
  },
];

describe("TautanSosial", () => {
  it("memasang min-w-0 pada setiap tautan varian kartu agar tidak melebihi track grid 320px (UI-A02)", () => {
    const { container } = render(<TautanSosial items={CONTOH_ITEM} varian="kartu" />);
    const daftarTautan = container.querySelectorAll("a");
    expect(daftarTautan.length).toBe(1);
    for (const tautan of daftarTautan) {
      expect(tautan.className.split(/\s+/)).toContain("min-w-0");
    }
  });
});
