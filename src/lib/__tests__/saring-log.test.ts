import { describe, expect, it } from "vitest";
import { adaSaringan, bacaSaringan, cocokTeks, saringLog, SARINGAN_AWAL, tulisSaringan } from "../saring-log";

const rhkMap = new Map([
  ["r1", { code: "U-2", short_title: "Pembelajaran" }],
  ["r2", { code: "U-10", short_title: "Penelitian" }],
  ["r3", { code: "T-1", short_title: "Panitia" }],
]);
const log = (id: string, tanggal: string, rhk_id: string | null, nama: string, is_holiday = false) => ({
  id,
  tanggal,
  rhk_id,
  nama_aktivitas: nama,
  deskripsi: `Deskripsi ${nama}`,
  is_holiday,
});
// Urutan dari server: terbaru dulu.
const logs = [
  log("a", "2026-12-02", "r2", "Menulis artikel"),
  log("b", "2026-11-20", "r3", "Panitia wisuda"),
  log("c", "2026-11-09", "r1", "Mengajar Statistika"),
  log("d", "2026-10-28", null, "Cuti bersama", true),
];
const HARI_INI = "2026-11-30";

describe("bacaSaringan / tulisSaringan", () => {
  it("membaca nilai sah dan membuang yang tidak sah", () => {
    const s = bacaSaringan(new URLSearchParams("cari=rapat&jenis=Utama&urut=rhk&bln=11&rhk=r1"));
    expect(s).toEqual({ cari: "rapat", rhk: "r1", jenis: "Utama", urut: "rhk", bln: 11 });
    expect(bacaSaringan(new URLSearchParams("rhk_id=r2")).rhk).toBe("r2");
    expect(bacaSaringan(new URLSearchParams("jenis=x&urut=y&bln=13"))).toEqual(SARINGAN_AWAL);
  });
  it("menulis hanya nilai non-bawaan, mempertahankan tw, dan menghapus alias lama rhk_id", () => {
    const q = tulisSaringan({ ...SARINGAN_AWAL, cari: " kuis ", bln: 11 }, new URLSearchParams("tw=TW4&cari=lama&rhk_id=r9"));
    expect(q).toBe("?tw=TW4&cari=kuis&bln=11");
    expect(tulisSaringan(SARINGAN_AWAL, new URLSearchParams(""))).toBe("");
  });
  it("adaSaringan mengabaikan urutan", () => {
    expect(adaSaringan({ ...SARINGAN_AWAL, urut: "lama" })).toBe(false);
    expect(adaSaringan({ ...SARINGAN_AWAL, bln: 10 })).toBe(true);
  });
});

describe("saringLog", () => {
  const ids = (s: Partial<typeof SARINGAN_AWAL>) => saringLog(logs, { ...SARINGAN_AWAL, ...s }, rhkMap, HARI_INI).map((l) => l.id);

  it("mencari di aktivitas, deskripsi, tanggal, dan RHK", () => {
    expect(ids({ cari: "statistika" })).toEqual(["c"]);
    expect(ids({ cari: "u-10" })).toEqual(["a"]);
    expect(ids({ cari: "2026-11" })).toEqual(["b", "c"]);
  });
  it("menyaring per bulan, RHK, dan jenis", () => {
    expect(ids({ bln: 11 })).toEqual(["b", "c"]);
    expect(ids({ rhk: "r3" })).toEqual(["b"]);
    expect(ids({ jenis: "Utama" })).toEqual(["a", "c"]);
    expect(ids({ jenis: "Tambahan" })).toEqual(["b"]);
    expect(ids({ jenis: "Libur" })).toEqual(["d"]);
    expect(ids({ jenis: "Terjadwal" })).toEqual(["a"]);
    const menunggu = [...logs, { ...log("e", "2027-01-05", null, "Kegiatan Januari"), menunggu_rhk: true }];
    expect(saringLog(menunggu, { ...SARINGAN_AWAL, jenis: "Menunggu" }, rhkMap, HARI_INI).map((l) => l.id)).toEqual(["e"]);
  });
  it("mengurutkan terlama dulu dan per RHK dengan kode alami", () => {
    expect(ids({ urut: "lama" })).toEqual(["d", "c", "b", "a"]);
    // Utama dulu (U-2 sebelum U-10), lalu Tambahan, lalu tanpa RHK.
    expect(ids({ urut: "rhk" })).toEqual(["c", "a", "b", "d"]);
  });
});

describe("cocokTeks", () => {
  it("semua kata harus ada, urutan bebas", () => {
    expect(cocokTeks("jurnal artikel", "Tersusunnya artikel ilmiah", "jurnal nasional")).toBe(true);
    expect(cocokTeks("jurnal skripsi", "Tersusunnya artikel ilmiah", "jurnal nasional")).toBe(false);
    expect(cocokTeks("  ", "apa saja")).toBe(true);
    expect(cocokTeks("u-1", "U-1", null)).toBe(true);
  });
});
