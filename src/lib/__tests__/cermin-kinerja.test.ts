import { describe, expect, it } from "vitest";
import { hitungCerminKinerja } from "../cermin-kinerja";

describe("hitungCerminKinerja", () => {
  it("mengklasifikasikan sibuk_belum_berdampak, seimbang, utama_kurang_energi, dan nonaktif serta menghitung sorotan utama", () => {
    const hasil = hitungCerminKinerja({
      periode: "TW4",
      tahun: 2026,
      hariIni: "2026-12-17",
      rhk: [
        { id: "r1", code: "U-1", shortTitle: "Pengajaran Sarjana", jenis: "Utama" },
        { id: "r2", code: "U-2", shortTitle: "Penelitian Dosen", jenis: "Utama" },
        { id: "r3", code: "T-1", shortTitle: "Panitia Wisuda", jenis: "Tambahan" },
        { id: "r4", code: "U-3", shortTitle: "Pengabdian Masyarakat", jenis: "Utama" },
      ],
      logs: [
        {
          id: "l1",
          tanggal: "2026-12-14",
          rhk_id: "r1",
          nama_aktivitas: "Mengajar Kalkulus",
          dokumen_pendukung: [],
        },
        {
          id: "l2",
          tanggal: "2026-12-15",
          rhk_id: "r1",
          nama_aktivitas: "Mengajar Aljabar",
          dokumen_pendukung: [],
        },
        {
          id: "l3",
          tanggal: "2026-12-16",
          rhk_id: "r1",
          nama_aktivitas: "Ujian Tengah Semester",
          dokumen_pendukung: ["BAP-UTS.pdf"],
        },
        {
          id: "l4",
          tanggal: "2026-11-10",
          rhk_id: "r3",
          nama_aktivitas: "Rapat Panitia",
          dokumen_pendukung: ["SK-Panitia.pdf"],
          diinput_portal_at: "2026-11-11T09:00:00Z",
        },
      ],
      tersimpan: {
        r3: "Berperan sebagai sekretaris panitia; Sumber data: SK-Panitia.pdf;",
      },
      nonaktif: [{ rhk_id: "r4", periode: "TW4", alasan: "Tidak ada penugasan semester ini" }],
      kreditAiPeriode: 35,
      jumlahPanggilanAi: 4,
    });

    expect(hasil.totalLogPeriode).toBe(4);
    expect(hasil.totalLogMingguIni).toBe(3);
    expect(hasil.kreditAiPeriode).toBe(35);
    expect(hasil.jumlahPanggilanAi).toBe(4);
    expect(hasil.jumlahSibukBelumBerdampak).toBe(1);
    expect(hasil.jumlahSeimbang).toBe(1);
    expect(hasil.jumlahUtamaKurangEnergi).toBe(1);

    const u1 = hasil.daftarRhk.find((r) => r.code === "U-1");
    expect(u1?.status).toBe("sibuk_belum_berdampak");
    expect(u1?.porsiEnergiPersen).toBe(75);
    expect(u1?.jumlahLogMingguIni).toBe(3);
    expect(u1?.jumlahHariAktif).toBe(3);

    const t1 = hasil.daftarRhk.find((r) => r.code === "T-1");
    expect(t1?.status).toBe("seimbang");
    expect(t1?.skorDampak).toBe(100);

    const u2 = hasil.daftarRhk.find((r) => r.code === "U-2");
    expect(u2?.status).toBe("utama_kurang_energi");

    const u3 = hasil.daftarRhk.find((r) => r.code === "U-3");
    expect(u3?.status).toBe("belum_aktif");
    expect(u3?.nonaktif).toBe(true);

    expect(hasil.sorotanUtama).toContain("U-1 (Pengajaran Sarjana) menyerap 75% energi kerja");
  });

  it("aturan kanonik: RHK bertanda nonaktif yang memiliki log kerja tidak dianggap nonaktif", () => {
    const hasil = hitungCerminKinerja({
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
    });

    expect(hasil.daftarRhk[0]?.nonaktif).toBe(false);
    expect(hasil.daftarRhk[0]?.status).not.toBe("belum_aktif");
    expect(hasil.daftarRhk[0]?.skorDampak).toBeLessThan(100);
  });
});
