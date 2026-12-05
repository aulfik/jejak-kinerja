import { describe, expect, it } from "vitest";
import { amankanSelCsv, susunCsvLog } from "@/lib/csv-log";

describe("amankanSelCsv", () => {
  it("menetralkan karakter formula termasuk yang diawali spasi", () => {
    expect(amankanSelCsv("=CMD('calc')")).toBe(`"'=CMD('calc')"`);
    expect(amankanSelCsv("  =1+1")).toBe(`"'  =1+1"`);
    expect(amankanSelCsv("\t+10")).toBe(`"'\t+10"`);
    expect(amankanSelCsv("Rapat Prodi \"TW1\"")).toBe(`"Rapat Prodi ""TW1"""`);
  });

  it("menyertakan kolom Output SKP dan link_bukti di susunCsvLog", () => {
    const csv = susunCsvLog(
      [
        {
          tanggal: "2026-01-05",
          indikator_teks: "Laporan Kegiatan",
          nama_aktivitas: "Penyusunan Dokumen",
          deskripsi: "Mengisi data LKPS.",
          kuantitas: 1,
          satuan: "Dokumen Draf",
          link_bukti: "https://drive.google.com/drive/folders/abc",
          dokumen_pendukung: [],
          rhk: { code: "T-8", short_title: "Tim Task Force", title: "Tim Task Force", link_bukti: null },
        },
      ],
      null,
    ).toString("utf8");
    const [header, baris] = csv.replace(/^\uFEFF/, "").split("\r\n");
    expect(header).toBe("Tanggal,RHK,Output SKP,Aktivitas,Deskripsi,Kuantitas,Satuan,Bukti");
    expect(baris).toContain('"Laporan Kegiatan"');
    expect(baris).toContain('"https://drive.google.com/drive/folders/abc"');
  });
});
