import { describe, expect, it } from "vitest";
import { normalisasiKode } from "../rencana";

describe("normalisasiKode", () => {
  it("mengganti penomoran bagian dokumen menjadi U-n / T-n dan memetakan peringatan", () => {
    const hasil = normalisasiKode({
      rhk: [
        { code: "A.1", jenis: "Utama" as const },
        { code: "A.2", jenis: "Utama" as const },
        { code: "B.1", jenis: "Tambahan" as const },
      ],
      peringatan: [
        { rhkCode: "A.2", pesan: "cek target" },
        { rhkCode: null, pesan: "umum" },
      ],
    });
    expect(hasil.rhk.map((r) => r.code)).toEqual(["U-1", "U-2", "T-1"]);
    expect(hasil.peringatan).toEqual([
      { rhkCode: "U-2", pesan: "cek target" },
      { rhkCode: null, pesan: "umum" },
    ]);
  });

  it("membiarkan kode yang sudah benar", () => {
    const hasil = normalisasiKode({
      rhk: [
        { code: "U-1", jenis: "Utama" as const },
        { code: "T-1", jenis: "Tambahan" as const },
      ],
      peringatan: [],
    });
    expect(hasil.rhk.map((r) => r.code)).toEqual(["U-1", "T-1"]);
  });
});
