import { describe, expect, it } from "vitest";
import { hitungKesiapanPeriode, periodeKesiapanAcuan } from "@/lib/kesiapan";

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
