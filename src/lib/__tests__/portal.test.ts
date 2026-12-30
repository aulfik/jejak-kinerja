import { describe, expect, it } from "vitest";
import {
  adalahHurufBesarSemua,
  BATAS_KARAKTER_PORTAL_BKN,
  kinerjaHarianAktif,
  normalisasiUrlBkn,
  periksaFormatBidangPortal,
  periksaFormatBkn,
  periksaFormatLogPortal,
} from "../portal";

describe("adalahHurufBesarSemua", () => {
  it("mengabaikan singkatan pendek dan URL tetapi mendeteksi kalimat huruf kapital semua", () => {
    expect(adalahHurufBesarSemua("SKS")).toBe(false);
    expect(adalahHurufBesarSemua("BAP RPS")).toBe(false);
    expect(adalahHurufBesarSemua("https://DRIVE.GOOGLE.COM/ABC/XYZ")).toBe(false);
    expect(adalahHurufBesarSemua("MENGAJAR MATA KULIAH KALKULUS")).toBe(true);
    expect(adalahHurufBesarSemua("PENYUSUNAN DOKUMEN AKREDITASI PRODI S1")).toBe(true);
    expect(adalahHurufBesarSemua("Mengajar mata kuliah Kalkulus dan RPS")).toBe(false);
  });
});

describe("periksaFormatBidangPortal", () => {
  it("menandai bidang wajib kosong dan teks melebihi batas panjang portal sebagai kritis", () => {
    const kosong = periksaFormatBidangPortal("  ", {
      jenis: "aktivitas",
      wajib: true,
      labelBidang: "Aktivitas",
    });
    expect(kosong.sesuai).toBe(false);
    expect(kosong.jumlahKritis).toBe(1);
    expect(kosong.peringatan[0].kode).toBe("wajib_kosong");

    const panjang = periksaFormatBidangPortal("a".repeat(260), {
      jenis: "aktivitas",
      wajib: true,
      labelBidang: "Aktivitas",
    });
    expect(panjang.jumlahKritis).toBe(1);
    expect(panjang.peringatan[0].kode).toBe("melebihi_panjang");
  });

  it("mendeteksi ALL CAPS dan karakter khusus berisiko serta menerima tanda baca normal", () => {
    const caps = periksaFormatBidangPortal("RAPAT EVALUASI KURIKULUM PRODI", {
      jenis: "aktivitas",
      wajib: true,
    });
    expect(caps.peringatan.some((p) => p.kode === "huruf_besar_semua")).toBe(true);

    const khusus = periksaFormatBidangPortal("Rapat prodi 📋 <b>penting</b> ⚠\u200B", {
      jenis: "deskripsi",
    });
    expect(khusus.peringatan.some((p) => p.kode === "karakter_khusus")).toBe(true);

    const normal = periksaFormatBidangPortal(
      "Mengajar Kalkulus (2 SKS) — pertemuan 1-14; presensi & BAP 100%.",
      { jenis: "deskripsi", wajib: true },
    );
    expect(normal.sesuai).toBe(true);
  });

  it("memvalidasi format tanggal YYYY-MM-DD dan kuantitas numerik positif", () => {
    expect(periksaFormatBidangPortal("16-12-2026", { jenis: "tanggal", wajib: true }).peringatan[0].kode).toBe(
      "format_tidak_sesuai",
    );
    expect(periksaFormatBidangPortal("2026-12-16", { jenis: "tanggal", wajib: true }).sesuai).toBe(true);
    expect(periksaFormatBidangPortal("0", { jenis: "kuantitas", wajib: true }).peringatan[0].kode).toBe(
      "format_tidak_sesuai",
    );
    expect(periksaFormatBidangPortal("2", { jenis: "kuantitas", wajib: true }).sesuai).toBe(true);
  });
});

describe("periksaFormatLogPortal", () => {
  it("menandai log lengkap sesuai dan log menunggu RHK atau ALL CAPS bermasalah", () => {
    const bersih = periksaFormatLogPortal({
      tanggal: "2026-12-16",
      nama_aktivitas: "Mengajar Kalkulus Lanjut",
      deskripsi: "Perkuliahan tatap muka bersama mahasiswa kelas A.",
      rhk_id: "rhk-1",
      kuantitas: 2,
      satuan: "SKS",
      bukti: "BAP.pdf; https://drive.google.com/drive/folders/abc",
    });
    expect(bersih.sesuai).toBe(true);

    const bermasalah = periksaFormatLogPortal({
      tanggal: "2026-12-16",
      nama_aktivitas: "MENGAJAR MATA KULIAH KALKULUS LANJUT",
      deskripsi: "Perkuliahan selesai 📌",
      rhk_id: null,
      menunggu_rhk: true,
      kuantitas: 2,
      satuan: "SKS",
    });
    expect(bermasalah.sesuai).toBe(false);
    expect(bermasalah.peringatan.some((p) => p.kode === "huruf_besar_semua")).toBe(true);
    expect(bermasalah.peringatan.some((p) => p.kode === "karakter_khusus")).toBe(true);
    expect(bermasalah.peringatan.some((p) => p.bidang === "RHK")).toBe(true);
  });
});

describe("normalisasiUrlBkn", () => {
  it("menambah awalan https:// untuk domain valid dan mempertahankan URL https/http", () => {
    expect(normalisasiUrlBkn("drive.google.com/file/d/abc")).toEqual({
      ok: true,
      url: "https://drive.google.com/file/d/abc",
      dilengkapi: true,
    });
    expect(normalisasiUrlBkn("https://drive.google.com/drive/folders/abc")).toEqual({
      ok: true,
      url: "https://drive.google.com/drive/folders/abc",
      dilengkapi: false,
    });
  });

  it("menolak skema non-http(s), string kosong, dan URL melebihi 600 karakter", () => {
    expect(normalisasiUrlBkn("").ok).toBe(false);
    expect(normalisasiUrlBkn("javascript:alert(1)").ok).toBe(false);
    expect(normalisasiUrlBkn("ftp://contoh.go.id/file.pdf").ok).toBe(false);
    expect(normalisasiUrlBkn("https://contoh.go.id/" + "a".repeat(590)).ok).toBe(false);
  });
});

describe("periksaFormatBkn", () => {
  it("menegakkan batas realisasi 45 karakter dan memberi peringatan bila memuat kata 'berdasarkan'", () => {
    expect(BATAS_KARAKTER_PORTAL_BKN.realisasi).toBe(45);
    const valid = periksaFormatBkn({
      pendekatan: "Kuantitatif",
      realisasi: "14 laporan bulanan",
      sumberData: "Laporan SIMPEG dan rekap presensi",
      namaBuktiDukung: "Rekap Laporan Bulanan",
      urlBuktiDukung: "drive.google.com/file/d/123",
      wajibRealisasi: true,
      wajibBuktiDukung: true,
    });
    expect(valid.sesuai).toBe(true);

    const panjang = periksaFormatBkn({
      realisasi: "a".repeat(46),
      wajibRealisasi: true,
    });
    expect(panjang.jumlahKritis).toBe(1);
    expect(panjang.peringatan[0].kode).toBe("melebihi_panjang");

    const duplikat = periksaFormatBkn({
      realisasi: "14 laporan berdasarkan SIMPEG",
    });
    expect(duplikat.peringatan.some((p) => p.bidang === "Realisasi")).toBe(true);
  });

  it("tidak mewajibkan targetTeks dan perspektif untuk SKP Kualitatif", () => {
    const kualitatif = periksaFormatBkn({
      pendekatan: "Kualitatif",
      rencanaAksi: "Menyusun dokumen evaluasi layanan",
      targetTeks: null,
      perspektif: null,
    });
    expect(kualitatif.sesuai).toBe(true);
  });

  it("menandai baris baru pada realisasi serta batas 255 pada sumberData dan rencanaAksi", () => {
    const barisBaru = periksaFormatBkn({
      realisasi: "10 laporan\nbulanan",
    });
    expect(barisBaru.peringatan.some((p) => p.bidang === "Realisasi" && p.kode === "format_tidak_sesuai")).toBe(true);

    const sumberPanjang = periksaFormatBkn({
      sumberData: "s".repeat(256),
    });
    expect(sumberPanjang.jumlahKritis).toBe(1);
    expect(sumberPanjang.peringatan[0].bidang).toBe("Sumber Data");

    const raPanjang = periksaFormatBkn({
      rencanaAksi: "r".repeat(256),
    });
    expect(raPanjang.jumlahKritis).toBe(1);
    expect(raPanjang.peringatan[0].bidang).toBe("Rencana Aksi");
  });
});

describe("kinerjaHarianAktif", () => {
  it("mengembalikan true hanya untuk nilai aktif isKinerjaHarian", () => {
    expect(kinerjaHarianAktif({ isKinerjaHarian: "1" })).toBe(true);
    expect(kinerjaHarianAktif({ isKinerjaHarian: 1 })).toBe(true);
    expect(kinerjaHarianAktif({ isKinerjaHarian: true })).toBe(true);
    expect(kinerjaHarianAktif({ isKinerjaHarian: "0" })).toBe(false);
    expect(kinerjaHarianAktif({})).toBe(false);
    expect(kinerjaHarianAktif(null)).toBe(false);
    expect(kinerjaHarianAktif(undefined)).toBe(false);
    expect(kinerjaHarianAktif({ lain: "1" })).toBe(false);
  });
});
