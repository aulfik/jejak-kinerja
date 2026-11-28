import { describe, expect, it } from "vitest";
import { periksaRhkBersumber } from "./periksa-impor";

const SUMBER = `RENCANA HASIL KERJA
1. Terlaksananya pembelajaran mata kuliah Pengantar Statistika dan Metodologi Penelitian dengan nilai kepuasan mahasiswa minimal 3,5
2. Tersusunnya artikel ilmiah pada jurnal nasional terakreditasi sebanyak 1 artikel
3. Terlaksananya bimbingan tugas akhir mahasiswa sebanyak 4 mahasiswa`;

describe("periksaRhkBersumber", () => {
  it("lolos bila judul disalin dari dokumen", () => {
    expect(
      periksaRhkBersumber(
        [
          { code: "U-1", title: "Terlaksananya pembelajaran mata kuliah Pengantar Statistika dan Metodologi Penelitian" },
          { code: "U-3", title: "Terlaksananya bimbingan tugas akhir mahasiswa sebanyak 4 mahasiswa" },
        ],
        SUMBER,
      ),
    ).toBeNull();
  });
  it("menandai RHK karangan", () => {
    const m = periksaRhkBersumber(
      [
        { code: "U-1", title: "Meningkatnya partisipasi dosen dalam pelaksanaan pembelajaran daring" },
        { code: "U-2", title: "Tersusunnya artikel ilmiah pada jurnal nasional terakreditasi" },
      ],
      SUMBER,
    );
    expect(m).toContain("U-1");
    expect(m).not.toContain("U-2");
  });
  it("tidak menilai bila sumber tidak tersedia (PDF tanpa teks)", () => {
    expect(periksaRhkBersumber([{ code: "U-1", title: "Apa saja yang dikarang model" }], null)).toBeNull();
  });
  it("tahan terhadap perbedaan huruf besar dan tanda baca", () => {
    expect(periksaRhkBersumber([{ code: "U-2", title: "TERSUSUNNYA ARTIKEL ILMIAH (JURNAL NASIONAL)" }], SUMBER)).toBeNull();
  });
});
