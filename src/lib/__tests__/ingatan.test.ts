import { describe, expect, it } from "vitest";
import {
  BATAS_BLOK,
  deteksiIngatanPerluDitinjau,
  ingatanKeMarkdown,
  perintahIngat,
  saringUsulan,
  susunBlokIngatan,
  usulkanPembaruanKodeIngatan,
  type Ingatan,
} from "@/lib/ingatan";
import { susunUsulanKoreksi, type PasanganKoreksi } from "@/lib/koreksi";

const butir = (isi: string, lain: Partial<Ingatan> = {}): Ingatan => ({
  id: isi, jenis: "pengguna", isi, sumber: "manual", skill: null, aktif: true, updated_at: "2026-11-09T00:00:00Z", ...lain,
});

describe("susunBlokIngatan", () => {
  it("mengelompokkan per jenis, melewati yang nonaktif dan skill lain", () => {
    const blok = susunBlokIngatan(
      [
        butir("Mengajar Statistika kelas B"),
        butir("Rapat prodi dicatat di U-5", { jenis: "pelajaran" }),
        butir("#rhk|U-3|U-5", { aktif: false, jenis: "pelajaran" }),
        butir("Khusus realisasi", { skill: "realisasi-periode" }),
      ],
      "log-harian",
    );
    expect(blok).toBe(
      "<ingatan>\nTentang pengguna:\n- Mengajar Statistika kelas B\nKebiasaan dan koreksi sebelumnya:\n- Rapat prodi dicatat di U-5\n</ingatan>",
    );
  });

  it("kosong bila tidak ada ingatan, dan tidak melewati batas total", () => {
    expect(susunBlokIngatan([], "log-harian")).toBe("");
    const banyak = Array.from({ length: 30 }, (_, i) => butir(`Butir ke-${i} `.padEnd(100, "x")));
    expect(susunBlokIngatan(banyak, null).length).toBeLessThan(BATAS_BLOK + 80);
  });

  it("melewati ingatan yang sudah melewati berlaku_sampai saat hariIni diberikan", () => {
    const blok = susunBlokIngatan(
      [
        butir("Tetap aktif", { berlaku_sampai: "2027-01-10" }),
        butir("Sudah lewat", { berlaku_sampai: "2026-12-31" }),
        butir("Tanpa batas"),
      ],
      "log-harian",
      "2027-01-05",
    );
    expect(blok).toContain("Tetap aktif");
    expect(blok).toContain("Tanpa batas");
    expect(blok).not.toContain("Sudah lewat");
  });

  it("mendeteksi ingatan perlu ditinjau (kedaluwarsa, kode RHK, semester, tahun lama) dan menghormati batasTinjauAt", () => {
    const daftar: Ingatan[] = [
      butir("Rapat prodi dicatat di U-5", { updated_at: "2026-11-10T00:00:00Z" }),
      butir("Mengajar Statistika semester ganjil 2026", { updated_at: "2026-11-10T00:00:00Z" }),
      butir("Fakta TA lalu", { berlaku_sampai: "2026-12-31", updated_at: "2027-01-03T00:00:00Z" }),
      butir("Sudah ditinjau untuk U-1", { updated_at: "2027-01-02T00:00:00Z" }),
      butir("Nonaktif U-5", { aktif: false, updated_at: "2026-11-10T00:00:00Z" }),
      butir("#rhk|U-1|U-2", { updated_at: "2026-11-10T00:00:00Z" }),
    ];

    const hasil = deteksiIngatanPerluDitinjau(daftar, {
      tahunBaru: 2027,
      hariIni: "2027-01-05",
      batasTinjauAt: "2027-01-01T00:00:00Z",
    });

    expect(hasil.map((h) => h.ingatan.isi)).toEqual([
      "Fakta TA lalu",
      "Mengajar Statistika semester ganjil 2026",
      "Rapat prodi dicatat di U-5",
    ]);
    expect(hasil[0].alasan).toEqual(["kedaluwarsa"]);
    expect(hasil[1].alasan).toEqual(["semester", "tahun_lama"]);
    expect(hasil[2].alasan).toEqual(["kode_rhk"]);

    // Saat cekKonten false, hanya butir kedaluwarsa yang disorot.
    const hanyaKedaluwarsa = deteksiIngatanPerluDitinjau(daftar, {
      tahunBaru: 2026,
      hariIni: "2027-01-05",
      cekKonten: false,
    });
    expect(hanyaKedaluwarsa.map((h) => h.ingatan.isi)).toEqual(["Fakta TA lalu"]);

    expect(ingatanKeMarkdown([butir("Berbatas", { berlaku_sampai: "2027-06-30" })])).toContain(
      "_(berlaku s.d. 2027-06-30)_",
    );
  });
});

describe("perintahIngat dan saringUsulan", () => {
  it("mengenali perintah ingat", () => {
    expect(perintahIngat("ingat: saya mengajar Statistika kelas A")).toBe("saya mengajar Statistika kelas A");
    expect(perintahIngat("Tolong ingat bahwa SK tim akreditasi nomor 15/2026")).toBe("SK tim akreditasi nomor 15/2026");
    expect(perintahIngat("Ingat, rapat prodi masuk U-5")).toBe("rapat prodi masuk U-5");
    expect(perintahIngat("Ingatkan saya rapat besok")).toBeNull();
    expect(perintahIngat("tadi mengajar")).toBeNull();
  });

  it("membuang usulan yang sudah ada atau kosong", () => {
    expect(
      saringUsulan(
        [
          { jenis: "pengguna", isi: "Mengajar Statistika kelas B." },
          { jenis: "pengguna", isi: "mengajar statistika kelas b" },
          { jenis: "pelajaran", isi: " " },
          { jenis: "pelajaran", isi: "Rapat prodi di U-5" },
        ],
        [{ isi: "Rapat prodi di U-5" }],
      ),
    ).toEqual([{ jenis: "pengguna", isi: "Mengajar Statistika kelas B." }]);
  });
});

describe("susunUsulanKoreksi", () => {
  const p = (dari: string, ke: string, nama: string, lain: Partial<PasanganKoreksi["log"]> = {}): PasanganKoreksi => ({
    draf: { rhkCode: dari, satuan: "Kegiatan", dokumenPendukung: [], namaAktivitas: nama },
    log: { rhkCode: ke, satuan: "Kegiatan", dokumenPendukung: [], namaAktivitas: nama, ...lain },
  });

  it("mengusulkan pola yang berulang minimal dua kali", () => {
    const u = susunUsulanKoreksi(
      [p("U-3", "U-5", "Rapat prodi 1"), p("U-3", "U-5", "Rapat prodi 2"), p("U-1", "U-2", "Sekali saja")],
      [],
    );
    expect(u).toEqual([
      { kunci: "rhk|U-3|U-5", jumlah: 2, isi: 'Kegiatan seperti "Rapat prodi 1" dan "Rapat prodi 2" dicatat di U-5, bukan U-3.' },
    ]);
  });

  it("mengenali satuan dan bukti yang selalu ditambahkan, dan menghormati penanda tolak", () => {
    const pasangan = [
      p("U-1", "U-1", "Kuliah 1", { satuan: "Pertemuan", dokumenPendukung: ["Presensi"] }),
      p("U-1", "U-1", "Kuliah 2", { satuan: "Pertemuan", dokumenPendukung: ["Presensi"] }),
    ];
    const u = susunUsulanKoreksi(pasangan, []);
    expect(u.map((x) => x.isi)).toEqual(['Satuan log untuk U-1 biasanya "Pertemuan".', 'Bukti untuk U-1 biasanya "Presensi".']);
    expect(susunUsulanKoreksi(pasangan, ["#satuan|U-1|pertemuan"]).map((x) => x.kunci)).toEqual(["bukti|U-1|presensi"]);
  });
});

import { niatUbahLog } from "@/lib/niat-chat";
import { susunPengingat } from "@/lib/pengingat";

describe("niatUbahLog", () => {
  it("mengenali permintaan mengubah log, bukan cerita kegiatan", () => {
    expect(niatUbahLog("ubah log rapat prodi kemarin ke U-5")).toBe(true);
    expect(niatUbahLog("Tolong hapus log tanggal 3")).toBe(true);
    expect(niatUbahLog("perbaiki deskripsi log mengajar minggu ini")).toBe(true);
    expect(niatUbahLog("Tadi memperbaiki modul praktikum, log ini untuk U-1")).toBe(false);
    expect(niatUbahLog("perbaiki jalan desa saat pengabdian bersama mahasiswa, ada log book")).toBe(false);
  });
});

describe("susunPengingat", () => {
  const dasar = { mulaiPeriode: "2026-01-01", tahun: 2026, libur: [], realisasiAda: new Set<string>(), jumlahRhk: 3 };
  it("menghitung hari kerja kosong dan tenggat triwulan", () => {
    // Senin 2026-12-21; 14 hari ke belakang = 7–20 Des: 10 hari kerja, satu sudah ada log.
    const p = susunPengingat({ ...dasar, hariIni: "2026-12-21", logs: [{ tanggal: "2026-12-18", is_holiday: false }] });
    expect(p[0].jenis).toBe("log");
    expect(p[0].pesan).toMatch(/^9 hari kerja/);
    expect(p[0].tautan).toBe("/catat?tanggal=2026-12-17");
    expect(p.find((x) => x.jenis === "realisasi")?.pesan).toMatch(/^TW4 berakhir/);
  });
  it("mengingatkan triwulan yang sudah lewat tanpa realisasi, kecuali sudah ada", () => {
    const logs = Array.from({ length: 14 }, (_, i) => ({ tanggal: `2026-10-${String(i + 1).padStart(2, "0")}`, is_holiday: false }));
    const p = susunPengingat({ ...dasar, hariIni: "2026-10-15", logs });
    expect(p.map((x) => x.pesan)).toEqual(["TW3 sudah berakhir (Rabu, 30 September 2026), realisasinya belum disusun."]);
    expect(susunPengingat({ ...dasar, hariIni: "2026-10-15", logs, realisasiAda: new Set(["TW3"]) })).toEqual([]);
  });
});

describe("usulkanPembaruanKodeIngatan", () => {
  it("memetakan kode RHK yang bergeser lintas tahun berdasarkan kemiripan judul", () => {
    const lama = [
      { code: "U-1", title: "Melaksanakan perkuliahan dan bimbingan akademik", short_title: "Pembelajaran" },
      { code: "U-5", title: "Menghadiri rapat koordinasi program studi dan jurusan", short_title: "Rapat Prodi" },
    ];
    const baru = [
      { code: "U-1", title: "Melaksanakan perkuliahan dan bimbingan akademik", short_title: "Pembelajaran" },
      { code: "U-3", title: "Menghadiri rapat koordinasi program studi dan jurusan", short_title: "Rapat Prodi" },
    ];
    const ingatan = [
      butir("Rapat prodi dicatat di U-5", { id: "i-5", jenis: "pelajaran" }),
      butir("Mengajar Statistika di U-1", { id: "i-1", jenis: "pengguna" }),
    ];

    const saran = usulkanPembaruanKodeIngatan(ingatan, lama, baru);
    expect(saran).toEqual([
      {
        ingatanId: "i-5",
        kodeLama: "U-5",
        kodeBaru: "U-3",
        judulBaru: "Rapat Prodi",
        isiBaru: "Rapat prodi dicatat di U-3",
      },
    ]);
  });
});
