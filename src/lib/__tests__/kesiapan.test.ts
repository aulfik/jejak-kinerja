import { describe, expect, it } from "vitest";
import {
  hitungKesiapanPeriode,
  hitungSkorKelengkapanData,
  periodeKesiapanAcuan,
  susunPentingTertunda,
} from "@/lib/kesiapan";

describe("periodeKesiapanAcuan", () => {
  it("mengembalikan triwulan berjalan untuk tahun ini, Tahunan untuk tahun lalu, dan TW1 untuk tahun depan", () => {
    expect(periodeKesiapanAcuan(2026, "2026-12-16")).toBe("TW4");
    expect(periodeKesiapanAcuan(2026, "2027-01-05")).toBe("Tahunan");
    expect(periodeKesiapanAcuan(2027, "2026-12-16")).toBe("TW1");
  });
});

describe("hitungKesiapanPeriode", () => {
  const rhk = [
    { id: "r1", code: "U-1", shortTitle: "Pengajaran", jenis: "Utama" as const, linkBukti: "https://drive.google.com/drive/folders/u1" },
    { id: "r2", code: "U-2", shortTitle: "Penelitian", jenis: "Utama" as const, linkBukti: null },
    { id: "r3", code: "T-1", shortTitle: "Panitia", jenis: "Tambahan" as const, linkBukti: null },
  ];

  it("menandai RHK siap penuh bila log, narasi, dan bukti lengkap serta RHK nonaktif tidak dihitung gap", () => {
    const hasil = hitungKesiapanPeriode({
      periode: "TW4",
      tahun: 2026,
      hariIni: "2026-12-16",
      rhk,
      logs: [
        {
          id: "l1",
          tanggal: "2026-10-12",
          rhk_id: "r1",
          nama_aktivitas: "Mengajar Kalkulus",
          diinput_portal_at: "2026-12-10T10:00:00Z",
        },
        {
          id: "l2",
          tanggal: "2026-11-05",
          rhk_id: "r2",
          nama_aktivitas: "Menyusun Artikel",
          dokumen_pendukung: ["Naskah.pdf"],
          diinput_portal_at: "2026-12-11T10:00:00Z",
        },
      ],
      tersimpan: {
        r1: "Terlaksana pembelajaran 2 SKS.",
        r2: "Draft artikel jurnal selesai disusun.",
      },
      nonaktif: [{ rhk_id: "r3", periode: "TW4", alasan: "Tidak ada penugasan kepanitiaan pada TW4." }],
    });

    expect(hasil.totalRhk).toBe(3);
    expect(hasil.rhkSiap).toBe(3);
    expect(hasil.rhkNonaktif).toBe(1);
    expect(hasil.persenSiap).toBe(100);
    expect(hasil.gap.totalGap).toBe(0);
    expect(hasil.totalLogPortal).toBe(2);
    expect(hasil.checklist.every((c) => c.selesai)).toBe(true);
  });

  it("mendeteksi gap per RHK, duplikat, log menunggu RHK, dan status waktu tutup tahun pada mode Tahunan", () => {
    const hasil = hitungKesiapanPeriode({
      periode: "Tahunan",
      tahun: 2026,
      hariIni: "2026-12-16",
      rhk,
      logs: [
        // r1 punya 2 log duplikat tanpa bukti (karena linkBukti null dan folderUtama null)
        { id: "l1", tanggal: "2026-10-12", rhk_id: "r1", nama_aktivitas: "Rapat Prodi" },
        { id: "l2", tanggal: "2026-10-12", rhk_id: "r1", nama_aktivitas: "Rapat Prodi" },
        // r2 punya log dengan bukti, tapi belum ada narasi
        { id: "l3", tanggal: "2026-11-05", rhk_id: "r2", nama_aktivitas: "Penelitian", dokumen_pendukung: ["SK.pdf"] },
        // r3 nonaktif hanya per TW (di mode Tahunan tetap dicek penuh)
        // log menunggu RHK
        { id: "l4", tanggal: "2026-12-01", rhk_id: null, nama_aktivitas: "Kegiatan umum", menunggu_rhk: true },
      ].map((item) =>
        item.id === "l1" || item.id === "l2"
          ? { ...item, rhk_id: "r2", dokumen_pendukung: [] as string[] } // uji l1,l2 di r2? Tidak, biarkan l1,l2 di r1 lalu override r1 linkBukti
          : item,
      ),
      tersimpan: { r1: "Narasi r1 sudah ada." },
      folderUtama: null,
    });

    // Pakai rhk tanpa folder pada r1 untuk menguji tanpa bukti di r1:
    const hasilTanpaFolder = hitungKesiapanPeriode({
      periode: "Tahunan",
      tahun: 2026,
      hariIni: "2026-12-16",
      rhk: rhk.map((item) => (item.id === "r1" ? { ...item, linkBukti: null } : item)),
      logs: [
        { id: "l1", tanggal: "2026-10-12", rhk_id: "r1", nama_aktivitas: "Rapat Prodi", dokumen_pendukung: [] },
        { id: "l2", tanggal: "2026-10-12", rhk_id: "r1", nama_aktivitas: "Rapat Prodi", dokumen_pendukung: [] },
        { id: "l3", tanggal: "2026-11-05", rhk_id: "r2", nama_aktivitas: "Penelitian", dokumen_pendukung: ["SK.pdf"] },
        { id: "l4", tanggal: "2026-12-01", rhk_id: null, nama_aktivitas: "Kegiatan umum", menunggu_rhk: true },
      ],
      tersimpan: { r1: "Narasi r1 sudah ada." },
    });

    expect(hasil.adalahAkhirTahun).toBe(true);
    expect(hasilTanpaFolder.adalahAkhirTahun).toBe(true);
    expect(hasilTanpaFolder.statusWaktu.mendekatiEvaluasi).toBe(true);
    expect(hasilTanpaFolder.statusWaktu.label).toBe("15 hari menjelang tutup tahun 2026");

    expect(hasilTanpaFolder.gap.rhkTanpaLog).toBe(1); // r3
    expect(hasilTanpaFolder.gap.rhkTanpaNarasi).toBe(2); // r2, r3
    expect(hasilTanpaFolder.gap.rhkKurangBukti).toBe(1); // r1
    expect(hasilTanpaFolder.gap.logTanpaBukti).toBe(2); // l1, l2
    expect(hasilTanpaFolder.gap.logMenungguRhk).toBe(1); // l4
    expect(hasilTanpaFolder.gap.logDuplikat).toBe(2); // l1, l2
    expect(hasilTanpaFolder.gap.totalGap).toBe(8);
    expect(hasilTanpaFolder.rhkSiap).toBe(0);
    expect(hasilTanpaFolder.persenSiap).toBe(0);

    expect(hasilTanpaFolder.checklist).toHaveLength(6);
    expect(hasilTanpaFolder.checklist.every((c) => !c.selesai)).toBe(true);
    expect(hasilTanpaFolder.daftarRhk[0].gap).toEqual(["bukti"]);
    expect(hasilTanpaFolder.daftarRhk[1].gap).toEqual(["narasi"]);
    expect(hasilTanpaFolder.daftarRhk[2].gap).toEqual(["log", "narasi", "bukti"]);
  });
});

describe("hitungSkorKelengkapanData", () => {
  const rhk = [
    { id: "r1", code: "U-1", shortTitle: "Pengajaran", jenis: "Utama" as const, linkBukti: "https://drive.google.com/drive/folders/r1" },
  ];

  it("menghasilkan skor 100 saat profil, rencana, log hari kerja, bukti, narasi, dan portal lengkap", () => {
    const kesiapan = hitungKesiapanPeriode({
      periode: "TW4",
      tahun: 2026,
      hariIni: "2026-12-17",
      rhk,
      logs: [
        {
          id: "l1",
          tanggal: "2026-12-17",
          rhk_id: "r1",
          nama_aktivitas: "Mengajar Kalkulus",
          dokumen_pendukung: ["BAP.pdf"],
          diinput_portal_at: "2026-12-17T10:00:00Z",
        },
      ],
      tersimpan: { r1: "Terlaksana pengajaran 2 SKS." },
    });

    const skor = hitungSkorKelengkapanData({
      profil: {
        nama: "Ibu Kristiawati",
        nip: "198001012005012001",
        jabatan: "Guru Madya",
        unit_kerja: "SMA Negeri 1",
        instansi: "Kemendikbud",
      },
      punyaRencana: true,
      kesiapan,
      hariKerjaTerisi: 10,
      totalHariKerja: 10,
    });

    expect(skor.skor).toBe(100);
    expect(skor.tingkat).toBe("sangat_lengkap");
    expect(skor.belumLengkap).toHaveLength(0);
  });

  it("menurunkan skor dan mengurutkan aspek yang belum lengkap", () => {
    const kesiapan = hitungKesiapanPeriode({
      periode: "TW4",
      tahun: 2026,
      hariIni: "2026-12-17",
      rhk: [{ id: "r1", code: "U-1", shortTitle: "Pengajaran", jenis: "Utama", linkBukti: null }],
      logs: [
        {
          id: "l1",
          tanggal: "2026-12-17",
          rhk_id: "r1",
          nama_aktivitas: "Mengajar Kalkulus",
          dokumen_pendukung: [],
        },
      ],
      tersimpan: {},
    });

    const skor = hitungSkorKelengkapanData({
      profil: { nama: "Ani", nip: null, jabatan: null, unit_kerja: null, instansi: null },
      punyaRencana: true,
      kesiapan,
      hariKerjaTerisi: 5,
      totalHariKerja: 10,
    });

    expect(skor.skor).toBeLessThan(60);
    expect(skor.tingkat).toBe("perlu_lengkapi");
    expect(skor.belumLengkap.map((b) => b.kode)).toContain("bukti_dukung");
    expect(skor.belumLengkap.map((b) => b.kode)).toContain("narasi_realisasi");
    expect(skor.belumLengkap.map((b) => b.kode)).toContain("profil");
    expect(skor.belumLengkap[0].kode).toBe("bukti_dukung");
  });
});

describe("susunPentingTertunda", () => {
  it("mengurutkan item berdasarkan urgensi tertinggi terlebih dahulu saat mendekati evaluasi", () => {
    const kesiapan = hitungKesiapanPeriode({
      periode: "TW4",
      tahun: 2026,
      hariIni: "2026-12-20",
      rhk: [
        { id: "r1", code: "U-1", shortTitle: "Pengajaran", jenis: "Utama", linkBukti: null },
        { id: "r2", code: "U-2", shortTitle: "Penelitian", jenis: "Utama", linkBukti: null },
      ],
      logs: [
        {
          id: "l1",
          tanggal: "2026-12-18",
          rhk_id: "r1",
          nama_aktivitas: "Mengajar",
          dokumen_pendukung: [],
        },
      ],
      tersimpan: {},
      jumlahMenungguRhk: 1,
    });

    const tertunda = susunPentingTertunda({
      kesiapan,
      hariKerjaKosongMingguIni: 2,
      tanggalKosongTerakhir: "2026-12-19",
    });

    expect(tertunda.length).toBeGreaterThanOrEqual(5);
    expect(tertunda[0].kategori).toBe("tenggat");
    expect(tertunda[0].urgensi).toBe("kritis");
    for (let i = 1; i < tertunda.length; i++) {
      expect(tertunda[i - 1].skorUrgensi).toBeGreaterThanOrEqual(tertunda[i].skorUrgensi);
    }
    expect(tertunda.some((t) => t.id === "hari-kosong-minggu-ini" && t.tautan.includes("2026-12-19"))).toBe(true);
  });

  it("aturan kanonik: RHK bertanda nonaktif yang memiliki log kerja tetap dianggap aktif", () => {
    const kesiapan = hitungKesiapanPeriode({
      periode: "TW4",
      tahun: 2026,
      hariIni: "2026-12-20",
      rhk: [{ id: "r1", code: "U-1", shortTitle: "Pengajaran", jenis: "Utama", linkBukti: null }],
      logs: [
        {
          id: "l1",
          tanggal: "2026-12-10",
          rhk_id: "r1",
          nama_aktivitas: "Mengajar",
          dokumen_pendukung: [],
        },
      ],
      tersimpan: {},
      nonaktif: [{ rhk_id: "r1", periode: "TW4", alasan: "Cuti" }],
      jumlahMenungguRhk: 0,
    });

    expect(kesiapan.rhkNonaktif).toBe(0);
    expect(kesiapan.daftarRhk[0]?.nonaktif).toBe(false);
    expect(kesiapan.daftarRhk[0]?.siap).toBe(false);
  });

  it("mengembalikan persenSiap 0 saat belum ada RHK (REAUDIT-28)", () => {
    const kosong = hitungKesiapanPeriode({
      periode: "TW1",
      tahun: 2026,
      hariIni: "2026-03-10",
      rhk: [],
      logs: [],
      tersimpan: {},
    });
    expect(kosong.totalRhk).toBe(0);
    expect(kosong.persenSiap).toBe(0);
  });
});
