import { describe, expect, it } from "vitest";
import {
  HEADER_TEMPLATE_CSV,
  adaDuplikat,
  barisKeMentah,
  buatTemplateCsvImpor,
  keEntri,
  siapSimpan,
  tebakPemetaan,
  uraiAngka,
  uraiBukti,
  uraiCsv,
  uraiTanggal,
} from "../impor-log";
import type { RhkPilihan } from "../petakan-log";

const RHK: RhkPilihan[] = [
  { id: "a", code: "U-1", title: "Terlaksananya perkuliahan mata kuliah sesuai RPS", short_title: "Pengajaran", default_satuan: "Pertemuan" },
  { id: "c", code: "T-1", title: "Terselenggaranya rapat koordinasi program studi", short_title: "Rapat prodi", default_satuan: "Kegiatan" },
];
const PER_TAHUN = { 2026: RHK };

describe("uraiCsv", () => {
  it("format ekspor aplikasi: BOM, koma, kutip, CRLF, penetral formula", () => {
    const csv = '﻿Tanggal,RHK,Aktivitas,Deskripsi,Kuantitas,Satuan,Bukti\r\n"2026-11-03","U-1 - Pengajaran","Mengajar ""Statistika""","\'-materi regresi","2","Pertemuan","BAP; https://drive.google.com/drive/folders/x"\r\n';
    const b = uraiCsv(csv);
    expect(b).toHaveLength(2);
    expect(b[1]).toEqual(["2026-11-03", "U-1 - Pengajaran", 'Mengajar "Statistika"', "-materi regresi", "2", "Pertemuan", "BAP; https://drive.google.com/drive/folders/x"]);
  });
  it("titik koma dari Excel lokal Indonesia dan baris kosong dibuang", () => {
    expect(uraiCsv("Tanggal;Kegiatan\n03/11/2026;Rapat;\n\n")).toEqual([["Tanggal", "Kegiatan"], ["03/11/2026", "Rapat", ""]]);
  });
  it("baris baru di dalam kutip tetap satu sel", () => {
    expect(uraiCsv('a,b\n"x\ny",z')).toEqual([["a", "b"], ["x\ny", "z"]]);
  });
});

describe("tebakPemetaan", () => {
  it("judul ekspor aplikasi dan sinonim", () => {
    expect(tebakPemetaan(["Tanggal", "RHK", "Aktivitas", "Deskripsi", "Kuantitas", "Satuan", "Bukti"])).toEqual({
      tanggal: 0, rhk: 1, aktivitas: 2, deskripsi: 3, kuantitas: 4, satuan: 5, bukti: 6,
    });
    expect(tebakPemetaan(["Tgl", "Nama Kegiatan", "Jumlah", "Dokumen Pendukung"])).toMatchObject({
      tanggal: 0, aktivitas: 1, kuantitas: 2, bukti: 3, rhk: -1, deskripsi: -1,
    });
  });
});

describe("nilai", () => {
  it("tanggal", () => {
    expect(uraiTanggal("2026-11-03")).toBe("2026-11-03");
    expect(uraiTanggal("03/11/2026")).toBe("2026-11-03");
    expect(uraiTanggal("3-11-2026")).toBe("2026-11-03");
    expect(uraiTanggal("Senin, 3 November 2026")).toBe("2026-11-03");
    expect(uraiTanggal("3 Agt 2026")).toBe("2026-08-03");
    expect(uraiTanggal("31/02/2026")).toBeNull();
    expect(uraiTanggal("besok")).toBeNull();
  });
  it("angka", () => {
    expect(uraiAngka("1,5")).toBe(1.5);
    expect(uraiAngka("2")).toBe(2);
    expect(uraiAngka("1.000")).toBe(1000);
    expect(uraiAngka("")).toBeNull();
    expect(uraiAngka("dua")).toBeNull();
  });
  it("bukti: folder Drive dibuang, tautan https disimpan", () => {
    expect(uraiBukti("BAP; Presensi; https://drive.google.com/drive/folders/x; https://drive.google.com/file/d/1")).toEqual({
      dokumen: ["BAP", "Presensi"],
      tautan: "https://drive.google.com/file/d/1",
    });
  });
});

describe("keEntri", () => {
  const p = tebakPemetaan(["Tanggal", "RHK", "Aktivitas", "Deskripsi", "Kuantitas", "Satuan", "Bukti"]);
  const entri = (b: string[]) => keEntri(barisKeMentah(b, p), 2, PER_TAHUN);

  it("kode RHK dipakai bila ada di Rencana tahun itu", () => {
    const e = entri(["2026-11-03", "T-1 - Rapat prodi", "Mengajar", "Deskripsi panjang", "1", "Kegiatan", "BAP"]);
    expect(e).toMatchObject({ tanggal: "2026-11-03", rhkId: "c", asalRhk: "kode", masalah: [] });
    expect(siapSimpan(e, PER_TAHUN)).toBe(true);
  });
  it("tanpa kode → tebakan kata; kode asing → masalah", () => {
    expect(entri(["2026-11-03", "", "Mengajar perkuliahan mata kuliah", "Perkuliahan sesuai RPS", "", "", ""])).toMatchObject({ rhkId: "a", asalRhk: "tebakan" });
    const asing = entri(["2026-11-03", "U-9", "Upacara", "", "", "", ""]);
    expect(asing.rhkId).toBeNull();
    expect(asing.masalah[0]).toContain("U-9");
    expect(siapSimpan(asing, PER_TAHUN)).toBe(false);
  });
  it("tahun tanpa Rencana SKP → menunggu RHK dan tetap bisa disimpan", () => {
    const e = entri(["2027-01-04", "U-1", "Mengajar", "", "", "", ""]);
    expect(e.rhkId).toBeNull();
    expect(e.masalah).toEqual([]);
    expect(siapSimpan(e, PER_TAHUN)).toBe(true);
  });
  it("tanggal salah, aktivitas kosong, dan hari libur tidak disimpan", () => {
    expect(siapSimpan(entri(["kemarin", "U-1", "Mengajar", "", "", "", ""]), PER_TAHUN)).toBe(false);
    expect(siapSimpan(entri(["2026-11-03", "U-1", "", "", "", "", ""]), PER_TAHUN)).toBe(false);
    expect(siapSimpan(entri(["2026-12-25", "Hari Libur", "Natal", "", "", "", ""]), PER_TAHUN)).toBe(false);
  });
  it("deskripsi kosong memakai aktivitas", () => {
    expect(entri(["2026-11-03", "U-1", "Mengajar Statistika", "", "", "", ""]).deskripsi).toBe("Mengajar Statistika");
  });
});

describe("adaDuplikat", () => {
  const ada = [{ tanggal: "2026-11-03", nama_aktivitas: "Mengajar Statistika kelas B" }];
  it("tanggal sama dan nama mirip", () => {
    expect(adaDuplikat({ tanggal: "2026-11-03", namaAktivitas: "mengajar statistika kelas B" }, ada)).toBe(true);
    expect(adaDuplikat({ tanggal: "2026-11-03", namaAktivitas: "Mengajar Statistika kelas B (pertemuan 5)" }, ada)).toBe(true);
    expect(adaDuplikat({ tanggal: "2026-11-03", namaAktivitas: "Membimbing skripsi Andi" }, ada)).toBe(false);
    expect(adaDuplikat({ tanggal: "2026-11-04", namaAktivitas: "Mengajar Statistika kelas B" }, ada)).toBe(false);
    expect(adaDuplikat({ tanggal: "2026-11-03", namaAktivitas: "Rapat prodi" }, ada)).toBe(false);
  });

  it("membedakan aktivitas pada tanggal sama bila keduanya punya kata pembeda unik", () => {
    const daftar = [{ tanggal: "2026-03-31", nama_aktivitas: "Verifikasi berkas keanggotaan organisasi profesi GATENSI" }];
    expect(
      adaDuplikat({ tanggal: "2026-03-31", namaAktivitas: "Verifikasi berkas keanggotaan organisasi profesi HATHI" }, daftar),
    ).toBe(false);
    expect(
      adaDuplikat({ tanggal: "2026-03-31", namaAktivitas: "Verifikasi berkas keanggotaan organisasi profesi PAKKI" }, daftar),
    ).toBe(false);
    expect(
      adaDuplikat({ tanggal: "2026-03-31", namaAktivitas: "Verifikasi berkas keanggotaan organisasi profesi GATENSI" }, daftar),
    ).toBe(true);
  });

  it("membedakan kode kelas atau pertemuan pendek pada tanggal yang sama", () => {
    const daftar = [
      {
        tanggal: "2026-09-08",
        nama_aktivitas: "Melaksanakan perkuliahan tatap muka mata kuliah Pemrograman Komputer (Kelas A) (Pertemuan ke-5)",
      },
      {
        tanggal: "2026-09-01",
        nama_aktivitas: "Melaksanakan perkuliahan tatap muka mata kuliah Pemrograman Komputer (Kelas A) (Pertemuan ke-4)",
      },
    ];
    expect(
      adaDuplikat(
        {
          tanggal: "2026-09-08",
          namaAktivitas: "Melaksanakan perkuliahan tatap muka mata kuliah Pemrograman Komputer (Kelas D) (Pertemuan ke-5)",
        },
        daftar,
      ),
    ).toBe(false);
    expect(
      adaDuplikat(
        {
          tanggal: "2026-09-01",
          namaAktivitas: "Melaksanakan perkuliahan tatap muka mata kuliah Pemrograman Komputer (Kelas A) (Pertemuan ke-5)",
        },
        daftar,
      ),
    ).toBe(false);
    expect(
      adaDuplikat(
        { tanggal: "2026-09-10", namaAktivitas: "Mengajar Statistika kelas C" },
        [{ tanggal: "2026-09-10", nama_aktivitas: "Mengajar Statistika kelas B" }],
      ),
    ).toBe(false);
  });
});

describe("buatTemplateCsvImpor", () => {
  it("menghasilkan CSV UTF-8 BOM dengan 7 kolom standar dan lolos round-trip impor", () => {
    const csv = buatTemplateCsvImpor({ tahun: 2026, rhk: RHK });
    expect(csv.startsWith("\uFEFF")).toBe(true);

    const tabel = uraiCsv(csv);
    expect(tabel[0]).toEqual([...HEADER_TEMPLATE_CSV]);
    expect(tabel).toHaveLength(3);

    const p = tebakPemetaan(tabel[0]);
    expect(p).toEqual({
      tanggal: 0,
      rhk: 1,
      aktivitas: 2,
      deskripsi: 3,
      kuantitas: 4,
      satuan: 5,
      bukti: 6,
    });

    const entriPertama = keEntri(barisKeMentah(tabel[1], p), 1, PER_TAHUN);
    const entriKedua = keEntri(barisKeMentah(tabel[2], p), 2, PER_TAHUN);

    expect(entriPertama).toMatchObject({
      tanggal: "2026-01-05",
      rhkId: "a",
      asalRhk: "kode",
      satuan: "Pertemuan",
      dokumenPendukung: ["Notula Rapat"],
      linkBukti: "https://drive.google.com/file/d/contoh-berkas-bukti",
      masalah: [],
    });
    expect(entriKedua).toMatchObject({
      tanggal: "2026-01-06",
      rhkId: "c",
      asalRhk: "kode",
      satuan: "Kegiatan",
      dokumenPendukung: ["Daftar Hadir"],
      linkBukti: null,
      masalah: [],
    });
    expect(siapSimpan(entriPertama, PER_TAHUN)).toBe(true);
    expect(siapSimpan(entriKedua, PER_TAHUN)).toBe(true);
  });

  it("memakai kode fallback U-1 dan T-1 ketika RHK aktif belum tersedia", () => {
    const tabel = uraiCsv(buatTemplateCsvImpor({ tahun: 2027 }));
    expect(tabel[1]?.[0]).toBe("2027-01-05");
    expect(tabel[1]?.[1]).toBe("U-1");
    expect(tabel[2]?.[1]).toBe("T-1");
  });

  it("menebak delimiter meski baris pertama kosong, mendukung spasi sebelum kutip, konversi ISO UTC ke WIB, dan bulan Inggris", () => {
    const tabel = uraiCsv('\nTanggal;Aktivitas\n2026-12-01; "Rapat; Evaluasi"');
    expect(tabel[0]).toEqual(["Tanggal", "Aktivitas"]);
    expect(tabel[1]).toEqual(["2026-12-01", "Rapat; Evaluasi"]);

    expect(uraiTanggal("2026-12-01T20:30:00Z")).toBe("2026-12-02");
    expect(uraiTanggal("2026-12-25T9:30:00+07:00")).toBe("2026-12-25");
    expect(uraiTanggal("2026-12-25T8:30:00-10:00")).toBe("2026-12-26");
    expect(uraiTanggal("2026-12-25T1:30:00+09:00")).toBe("2026-12-24");
    expect(uraiTanggal("2026-12-25T20:30:00Z")).toBe("2026-12-26");
    expect(uraiTanggal("2026-12-25T20:30:00+07:00")).toBe("2026-12-25");
    expect(uraiTanggal("2026-12-25T09:30:00")).toBe("2026-12-25");
    expect(uraiTanggal("2026-12-25T23:30:00+02:00")).toBe("2026-12-26");
    expect(uraiTanggal("15 May 2026")).toBe("2026-05-15");
    expect(uraiTanggal("10 Aug 2026")).toBe("2026-08-10");
    expect(uraiTanggal("5 Oct 2026")).toBe("2026-10-05");
    expect(uraiTanggal("20 Dec 2026")).toBe("2026-12-20");
  });
});
