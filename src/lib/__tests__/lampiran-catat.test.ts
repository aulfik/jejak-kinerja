import { describe, expect, it } from "vitest";
import { deteksiTipeLampiran, formatRingkasLampiran } from "@/lib/lampiran-catat";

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
});
