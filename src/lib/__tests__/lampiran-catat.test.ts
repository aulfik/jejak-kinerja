import { describe, expect, it } from "vitest";
import {
  deteksiTipeLampiran,
  evaluasiRisikoLampiran,
  formatRingkasLampiran,
  periksaNamaLampiranSensitif,
} from "@/lib/lampiran-catat";

describe("lampiran-catat", () => {
  it("mengenali magic bytes PDF, JPEG, PNG, dan WebP serta menolak tipe tak sah", () => {
    expect(deteksiTipeLampiran(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]))).toBe("application/pdf");
    expect(deteksiTipeLampiran(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(deteksiTipeLampiran(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d]))).toBe("image/png");
    expect(
      deteksiTipeLampiran(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])),
    ).toBe("image/webp");
    expect(deteksiTipeLampiran(new Uint8Array([0x4d, 0x5a, 0x90, 0x00]))).toBeNull();
    expect(deteksiTipeLampiran(new Uint8Array([0x25, 0x50]))).toBeNull();
  });

  it("memformat ringkasan lampiran untuk histori chat", () => {
    expect(formatRingkasLampiran([])).toBe("");
    expect(formatRingkasLampiran(["Surat Tugas.pdf", "foto  kegiatan.jpg"])).toBe(
      "📎 Surat Tugas.pdf · 📎 foto kegiatan.jpg",
    );
  });

  it("mendeteksi kata kunci sensitif pada nama berkas dan mengevaluasi risiko lampiran", () => {
    expect(periksaNamaLampiranSensitif("KTP_Budi.jpg")).toEqual(["ktp"]);
    expect(periksaNamaLampiranSensitif("slip-gaji-des.pdf")).toEqual(["slip gaji"]);
    expect(periksaNamaLampiranSensitif("kode_otp.png")).toEqual(["otp"]);
    expect(periksaNamaLampiranSensitif("Notula_Rapat_Prodi.pdf")).toEqual([]);
    expect(periksaNamaLampiranSensitif("Simulasi_Anggaran.pdf")).toEqual([]);

    expect(evaluasiRisikoLampiran([{ nama: "Notula_Rapat_Prodi.pdf", adalahGambar: false }])).toEqual([]);

    const risikoGambar = evaluasiRisikoLampiran([
      { nama: "KTP_Budi.jpg", adalahGambar: true },
    ]);
    expect(risikoGambar).toHaveLength(2);
    expect(risikoGambar[0].tingkat).toBe("tinggi");
    expect(risikoGambar[0].pesan).toContain("KTP_Budi.jpg");
    expect(risikoGambar[1].tingkat).toBe("info");
    expect(risikoGambar[1].pesan).toContain("Penyamaran otomatis hanya memindai teks dan PDF");
  });
});
