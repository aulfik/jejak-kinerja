import { describe, expect, it } from "vitest";
import {
  auditKonsistensiRhk,
  hitungRingkasanAuditKonsistensi,
  type LogAuditKonsistensiMasukan,
  type RhkAuditKonsistensiMasukan,
} from "../audit-konsistensi";

const rhkDasar: RhkAuditKonsistensiMasukan = {
  id: "rhk-1",
  code: "U-1",
  shortTitle: "Pengajaran Sarjana",
  title: "Melaksanakan pengajaran program sarjana",
  jenis: "Utama",
  indikator: ["Jumlah SKS pengajaran yang terlaksana sesuai beban tugas"],
  indikatorTerstruktur: [
    {
      teks: "Jumlah SKS pengajaran yang terlaksana sesuai beban tugas",
      aspek: ["kuantitas"],
      target: { operator: ">=", nilai: 12, satuan: "SKS", per: "semester", catatan: null },
      jenisBukti: ["BAP", "Presensi"],
      catatan: "",
    },
  ],
  targetDeskripsi: "12 SKS per semester",
  defaultSatuan: "SKS",
  linkBukti: "https://drive.google.com/drive/folders/rhk1",
};

const logLengkap: LogAuditKonsistensiMasukan[] = [
  {
    id: "log-1",
    tanggal: "2026-03-10",
    nama_aktivitas: "Mengajar Kalkulus I",
    deskripsi: "Perkuliahan tatap muka pertemuan 1 sampai 14",
    kuantitas: 3,
    satuan: "SKS",
    dokumen_pendukung: ["BAP-Kalkulus.pdf", "Presensi-Kalkulus.xlsx"],
  },
];

describe("auditKonsistensiRhk", () => {
  it("memberikan skor 100 dan status siap ketika target, narasi, bukti log, dan umpan balik konsisten", () => {
    const hasil = auditKonsistensiRhk({
      rhk: rhkDasar,
      logs: logLengkap,
      narasi:
        "Terlaksana pengajaran 12 SKS sesuai beban tugas pada program sarjana; Sumber data: BAP, Presensi;",
      periode: "TW1",
    });

    expect(hasil.skor).toBe(100);
    expect(hasil.tingkat).toBe("siap");
    expect(hasil.kesenjangan).toHaveLength(0);
    expect(hasil.butir.every((b) => b.status === "lulus")).toBe(true);
  });

  it("mendeteksi target kosong, narasi tanpa angka, satuan tidak cocok, bukti fiktif, dan bukti aktivitas lemah", () => {
    const hasil = auditKonsistensiRhk({
      rhk: {
        id: "rhk-2",
        code: "U-2",
        shortTitle: "Kegiatan tanpa target jelas",
      },
      logs: [
        {
          id: "log-lemah",
          tanggal: "2026-03-12",
          nama_aktivitas: "Rapat persiapan",
          dokumen_pendukung: ["Foto kegiatan"],
        },
      ],
      narasi: "Kegiatan rapat sudah berjalan lancar dengan capaian Sangat Baik; Sumber data: Sertifikat Pembicara;",
      periode: "TW1",
    });

    expect(hasil.skor).toBeLessThan(60);
    expect(hasil.tingkat).toBe("belum_konsisten");
    const ids = hasil.kesenjangan.map((k) => k.id);
    expect(ids).toContain("U-2-target-kosong");
    expect(ids).toContain("U-2-aturan-penilaian_terlarang");
    expect(ids).toContain("U-2-bukti-tidak-di-log");
  });

  it("menurunkan skor saat narasi belum menyebut angka maupun satuan target serta log tanpa bukti", () => {
    const hasil = auditKonsistensiRhk({
      rhk: { ...rhkDasar, linkBukti: null },
      logs: [
        {
          id: "log-tanpa-bukti",
          tanggal: "2026-03-15",
          nama_aktivitas: "Mengajar kelas",
          dokumen_pendukung: [],
        },
      ],
      narasi: "Kegiatan pengajaran sudah berlangsung dengan tertib dan lancar.",
      periode: "TW1",
    });

    const ids = hasil.kesenjangan.map((k) => k.id);
    expect(ids).toContain("U-1-tanpa-angka");
    expect(ids).toContain("U-1-satuan-target");
    expect(ids).toContain("U-1-log-tanpa-bukti");
    expect(hasil.butir.find((b) => b.kode === "realisasi_menjawab_target")?.skor).toBeLessThan(35);
    expect(hasil.butir.find((b) => b.kode === "bukti_tersedia")?.skor).toBeLessThan(30);
  });

  it("menurunkan skor bila umpan balik atasan belum ditindaklanjuti dan memulihkan saat sudah ditandai", () => {
    const tertunda = auditKonsistensiRhk({
      rhk: rhkDasar,
      logs: logLengkap,
      narasi: "Terlaksana pengajaran 12 SKS sesuai beban tugas; Sumber data: BAP, Presensi;",
      periode: "TW2",
      umpanBalik: { teks: "Mohon cantumkan jumlah mahasiswa bimbingan.", ditindaklanjuti: false },
    });
    expect(tertunda.skor).toBe(85);
    expect(tertunda.jumlahKritis).toBe(1);
    expect(tertunda.tingkat).toBe("perlu_tinjau");
    expect(tertunda.kesenjangan.some((k) => k.kode === "umpan_balik_atasan")).toBe(true);

    const selesai = auditKonsistensiRhk({
      rhk: rhkDasar,
      logs: logLengkap,
      narasi: "Terlaksana pengajaran 12 SKS untuk 35 mahasiswa sesuai beban tugas; Sumber data: BAP, Presensi;",
      periode: "TW2",
      umpanBalik: { teks: "Mohon cantumkan jumlah mahasiswa bimbingan.", ditindaklanjuti: true },
    });
    expect(selesai.skor).toBe(100);
    expect(selesai.tingkat).toBe("siap");
    expect(selesai.kesenjangan).toHaveLength(0);
  });

  it("meluluskan RHK nonaktif tanpa log pada periode berjalan", () => {
    const hasil = auditKonsistensiRhk({
      rhk: rhkDasar,
      logs: [],
      narasi: "",
      periode: "TW2",
      nonaktif: true,
    });
    expect(hasil.skor).toBe(100);
    expect(hasil.tingkat).toBe("siap");
    expect(hasil.kesenjangan).toHaveLength(0);
  });

  it("mengetatkan pemeriksaan jenis bukti wajib menjadi kritis pada periode Tahunan", () => {
    const hasil = auditKonsistensiRhk({
      rhk: rhkDasar,
      logs: [
        {
          id: "log-bap-saja",
          tanggal: "2026-10-05",
          nama_aktivitas: "Mengajar",
          dokumen_pendukung: ["BAP.pdf"],
        },
      ],
      narasi: "Terlaksana pengajaran 12 SKS sesuai beban tugas; Sumber data: BAP;",
      periode: "Tahunan",
    });

    const temuanJenisBukti = hasil.kesenjangan.find((k) => k.id === "U-1-jenis-bukti-wajib");
    expect(temuanJenisBukti).toBeDefined();
    expect(temuanJenisBukti?.tingkat).toBe("kritis");
    expect(temuanJenisBukti?.pesan).toContain("Presensi");
  });
});

describe("hitungRingkasanAuditKonsistensi", () => {
  it("mengagregasi rata-rata skor, RHK siap salin, total kesenjangan, dan umpan balik tertunda", () => {
    const ringkasan = hitungRingkasanAuditKonsistensi({
      periode: "TW1",
      rhk: [
        rhkDasar,
        {
          id: "rhk-2",
          code: "T-1",
          shortTitle: "Panitia Akademik",
          targetDeskripsi: "2 Kegiatan per tahun",
          indikator: ["Terlibat dalam kepanitiaan"],
        },
      ],
      logsByRhk: {
        "rhk-1": logLengkap,
        "rhk-2": [],
      },
      narasiByRhk: {
        "rhk-1": "Terlaksana pengajaran 12 SKS sesuai beban tugas; Sumber data: BAP, Presensi;",
        "rhk-2": "",
      },
      umpanBalikByRhk: {
        "rhk-2": { teks: "Tambahkan SK panitia.", ditindaklanjuti: false },
      },
    });

    expect(ringkasan.totalRhk).toBe(2);
    expect(ringkasan.jumlahSiapSalin).toBe(1);
    expect(ringkasan.jumlahUmpanBalikTertunda).toBe(1);
    expect(ringkasan.totalKesenjangan).toBeGreaterThan(0);
    expect(ringkasan.rataSkor).toBeLessThan(100);
  });
});
