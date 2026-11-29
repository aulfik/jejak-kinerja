// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { PenjagaPerubahanProvider, usePenjagaPerubahan } from "@/components/penjaga-perubahan";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

function HalamanTes({ aktif, onSimpanDraf }: { aktif: boolean; onSimpanDraf?: () => boolean }) {
  usePenjagaPerubahan({
    aktif,
    judul: "Data belum disimpan",
    pesan: "Mohon simpan sebelum pindah.",
    onSimpanDraf,
  });
  return (
    <div>
      <a href="/tujuan">Pindah ke tujuan</a>
    </div>
  );
}

describe("PenjagaPerubahanProvider", () => {
  afterEach(() => {
    cleanup();
    pushMock.mockReset();
  });

  it("mencegat klik tautan internal saat aktif dan membatalkan saat Lanjutkan menyunting diklik", () => {
    render(
      <PenjagaPerubahanProvider>
        <HalamanTes aktif={true} />
      </PenjagaPerubahanProvider>,
    );

    fireEvent.click(screen.getByText("Pindah ke tujuan"));
    expect(screen.getByRole("dialog")).toBeDefined();
    expect(screen.getByText("Data belum disimpan")).toBeDefined();
    expect(pushMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Lanjutkan menyunting" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(pushMock).not.toHaveBeenCalled();
  });

  it("melanjutkan navigasi saat memilih Tinggalkan tanpa menyimpan", () => {
    render(
      <PenjagaPerubahanProvider>
        <HalamanTes aktif={true} />
      </PenjagaPerubahanProvider>,
    );

    fireEvent.click(screen.getByText("Pindah ke tujuan"));
    fireEvent.click(screen.getByRole("button", { name: "Tinggalkan tanpa menyimpan" }));
    expect(pushMock).toHaveBeenCalledWith("/tujuan");
  });

  it("menjalankan onSimpanDraf dan melanjutkan navigasi bila berhasil", async () => {
    const simpanDraf = vi.fn(() => true);
    render(
      <PenjagaPerubahanProvider>
        <HalamanTes aktif={true} onSimpanDraf={simpanDraf} />
      </PenjagaPerubahanProvider>,
    );

    fireEvent.click(screen.getByText("Pindah ke tujuan"));
    fireEvent.click(screen.getByRole("button", { name: "Simpan sebagai draf" }));
    expect(simpanDraf).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(pushMock).toHaveBeenCalledWith("/tujuan"));
  });

  it("tidak memunculkan dialog saat penjaga tidak aktif", () => {
    render(
      <PenjagaPerubahanProvider>
        <HalamanTes aktif={false} />
      </PenjagaPerubahanProvider>,
    );

    fireEvent.click(screen.getByText("Pindah ke tujuan"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
