import { describe, expect, it } from "vitest";
import { saringPemetaan, tebakRhk, type LogMenunggu, type RhkPilihan } from "../petakan-log";

const RHK: RhkPilihan[] = [
  { id: "a", code: "U-1", title: "Terlaksananya perkuliahan mata kuliah sesuai RPS", short_title: "Pengajaran", default_satuan: "Pertemuan" },
  { id: "b", code: "U-2", title: "Terbitnya artikel penelitian pada jurnal bereputasi", short_title: "Penelitian", default_satuan: "Artikel" },
  { id: "c", code: "T-1", title: "Terselenggaranya rapat koordinasi program studi", short_title: "Rapat prodi", default_satuan: "Kegiatan" },
];

const log = (nama: string, deskripsi = "", satuan: string | null = null): LogMenunggu => ({
  id: "l1",
  tanggal: "2027-01-05",
  nama_aktivitas: nama,
  deskripsi,
  kuantitas: 1,
  satuan,
});

describe("tebakRhk", () => {
  it("memilih RHK dengan kata bersama terbanyak", () => {
    expect(tebakRhk(log("Mengajar perkuliahan Pengantar Statistika", "Perkuliahan sesuai RPS pertemuan 1"), RHK)).toBe("a");
    expect(tebakRhk(log("Rapat koordinasi program studi"), RHK)).toBe("c");
  });

  it("ragu atau tanpa kecocokan → null", () => {
    expect(tebakRhk(log("Menghadiri upacara"), RHK)).toBeNull();
    expect(tebakRhk(log("Penelitian"), RHK)).toBeNull();
  });
});

describe("saringPemetaan", () => {
  const logs = [{ id: "l1" }, { id: "l2" }, { id: "l3" }];

  it("kode dipetakan ke id, tanpa membedakan huruf dan spasi", () => {
    const h = saringPemetaan(
      [
        { logId: "l1", rhkCode: " u-1 ", alasan: "Perkuliahan." },
        { logId: "l2", rhkCode: null, alasan: "Tidak ada yang cocok." },
      ],
      logs,
      RHK,
    );
    expect(h).toEqual({
      l1: { rhkId: "a", alasan: "Perkuliahan." },
      l2: { rhkId: null, alasan: "Tidak ada yang cocok." },
    });
  });

  it("log asing dan duplikat dibuang; kode asing jadi kosong", () => {
    const h = saringPemetaan(
      [
        { logId: "zz", rhkCode: "U-1", alasan: "x" },
        { logId: "l3", rhkCode: "U-9", alasan: "x" },
        { logId: "l3", rhkCode: "U-1", alasan: "y" },
      ],
      logs,
      RHK,
    );
    expect(Object.keys(h)).toEqual(["l3"]);
    expect(h.l3.rhkId).toBeNull();
    expect(h.l3.alasan).toContain("tidak ada");
  });
});
