import { describe, expect, it } from "vitest";
import { DAFTAR_ISTILAH, KATEGORI_ISTILAH, saringIstilah } from "@/lib/istilah";

describe("daftar istilah kinerja", () => {
  it("memuat istilah inti SKP dengan id unik dan isi lengkap", () => {
    const ids = new Set(DAFTAR_ISTILAH.map((i) => i.id));
    expect(ids.size).toBe(DAFTAR_ISTILAH.length);
    expect(DAFTAR_ISTILAH.length).toBeGreaterThanOrEqual(15);
    for (const item of DAFTAR_ISTILAH) {
      expect(item.istilah.length).toBeGreaterThan(2);
      expect(item.ringkas.length).toBeGreaterThan(10);
      expect(item.penjelasan.length).toBeGreaterThan(20);
      expect(item.contoh.length).toBeGreaterThan(10);
    }
    expect(KATEGORI_ISTILAH[0]?.id).toBe("semua");
  });

  it("menyaring berdasarkan kata kunci dan kategori", () => {
    const semua = saringIstilah(DAFTAR_ISTILAH);
    expect(semua).toHaveLength(DAFTAR_ISTILAH.length);

    const rhk = saringIstilah(DAFTAR_ISTILAH, { kataKunci: "RHK" });
    expect(rhk.some((i) => i.id === "rhk")).toBe(true);

    const logOnly = saringIstilah(DAFTAR_ISTILAH, { kategori: "log" });
    expect(logOnly.length).toBeGreaterThan(0);
    expect(logOnly.every((i) => i.kategori === "log")).toBe(true);

    const gabungan = saringIstilah(DAFTAR_ISTILAH, { kataKunci: "berita acara", kategori: "log" });
    expect(gabungan.some((i) => i.id === "bukti-dukung")).toBe(true);

    expect(saringIstilah(DAFTAR_ISTILAH, { kataKunci: "tidak-mungkin-ada-12345" })).toEqual([]);
  });
});
