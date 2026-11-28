import { describe, expect, it } from "vitest";
import { kategoriAktivitas, rapikanAlasan, susunPohon, type LogPohon, type RhkPohon } from "../pohon";

const rhk = (id: string, code: string, penugasan: string[]): RhkPohon => ({
  id, code, jenis: "Utama", short_title: code, title: code, target_deskripsi: null,
  default_satuan: "Sesi", penugasan_dari: penugasan, link_bukti: null,
});
const log = (id: string, rhk_id: string, tanggal: string, nama: string, kuantitas: number | null = null, is_holiday = false): LogPohon => ({
  id, rhk_id, tanggal, nama_aktivitas: nama, deskripsi: "deskripsi kegiatan", kuantitas, satuan: null,
  dokumen_pendukung: [], link_bukti: null, is_holiday,
});

describe("susunPohon", () => {
  const pohon = susunPohon({
    rhk: [rhk("a", "U-1", ["Ketua Jurusan"]), rhk("b", "U-4", ["Ketua Jurusan"]), rhk("c", "T-1", ["Dekan"]), rhk("d", "U-9", [])],
    logs: [
      log("1", "a", "2026-01-05", "Mengajar Statistika (kelas A)", 2),
      log("2", "a", "2026-01-12", "Mengajar Statistika (kelas B)"),
      log("3", "a", "2026-02-02", "Menyusun RPS"),
      log("4", "a", "2026-12-01", "Mengajar terjadwal"), // setelah hari ini
      log("5", "c", "2026-04-10", "Panitia seminar"),
    ],
    nonaktif: [{ rhk_id: "b", periode: "TW1", alasan: "Belum ada penugasan PA" }],
    hariIni: "2026-05-15",
    tahun: 2026,
  });

  it("mengelompokkan per pemberi penugasan, berurutan seperti RHK", () => {
    expect(pohon.map((p) => p.nama)).toEqual(["Ketua Jurusan", "Dekan", "Tanpa pemberi penugasan"]);
    expect(pohon[0].rhk.map((r) => r.code)).toEqual(["U-1", "U-4"]);
  });

  it("menghitung log dan volume per TW, mengabaikan log terjadwal", () => {
    const u1 = pohon[0].rhk[0];
    expect(u1.totalLog).toBe(3);
    expect(u1.satuan).toBe("Sesi");
    expect(u1.tw[0].volume).toBe(4); // 2 + 1 + 1
    expect(u1.tw[0].kelompok.map((k) => k.kunci)).toEqual(["2026-01 • Mengajar Statistika", "2026-02 • Menyusun RPS"]);
    expect(u1.tw[0].kelompok[0].logs).toHaveLength(2);
  });

  it("status TW: tercapai, nonaktif (beserta alasan), belum, mendatang", () => {
    const u1 = pohon[0].rhk[0];
    const u4 = pohon[0].rhk[1];
    expect(u1.tw.map((t) => t.status)).toEqual(["tercapai", "belum", "mendatang", "mendatang"]);
    expect(u4.tw[0]).toMatchObject({ status: "nonaktif", alasan: "Belum ada penugasan PA" });
  });

  it("log mengalahkan tanda nonaktif", () => {
    const p = susunPohon({
      rhk: [rhk("a", "U-1", [])],
      logs: [log("1", "a", "2026-01-05", "Mengajar")],
      nonaktif: [{ rhk_id: "a", periode: "TW1", alasan: "x y z" }],
      hariIni: "2026-05-15",
      tahun: 2026,
    });
    expect(p[0].rhk[0].tw[0].status).toBe("tercapai");
  });
});

describe("pembantu", () => {
  it("kategoriAktivitas membuang keterangan dalam kurung", () => {
    expect(kategoriAktivitas("Mengajar Statistika (kelas B)")).toBe("Mengajar Statistika");
    expect(kategoriAktivitas("(x)")).toBe("(x)");
  });
  it("rapikanAlasan", () => {
    expect(rapikanAlasan("  Belum   ada PA ")).toBe("Belum ada PA");
    expect(rapikanAlasan("ab")).toBeNull();
    expect(rapikanAlasan("x".repeat(301))).toBeNull();
    expect(rapikanAlasan(5)).toBeNull();
  });
});
