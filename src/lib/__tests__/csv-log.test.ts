import { describe, expect, it } from "vitest";
import { amankanSelCsv, susunCsvLampiranBkn, susunCsvLog } from "@/lib/csv-log";

describe("amankanSelCsv", () => {
  it("menetralkan karakter formula termasuk yang diawali spasi", () => {
    expect(amankanSelCsv("=CMD('calc')")).toBe(`"'=CMD('calc')"`);
    expect(amankanSelCsv("  =1+1")).toBe(`"'  =1+1"`);
    expect(amankanSelCsv("\t+10")).toBe(`"'\t+10"`);
    expect(amankanSelCsv('Rapat Prodi "TW1"')).toBe(`"Rapat Prodi ""TW1"""`);
  });

  it("menyertakan kolom Output SKP dan link_bukti di susunCsvLog tanpa mengubah 8 kolom default", () => {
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

  it("menambahkan 4 kolom lampiranBkn di susunCsvLog sesuai periode bulanan dan triwulan", () => {
    const logs = [
      {
        tanggal: "2026-07-10",
        rhk_id: "r1",
        nama_aktivitas: "Rekap Juli",
        deskripsi: "Menyusun rekap Juli",
        kuantitas: 1,
        satuan: "Laporan",
        rhk: { code: "U-1", short_title: "Layanan", title: "Layanan" },
      },
    ];
    const lampiranBase = {
      rencanaAksi: [
        {
          rhk_id: "r1",
          indikator_kunci: "ind-1",
          periode: "B07" as const,
          tahun: 2026,
          urutan: 1,
          deskripsi: "Aksi Juli",
          target: "1 Dok",
        },
        {
          rhk_id: "r1",
          indikator_kunci: "ind-1",
          periode: "TW3" as const,
          tahun: 2026,
          urutan: 1,
          deskripsi: "Aksi TW3",
          target: "3 Dok",
        },
      ],
      buktiDukung: [
        {
          rhk_id: "r1",
          indikator_kunci: "ind-1",
          periode: "B07" as const,
          tahun: 2026,
          nama: "Bukti Juli",
          url: "https://drive.google.com/file/d/juli",
        },
        {
          rhk_id: "r1",
          indikator_kunci: "ind-1",
          periode: "TW3" as const,
          tahun: 2026,
          nama: "Bukti TW3",
          url: "https://drive.google.com/file/d/tw3",
        },
      ],
      realisasi: [
        { rhk_id: "r1", indikator_kunci: "ind-1", periode: "B07" as const, teks: "1 dok Juli", sumber_data: "SIMPEG" },
        { rhk_id: "r1", indikator_kunci: "ind-1", periode: "TW3" as const, teks: "3 dok TW3", sumber_data: "Portal" },
      ],
    };

    const csvBulanan = susunCsvLog(logs, null, {
      lampiranBkn: { ...lampiranBase, periodeEvaluasi: "bulanan" },
    }).toString("utf8");
    const [hdrB, rowB] = csvBulanan.replace(/^\uFEFF/, "").split("\r\n");
    expect(hdrB).toBe(
      "Tanggal,RHK,Output SKP,Aktivitas,Deskripsi,Kuantitas,Satuan,Bukti,Realisasi BKN,Sumber Data BKN,Rencana Aksi BKN,Bukti Dukung BKN",
    );
    expect(rowB).toContain('"1 dok Juli","SIMPEG","Aksi Juli","Bukti Juli"');

    const csvTw = susunCsvLog(logs, null, {
      lampiranBkn: { ...lampiranBase, periodeEvaluasi: "triwulanan" },
    }).toString("utf8");
    const [, rowTw] = csvTw.replace(/^\uFEFF/, "").split("\r\n");
    expect(rowTw).toContain('"3 dok TW3","Portal","Aksi TW3","Bukti TW3"');
  });

  it("susunCsvLampiranBkn menghasilkan 15 kolom UTF-8 BOM dan melindungi injeksi formula", () => {
    const buf = susunCsvLampiranBkn({
      tahun: 2026,
      rhk: [{ id: "r1", code: "U-1", jenis: "Utama", short_title: "Layanan", title: "Layanan Kepegawaian" }],
      rencanaAksi: [
        {
          rhk_id: "r1",
          indikator_kunci: "ind-1",
          periode: "B07",
          tahun: 2026,
          urutan: 1,
          deskripsi: "=SUM(1,2)",
          target: "100%",
          is_trajectory: true,
          target_angka: 100,
          target_satuan: "%",
        },
      ],
      buktiDukung: [
        {
          rhk_id: "r1",
          indikator_kunci: "ind-1",
          periode: "B07",
          tahun: 2026,
          nama: "Rekap Juli",
          url: "https://drive.google.com/file/d/juli",
        },
      ],
      realisasi: [
        { rhk_id: "r1", indikator_kunci: "ind-1", periode: "B07", teks: "100% tercapai", sumber_data: "SIMPEG" },
      ],
    });
    const teks = buf.toString("utf8");
    expect(teks.startsWith("\uFEFF")).toBe(true);
    const lines = teks.replace(/^\uFEFF/, "").split("\r\n");
    expect(lines[0]).toBe(
      "Kode RHK,RHK,Indikator Kunci,Periode,Jenis,Urutan,Deskripsi,Target,Trajectory,Target Angka,Satuan,Nama Bukti Dukung,URL Bukti Dukung,Realisasi,Sumber Data",
    );
    expect(lines).toHaveLength(4);
    expect(lines[1]).toContain('"Rencana Aksi"');
    expect(lines[1]).toContain(`"'=SUM(1,2)"`);
    expect(lines[1]).toContain('"Trajectory","100","%"');
    expect(lines[2]).toContain('"Bukti Dukung"');
    expect(lines[3]).toContain('"Realisasi"');
  });
});
