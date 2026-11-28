import { describe, expect, it } from "vitest";
import { adalahTautan, tautanBukti, teksBukti } from "../bukti";

const RHK = "https://drive.google.com/drive/folders/rhk";
const UTAMA = "https://drive.google.com/drive/folders/utama";

describe("tautanBukti", () => {
  it("mendahulukan tautan milik log", () => {
    expect(tautanBukti({ link_bukti: "https://x.test/a" }, RHK, UTAMA)).toEqual({ tautan: "https://x.test/a", sumber: "log" });
    expect(tautanBukti({ dokumen_pendukung: ["Presensi", "https://x.test/b"] }, RHK, UTAMA)).toEqual({ tautan: "https://x.test/b", sumber: "log" });
  });
  it("jatuh ke folder RHK lalu folder utama", () => {
    expect(tautanBukti({ dokumen_pendukung: ["Presensi"] }, RHK, UTAMA)?.sumber).toBe("rhk");
    expect(tautanBukti({}, null, UTAMA)?.sumber).toBe("utama");
    expect(tautanBukti({}, "", "")).toBeNull();
  });
  it("log libur tidak memakai folder cadangan", () => {
    expect(tautanBukti({ is_holiday: true }, RHK, UTAMA)).toBeNull();
  });
});

describe("teksBukti", () => {
  it("menggabungkan nama dokumen dan tautan cadangan", () => {
    expect(teksBukti({ dokumen_pendukung: ["Presensi kuliah"] }, RHK, UTAMA)).toBe(`Presensi kuliah; ${RHK}`);
  });
  it("tidak menggandakan tautan yang sudah ada di dokumen", () => {
    expect(teksBukti({ dokumen_pendukung: ["https://x.test/b"] }, RHK, UTAMA)).toBe("https://x.test/b");
  });
  it("kosong bila tidak ada apa pun", () => {
    expect(teksBukti({}, null, null)).toBe("");
  });
});

describe("adalahTautan", () => {
  it("hanya http/https", () => {
    expect(adalahTautan("https://a")).toBe(true);
    expect(adalahTautan("Presensi")).toBe(false);
    expect(adalahTautan(null)).toBe(false);
  });
});

import { rapikanFolder } from "../bukti";
describe("rapikanFolder", () => {
  it("kosong menjadi null", () => {
    expect(rapikanFolder("  ")).toEqual({ ok: true, nilai: null });
    expect(rapikanFolder(null)).toEqual({ ok: true, nilai: null });
  });
  it("menerima https dan menolak lainnya", () => {
    expect(rapikanFolder(" https://drive.google.com/x ")).toEqual({ ok: true, nilai: "https://drive.google.com/x" });
    expect(rapikanFolder("http://drive.google.com/x").ok).toBe(false);
    expect(rapikanFolder("javascript:alert(1)").ok).toBe(false);
    expect(rapikanFolder("folder saya").ok).toBe(false);
    expect(rapikanFolder(`https://a.test/${"x".repeat(500)}`).ok).toBe(false);
  });
});
