import { describe, expect, it } from "vitest";
import { labelMetodeMasuk, rapikanProfil } from "../profil";

describe("rapikanProfil", () => {
  it("merapikan spasi dan menyimpan string kosong sebagai null", () => {
    const h = rapikanProfil({ nama: "  Budi   Santoso ", nip: "", jabatan: "Lektor", unit_kerja: " ", instansi: undefined });
    expect(h).toEqual({
      ok: true,
      nilai: { nama: "Budi Santoso", nip: null, jabatan: "Lektor", unit_kerja: null, instansi: null },
    });
  });

  it("menerima NIP berisi angka dan spasi", () => {
    const h = rapikanProfil({ nip: "19800101 200501 1 001" });
    expect(h.ok && h.nilai.nip).toBe("19800101 200501 1 001");
  });

  it("menolak NIP berisi huruf", () => {
    expect(rapikanProfil({ nip: "1980abc" })).toEqual({ ok: false, galat: "NIP hanya boleh berisi angka dan spasi." });
  });

  it("menolak isian terlalu panjang dan bukan teks", () => {
    expect(rapikanProfil({ nama: "a".repeat(121) }).ok).toBe(false);
    expect(rapikanProfil({ jabatan: 5 }).ok).toBe(false);
    expect(rapikanProfil(null).ok).toBe(false);
  });
});

describe("labelMetodeMasuk", () => {
  it("memberi label yang mudah dibaca", () => {
    expect(labelMetodeMasuk("google")).toBe("Google");
    expect(labelMetodeMasuk("email")).toBe("Kode lewat email");
  });
});
