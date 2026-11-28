import { beforeAll, describe, expect, it } from "vitest";

type Lib = {
  normal: (s: string) => string;
  cocokkanOpsiRhk: (o: { value: string; text: string }[], r: { code: string; title: string; indikator: string[] }, ingatan?: string) => { value: string; cara: string } | null;
  cocokkanRhkRealisasi: (j: string, r: { code: string; title: string }[]) => { code: string } | null;
  indeksBerikutnya: (l: { diinputPortalAt: string | null }[], dari: number, arah: number, lewati: boolean) => number;
  indeksAwal: (l: { diinputPortalAt: string | null }[]) => number;
  teksKeHtml: (s: string) => string;
  twDari: (t: string) => string;
};
let L: Lib;
beforeAll(async () => {
  await import("../../../ekstensi/src/lib.js");
  L = (globalThis as unknown as { JKLib: Lib }).JKLib;
});

const OPSI = [
  { value: "", text: "- Silakan Pilih -" },
  { value: "kualitatif_1", text: "Persentase perkuliahan yang terlaksana sesuai RPS target terlaksana 100%" },
  { value: "kualitatif_2", text: "Jadwal dengan target terlaksana 100% atau minimal sesuai ketentuan akademik" },
  { value: "kualitatif_3", text: "Jumlah artikel ilmiah yang dipublikasikan pada jurnal nasional" },
];
const U1 = { code: "U-1", title: "Terlaksananya pembelajaran", indikator: ["Persentase perkuliahan yang terlaksana sesuai RPS  target terlaksana 100%", "Jadwal dengan target terlaksana 100% atau minimal sesuai ketentuan akademik"] };

describe("cocokkanOpsiRhk", () => {
  it("indikator pertama yang cocok persis (abaikan spasi/tanda baca/huruf besar)", () => {
    expect(L.cocokkanOpsiRhk(OPSI, U1)).toEqual({ value: "kualitatif_1", cara: "persis" });
  });
  it("pilihan yang diingat menang bila masih ada di dropdown", () => {
    expect(L.cocokkanOpsiRhk(OPSI, U1, "kualitatif_2")).toEqual({ value: "kualitatif_2", cara: "ingatan" });
    expect(L.cocokkanOpsiRhk(OPSI, U1, "kualitatif_hilang")?.cara).toBe("persis");
  });
  it("teks sedikit berbeda → paling mirip", () => {
    const r = { code: "U-2", title: "x", indikator: ["Jumlah artikel ilmiah dipublikasikan di jurnal nasional"] };
    expect(L.cocokkanOpsiRhk(OPSI, r)?.value).toBe("kualitatif_3");
  });
  it("tidak menebak bila tidak ada yang cukup mirip", () => {
    const r = { code: "T-9", title: "Panitia wisuda", indikator: ["Jumlah SK kepanitiaan wisuda"] };
    expect(L.cocokkanOpsiRhk(OPSI, r)).toBeNull();
  });
});

describe("cocokkanRhkRealisasi", () => {
  const rhk = [
    { code: "U-1", title: "Terlaksananya proses belajar mengajar mata kuliah sesuai kurikulum" },
    { code: "U-2", title: "Terlaksananya penelitian dan publikasi artikel ilmiah pada jurnal nasional terakreditasi" },
  ];
  it("judul persis dan judul yang terpotong", () => {
    expect(L.cocokkanRhkRealisasi("Terlaksananya proses belajar mengajar mata kuliah sesuai kurikulum", rhk)?.code).toBe("U-1");
    expect(L.cocokkanRhkRealisasi("Terlaksananya penelitian dan publikasi artikel ilmiah pada jurnal", rhk)?.code).toBe("U-2");
  });
  it("null bila tidak cocok", () => {
    expect(L.cocokkanRhkRealisasi("Terlaksananya pelayanan perpustakaan", rhk)).toBeNull();
    expect(L.cocokkanRhkRealisasi("", rhk)).toBeNull();
  });
});

describe("navigasi dan pembantu", () => {
  const logs = [{ diinputPortalAt: "x" }, { diinputPortalAt: null }, { diinputPortalAt: "x" }, { diinputPortalAt: null }];
  it("melewati log yang sudah masuk portal", () => {
    expect(L.indeksAwal(logs)).toBe(1);
    expect(L.indeksBerikutnya(logs, 1, 1, true)).toBe(3);
    expect(L.indeksBerikutnya(logs, 1, 1, false)).toBe(2);
    expect(L.indeksBerikutnya(logs, 3, 1, true)).toBe(-1);
    expect(L.indeksBerikutnya(logs, 3, -1, true)).toBe(1);
  });
  it("teksKeHtml meloloskan HTML dan baris baru", () => {
    expect(L.teksKeHtml('a <b> & "c"\nd')).toBe("a &lt;b&gt; &amp; &quot;c&quot;<br>d");
  });
  it("twDari", () => {
    expect(L.twDari("2026-11-02")).toBe("TW4");
  });
});
