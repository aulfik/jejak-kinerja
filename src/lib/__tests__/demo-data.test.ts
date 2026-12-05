import { describe, expect, it } from "vitest";
import {
  HARI_INI_DEMO,
  TAHUN_DEMO,
  buatDatasetDemo,
  simulasikanCatatDemo,
  simulasikanRealisasiDemo,
} from "@/lib/demo-data";

describe("demo-data", () => {
  it("menghasilkan dataset fiktif lengkap untuk peran ASN dan Dosen", () => {
    for (const peran of ["asn", "dosen"] as const) {
      const ds = buatDatasetDemo(peran);
      expect(ds.profil.peran).toBe(peran);
      expect(ds.profil.nama.length).toBeGreaterThan(3);
      expect(ds.rhk.filter((r) => r.jenis === "Utama")).toHaveLength(4);
      expect(ds.rhk.filter((r) => r.jenis === "Tambahan")).toHaveLength(2);

      expect(ds.logs.length).toBeGreaterThanOrEqual(16);
      expect(ds.logs.some((l) => l.is_holiday)).toBe(true);
      expect(ds.logs.some((l) => l.menunggu_rhk)).toBe(true);
      expect(ds.logs.some((l) => Boolean(l.diinput_portal_at))).toBe(true);

      const periodeAda = new Set(ds.realisasi.map((r) => r.periode));
      expect(periodeAda.has("TW1")).toBe(true);
      expect(periodeAda.has("TW2")).toBe(true);
      expect(periodeAda.has("TW3")).toBe(true);
      expect(ds.ingatan.length).toBeGreaterThanOrEqual(3);
      expect(ds.contohCerita.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("mensimulasikan perintah ingat: tanpa memotong kredit", () => {
    const ds = buatDatasetDemo("asn");
    const hasil = simulasikanCatatDemo("asn", "ingat: rapat rutin memakai notula resmi", ds.rhk, HARI_INI_DEMO);
    expect(hasil.jenis).toBe("ingat");
    if (hasil.jenis === "ingat") {
      expect(hasil.fakta).toBe("rapat rutin memakai notula resmi");
      expect(hasil.perkiraanKredit).toBe(0);
    }
  });

  it("mensimulasikan contoh cerita siap klik dan cerita bebas ke RHK yang relevan", () => {
    const dsDosen = buatDatasetDemo("dosen");
    const contoh = dsDosen.contohCerita[0];
    const hasilContoh = simulasikanCatatDemo("dosen", contoh.cerita, dsDosen.rhk, HARI_INI_DEMO);
    expect(hasilContoh.jenis).toBe("draf");
    if (hasilContoh.jenis === "draf") {
      expect(hasilContoh.entri.length).toBe(contoh.entri.length);
      expect(hasilContoh.perkiraanKredit).toBeGreaterThan(0);
    }

    const hasilBebas = simulasikanCatatDemo(
      "dosen",
      "Menulis 2 naskah artikel penelitian untuk jurnal nasional",
      dsDosen.rhk,
      HARI_INI_DEMO,
    );
    expect(hasilBebas.jenis).toBe("draf");
    if (hasilBebas.jenis === "draf") {
      expect(hasilBebas.entri[0].rhkCode).toBe("U-2");
      expect(hasilBebas.entri[0].kuantitas).toBe(2);
    }
  });

  it("mensimulasikan realisasi TW4 dari log nyata dan mengembalikan 0 kredit bila RHK tanpa log", () => {
    const ds = buatDatasetDemo("asn");
    const rhkBerLog = ds.rhk.find((r) => r.code === "U-1")!;
    const hasilAda = simulasikanRealisasiDemo(rhkBerLog, ds.logs, "TW4", TAHUN_DEMO);
    expect(hasilAda.jumlahLog).toBeGreaterThan(0);
    expect(hasilAda.teks).toContain("TW4");
    expect(hasilAda.perkiraanKredit).toBeGreaterThan(0);

    const rhkKosong = ds.rhk.find((r) => r.code === "T-2")!;
    const hasilKosong = simulasikanRealisasiDemo(rhkKosong, ds.logs, "TW4", TAHUN_DEMO);
    expect(hasilKosong.jumlahLog).toBe(0);
    expect(hasilKosong.teks).toBe("");
    expect(hasilKosong.perkiraanKredit).toBe(0);
  });
});
