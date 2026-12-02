import { describe, expect, it } from "vitest";
import { auditKualitasLog, statusEvaluasiTriwulan } from "@/lib/audit-log";
import { saringLog, SARINGAN_AWAL } from "@/lib/saring-log";

describe("audit kualitas log (duplikat & tanpa bukti dukung)", () => {
  const rhkMap = new Map([
    ["rhk-1", { id: "rhk-1", code: "U-1", short_title: "Pengajaran", link_bukti: null }],
    ["rhk-2", { id: "rhk-2", code: "U-2", short_title: "Penelitian", link_bukti: "https://drive.google.com/drive/folders/abc" }],
  ]);

  it("mendeteksi log tanggal sama, kemiripan berdekatan, dan log tanpa bukti dukung", () => {
    const logs = [
      {
        id: "1",
        tanggal: "2026-03-10",
        rhk_id: "rhk-1",
        nama_aktivitas: "Mengajar Kalkulus Lanjut",
        deskripsi: "Perkuliahan pertemuan 5",
        dokumen_pendukung: ["BAP-5.pdf"],
        link_bukti: null,
        is_holiday: false,
      },
      {
        id: "2",
        tanggal: "2026-03-10",
        rhk_id: "rhk-1",
        nama_aktivitas: "Mengajar Kalkulus Lanjut!",
        deskripsi: "Duplikat input",
        dokumen_pendukung: [],
        link_bukti: null,
        is_holiday: false,
      },
      {
        id: "3",
        tanggal: "2026-03-11",
        rhk_id: "rhk-1",
        nama_aktivitas: "Mengajar Kalkulus Lanjut Kelas A",
        deskripsi: "Judul mirip berdekatan",
        dokumen_pendukung: ["Presensi.pdf"],
        link_bukti: null,
        is_holiday: false,
      },
      {
        id: "4",
        tanggal: "2026-03-12",
        rhk_id: "rhk-2",
        nama_aktivitas: "Analisis Data Penelitian",
        deskripsi: "Memiliki folder bukti di RHK",
        dokumen_pendukung: [],
        link_bukti: null,
        is_holiday: false,
      },
      {
        id: "5",
        tanggal: "2026-03-25",
        rhk_id: "rhk-1",
        nama_aktivitas: "Rapat Kurikulum Terjadwal",
        deskripsi: "Log masa depan tidak ditandai tanpa bukti",
        dokumen_pendukung: [],
        link_bukti: null,
        is_holiday: false,
      },
      {
        id: "6",
        tanggal: "2026-03-15",
        rhk_id: null,
        nama_aktivitas: "Hari Libur Nasional",
        deskripsi: "Libur",
        dokumen_pendukung: [],
        link_bukti: null,
        is_holiday: true,
      },
    ];

    const hasil = auditKualitasLog(logs, rhkMap, null, "2026-03-20");

    // Log 1 dan 2 sama persis di 2026-03-10 -> duplikat; Log 3 dalam rentang <= 2 hari dengan 4/5 kata cocok (Jaccard >= 0.85? Tidak: 3/5 = 0.6).
    // Pastikan 1 & 2 pasti masuk duplikat, dan 2 masuk tanpaBukti karena tidak punya dokumen/link/folder RHK.
    expect(hasil.duplikatIds.has("1")).toBe(true);
    expect(hasil.duplikatIds.has("2")).toBe(true);
    expect(hasil.tanpaBuktiIds.has("2")).toBe(true);
    expect(hasil.tanpaBuktiIds.has("1")).toBe(false);
    // Log 4 punya link_bukti pada RHK -> tidak tanpa bukti.
    expect(hasil.tanpaBuktiIds.has("4")).toBe(false);
    // Log 5 terjadwal (setelah 2026-03-20) dan Log 6 libur -> tidak dihitung tanpa bukti.
    expect(hasil.tanpaBuktiIds.has("5")).toBe(false);
    expect(hasil.tanpaBuktiIds.has("6")).toBe(false);

    const saringDup = saringLog(
      logs,
      { ...SARINGAN_AWAL, jenis: "Duplikat" },
      rhkMap,
      "2026-03-20",
      { duplikatIds: hasil.duplikatIds, tanpaBuktiIds: hasil.tanpaBuktiIds },
    );
    expect(saringDup.map((l) => l.id)).toEqual(["1", "2"]);

    const saringTanpaBukti = saringLog(
      logs,
      { ...SARINGAN_AWAL, jenis: "TanpaBukti" },
      rhkMap,
      "2026-03-20",
      { duplikatIds: hasil.duplikatIds, tanpaBuktiIds: hasil.tanpaBuktiIds },
    );
    expect(saringTanpaBukti.map((l) => l.id)).toEqual(["2"]);
  });

  it("mendeteksi kemiripan tinggi dalam jarak 1-2 hari dan menghitung status evaluasi triwulan", () => {
    const logs = [
      {
        id: "a",
        tanggal: "2026-06-18",
        rhk_id: "rhk-1",
        nama_aktivitas: "Menyusun Laporan Evaluasi Perkuliahan Semester Genap",
        dokumen_pendukung: ["Lap.pdf"],
      },
      {
        id: "b",
        tanggal: "2026-06-19",
        rhk_id: "rhk-1",
        nama_aktivitas: "Menyusun Laporan Evaluasi Perkuliahan Semester Genap!",
        dokumen_pendukung: ["Lap.pdf"],
      },
    ];
    const hasil = auditKualitasLog(logs, rhkMap, null, "2026-06-20");
    expect(hasil.duplikatIds.has("a")).toBe(true);
    expect(hasil.duplikatIds.has("b")).toBe(true);
    expect(hasil.kelompokDuplikat[0]?.alasan).toBe("mirip_berdekatan");

    expect(statusEvaluasiTriwulan("TW2", 2026, "2026-06-20")).toEqual({
      mendekatiEvaluasi: true,
      sisaHari: 10,
      label: "10 hari menjelang akhir TW2 2026",
    });
    expect(statusEvaluasiTriwulan("TW2", 2026, "2026-05-01").mendekatiEvaluasi).toBe(false);
    expect(statusEvaluasiTriwulan("Tahunan", 2026, "2026-12-28").mendekatiEvaluasi).toBe(false);
  });
});
