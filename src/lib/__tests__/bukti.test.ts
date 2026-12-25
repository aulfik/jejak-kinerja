import { describe, expect, it } from "vitest";
import {
  adalahBuktiAktivitasLemah,
  adalahTautan,
  buktiTerverifikasiDiLog,
  ekstrakBuktiTercatat,
  rapikanFolder,
  tautanBukti,
  tautanHttpsAman,
  teksBukti,
} from "../bukti";

const RHK = "https://drive.google.com/drive/folders/rhk";
const UTAMA = "https://drive.google.com/drive/folders/utama";

describe("tautanBukti", () => {
  it("mendahulukan tautan milik log", () => {
    expect(tautanBukti({ link_bukti: "https://x.test/a" }, RHK, UTAMA)).toEqual({ tautan: "https://x.test/a", sumber: "log" });
    expect(tautanBukti({ dokumen_pendukung: ["Presensi", "https://x.test/b"] }, RHK, UTAMA)).toEqual({ tautan: "https://x.test/b", sumber: "log" });
  });
  it("jatuh ke folder RHK lalu folder utama", () => {
    expect(tautanBukti({ dokumen_pendukung: ["Presensi"] }, RHK, UTAMA)?.sumber).toBe("rhk");
    expect(tautanBukti({}, null, UTAMA)?.sumber).toBe("utama");
    expect(tautanBukti({}, "", "")).toBeNull();
  });
  it("log libur tidak memakai folder cadangan", () => {
    expect(tautanBukti({ is_holiday: true }, RHK, UTAMA)).toBeNull();
  });
});

describe("teksBukti", () => {
  it("menggabungkan nama dokumen dan tautan cadangan", () => {
    expect(teksBukti({ dokumen_pendukung: ["Presensi kuliah"] }, RHK, UTAMA)).toBe(`Presensi kuliah; ${RHK}`);
  });
  it("tidak menggandakan tautan yang sudah ada di dokumen", () => {
    expect(teksBukti({ dokumen_pendukung: ["https://x.test/b"] }, RHK, UTAMA)).toBe("https://x.test/b");
  });
  it("kosong bila tidak ada apa pun", () => {
    expect(teksBukti({}, null, null)).toBe("");
  });
});

describe("adalahTautan", () => {
  it("hanya http/https", () => {
    expect(adalahTautan("https://a")).toBe(true);
    expect(adalahTautan("Presensi")).toBe(false);
    expect(adalahTautan(null)).toBe(false);
  });
});

describe("tautanHttpsAman (REAUDIT-30)", () => {
  it("hanya menerima URL https valid dan menolak skema berbahaya atau http", () => {
    expect(tautanHttpsAman("https://drive.google.com/drive/folders/abc")).toBe(
      "https://drive.google.com/drive/folders/abc",
    );
    expect(tautanHttpsAman("http://drive.google.com/x")).toBeNull();
    expect(tautanHttpsAman("javascript:alert(1)")).toBeNull();
    expect(tautanHttpsAman("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(tautanHttpsAman(null)).toBeNull();
  });
});

describe("rapikanFolder", () => {
  it("kosong menjadi null", () => {
    expect(rapikanFolder("  ")).toEqual({ ok: true, nilai: null });
    expect(rapikanFolder(null)).toEqual({ ok: true, nilai: null });
  });
  it("menerima https dan menolak lainnya", () => {
    expect(rapikanFolder(" https://drive.google.com/x ")).toEqual({ ok: true, nilai: "https://drive.google.com/x" });
    expect(rapikanFolder("http://drive.google.com/x").ok).toBe(false);
    expect(rapikanFolder("javascript:alert(1)").ok).toBe(false);
    expect(rapikanFolder("folder saya").ok).toBe(false);
    expect(rapikanFolder(`https://a.test/${"x".repeat(500)}`).ok).toBe(false);
  });
});

describe("ekstrakBuktiTercatat", () => {
  it("mengumpulkan dokumen, tautan log, dan menghitung log tanpa bukti (abaikan hari libur)", () => {
    const hasil = ekstrakBuktiTercatat(
      [
        { dokumen_pendukung: ["BAP-1.pdf", "https://drive.google.com/file1"] },
        { dokumen_pendukung: ["bap-1.pdf", "Presensi Kuliah"], link_bukti: "https://drive.google.com/file2" },
        { dokumen_pendukung: [] },
        { is_holiday: true, dokumen_pendukung: [] },
      ],
      null,
      null,
    );
    expect(hasil.dokumen).toEqual(["BAP-1.pdf", "Presensi Kuliah"]);
    expect(hasil.tautanLog).toEqual(["https://drive.google.com/file1", "https://drive.google.com/file2"]);
    expect(hasil.punyaTautan).toBe(true);
    expect(hasil.jumlahLogKerja).toBe(3);
    expect(hasil.jumlahLogDenganBukti).toBe(2);
    expect(hasil.jumlahLogTanpaBukti).toBe(1);
  });
});

describe("buktiTerverifikasiDiLog", () => {
  it("mencocokkan nama dokumen dengan normalisasi ekstensi dan kata signifikan", () => {
    expect(buktiTerverifikasiDiLog("BAP Kuliah", ["bap-kuliah.pdf", "Presensi.xlsx"])).toBe(true);
    expect(buktiTerverifikasiDiLog("SK Penugasan", ["SK Dekan Nomor 12"])).toBe(true);
    expect(buktiTerverifikasiDiLog("Sertifikat Narasumber", ["Notula Rapat"])).toBe(false);
  });
});

describe("adalahBuktiAktivitasLemah", () => {
  it("menandai bukti aktivitas lemah dan mempertahankan bukti hasil otentik", () => {
    expect(adalahBuktiAktivitasLemah("Foto kegiatan")).toBe(true);
    expect(adalahBuktiAktivitasLemah("Undangan rapat")).toBe(true);
    expect(adalahBuktiAktivitasLemah("Laporan dan foto kegiatan")).toBe(false);
    expect(adalahBuktiAktivitasLemah("BAP Perkuliahan")).toBe(false);
  });
});
