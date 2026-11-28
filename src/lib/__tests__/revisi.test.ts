import { describe, expect, it } from "vitest";
import { gabungRevisiRencana, kekuranganRhk, nomorKode } from "../rencana";
import { balasanTanpaPerubahan, buangIdInternal, susunUsulanLog, type LogTersimpan, type UsulanModel } from "../usulan-log";

type R = { code: string; jenis: "Utama" | "Tambahan"; title: string };

const orangKosong = { nama: null, nip: null, pangkatGol: null, jabatan: null, unitKerja: null };

function draf(rhk: R[], hitungan = { rhkUtamaDiDokumen: 8, rhkTambahanDiDokumen: 0 }) {
  return {
    tahun: null as number | null,
    periode: null,
    instansi: null,
    periodeEvaluasi: null as "bulanan" | "triwulanan" | null,
    pegawai: { ...orangKosong, nama: "Dosen A" },
    pejabatPenilai: { ...orangKosong },
    rhk,
    hitungan,
    peringatan: [
      { rhkCode: "U-1", pesan: "cek target U-1" },
      { rhkCode: null, pesan: "umum" },
    ],
  };
}

function revisi(over: Partial<Parameters<typeof gabungRevisiRencana<R, ReturnType<typeof draf>>>[1]> = {}) {
  return {
    rhkBaru: [] as R[],
    hapusRhk: [] as string[],
    identitas: {
      tahun: null,
      periode: null,
      instansi: null,
      periodeEvaluasi: null,
      pegawai: { ...orangKosong },
      pejabatPenilai: { ...orangKosong },
    },
    hitungan: { rhkUtamaDiDokumen: null, rhkTambahanDiDokumen: null },
    peringatan: [],
    ...over,
  };
}

describe("nomorKode", () => {
  it("mengambil nomor dari berbagai bentuk kode buatan model", () => {
    expect(nomorKode("U-5")).toBe(5);
    expect(nomorKode("UTAMA12")).toBe(12);
    expect(nomorKode("A.3")).toBe(3);
    expect(nomorKode("Utama")).toBeNull();
  });
});

describe("gabungRevisiRencana", () => {
  const awal = draf([{ code: "U-1", jenis: "Utama", title: "AEE" }]);

  it("menambah RHK yang kurang sesuai nomor dokumen tanpa menomori ulang", () => {
    const { draf: d, ditambah } = gabungRevisiRencana(
      awal,
      revisi({
        rhkBaru: [
          { code: "UTAMA5", jenis: "Utama", title: "Publikasi" },
          { code: "U-2", jenis: "Utama", title: "Lulusan" },
        ],
        peringatan: [{ rhkCode: "UTAMA5", pesan: "nomor 5 dipasangkan dari urutan" }],
      }),
    );
    expect(d.rhk.map((r) => r.code)).toEqual(["U-1", "U-2", "U-5"]);
    expect(ditambah).toEqual(["U-5", "U-2"]);
    expect(d.peringatan).toContainEqual({ rhkCode: "U-5", pesan: "nomor 5 dipasangkan dari urutan" });
  });

  it("mengganti RHK berkode sama dan membuang peringatan lamanya", () => {
    const { draf: d, diganti } = gabungRevisiRencana(
      awal,
      revisi({ rhkBaru: [{ code: "U-1", jenis: "Utama", title: "AEE baru" }] }),
    );
    expect(diganti).toEqual(["U-1"]);
    expect(d.rhk[0].title).toBe("AEE baru");
    expect(d.peringatan).toEqual([{ rhkCode: null, pesan: "umum" }]);
  });

  it("menghapus RHK dan hanya menimpa identitas yang diisi", () => {
    const dua = draf([
      { code: "U-1", jenis: "Utama", title: "AEE" },
      { code: "T-1", jenis: "Tambahan", title: "Panitia" },
    ]);
    const { draf: d, dihapus } = gabungRevisiRencana(
      dua,
      revisi({
        hapusRhk: ["T-1"],
        identitas: {
          tahun: 2026,
          periode: null,
          instansi: null,
          periodeEvaluasi: "triwulanan",
          pegawai: { ...orangKosong, nip: "1985" },
          pejabatPenilai: { ...orangKosong },
        },
      }),
    );
    expect(dihapus).toEqual(["T-1"]);
    expect(d.rhk.map((r) => r.code)).toEqual(["U-1"]);
    expect(d.tahun).toBe(2026);
    expect(d.periodeEvaluasi).toBe("triwulanan");
    expect(d.pegawai).toMatchObject({ nama: "Dosen A", nip: "1985" });
  });

  it("menaruh RHK tanpa nomor di akhir kelompoknya", () => {
    const { draf: d } = gabungRevisiRencana(
      awal,
      revisi({ rhkBaru: [{ code: "Tambahan", jenis: "Tambahan", title: "Tugas X" }] }),
    );
    expect(d.rhk.map((r) => r.code)).toEqual(["U-1", "T-1"]);
  });
});

describe("kekuranganRhk", () => {
  it("menghitung RHK yang belum tersusun", () => {
    expect(kekuranganRhk(draf([{ code: "U-1", jenis: "Utama", title: "" }]))).toEqual({ utama: 7, tambahan: 0 });
    expect(
      kekuranganRhk(draf([{ code: "U-1", jenis: "Utama", title: "" }], { rhkUtamaDiDokumen: 1, rhkTambahanDiDokumen: 0 })),
    ).toBeNull();
  });
});

describe("susunUsulanLog", () => {
  const rhk = [
    { id: "r1", code: "U-1" },
    { id: "r5", code: "U-5" },
  ];
  const logs: LogTersimpan[] = [
    {
      id: "log-1",
      tanggal: "2026-11-03",
      rhk_id: "r1",
      nama_aktivitas: "Rapat prodi",
      deskripsi: "Mengikuti rapat prodi.",
      kuantitas: 1,
      satuan: "Kegiatan",
      dokumen_pendukung: [],
      is_holiday: false,
    },
  ];
  const dasar: UsulanModel = {
    logId: "log-1",
    aksi: "ubah",
    alasan: "rapat prodi masuk U-5",
    tanggal: null,
    rhkCode: null,
    namaAktivitas: null,
    deskripsi: null,
    kuantitas: null,
    satuan: null,
    dokumenPendukung: null,
  };

  it("memetakan kode RHK dan hanya menandai field yang berubah", () => {
    const { usulan } = susunUsulanLog([{ ...dasar, rhkCode: "u-5", dokumenPendukung: ["Notula"] }], logs, rhk);
    expect(usulan).toHaveLength(1);
    expect(usulan[0].sesudah).toMatchObject({ rhkId: "r5", rhkCode: "U-5", dokumenPendukung: ["Notula"] });
    expect(usulan[0].berubah).toEqual(["rhkCode", "dokumenPendukung"]);
  });

  it("menolak log atau RHK di luar data pengguna dan membuang usulan tanpa perubahan", () => {
    const { usulan, ditolak } = susunUsulanLog(
      [
        { ...dasar, logId: "log-asing", deskripsi: "Deskripsi baru yang cukup panjang." },
        { ...dasar, rhkCode: "T-9" },
        { ...dasar, logId: "log-1", deskripsi: "pendek" },
      ],
      logs,
      rhk,
    );
    expect(usulan).toEqual([]);
    expect(ditolak).toHaveLength(2);
  });

  it("memberi balasan pengganti bila semua usulan sama dengan isi tersimpan", () => {
    const { usulan, tanpaPerubahan } = susunUsulanLog([{ ...dasar, satuan: "Kegiatan" }], logs, rhk);
    expect(usulan).toEqual([]);
    expect(tanpaPerubahan).toEqual(["Rapat prodi"]);
    expect(balasanTanpaPerubahan(usulan.length, tanpaPerubahan)).toContain('"Rapat prodi"');
    expect(balasanTanpaPerubahan(1, tanpaPerubahan)).toBeNull();
    expect(balasanTanpaPerubahan(0, [])).toBeNull();
  });

  it("meneruskan usulan hapus tanpa isi sesudah", () => {
    const { usulan } = susunUsulanLog([{ ...dasar, aksi: "hapus" }], logs, rhk);
    expect(usulan[0]).toMatchObject({ aksi: "hapus", sesudah: null });
  });

  it("menolak pemasangan RHK tahun aktif ke log tahun lain dan tetap menampilkan kode asal lintas tahun", () => {
    const logsLintas: LogTersimpan[] = [
      { ...logs[0], id: "log-2025", tanggal: "2025-12-29", rhk_id: "r-lama" },
    ];
    const semuaRhk = [{ id: "r-lama", code: "U-9" }, ...rhk];
    const { usulan: ditolakUsulan, ditolak } = susunUsulanLog(
      [{ ...dasar, logId: "log-2025", rhkCode: "U-5" }],
      logsLintas,
      rhk,
      { tahunAktif: 2026, semuaRhk },
    );
    expect(ditolakUsulan).toEqual([]);
    expect(ditolak).toHaveLength(1);

    const { usulan: ubahTeks } = susunUsulanLog(
      [{ ...dasar, logId: "log-2025", namaAktivitas: "Rapat prodi akhir tahun" }],
      logsLintas,
      rhk,
      { tahunAktif: 2026, semuaRhk },
    );
    expect(ubahTeks[0].sebelum.rhkCode).toBe("U-9");
  });
});

describe("buangIdInternal", () => {
  it("membuang id log dari balasan", () => {
    expect(
      buangIdInternal("Saya duga yang Anda maksud log Statistika Kelas B hari ini (pertemuan ke-5, id bc23da01). Cek dulu, ya."),
    ).toBe("Saya duga yang Anda maksud log Statistika Kelas B hari ini (pertemuan ke-5). Cek dulu, ya.");
    expect(buangIdInternal("Log 900cc5af-5682-4c52-badf-93f93d629a14 saya ubah.")).toBe("Log saya ubah.");
    expect(buangIdInternal("Log rapat (id: 900cc5af) dihapus.")).toBe("Log rapat dihapus.");
  });
  it("tidak menyentuh teks biasa", () => {
    const t = "Rapat prodi 12 November, idealnya dicatat di U-5. Kode decade123 tetap.";
    expect(buangIdInternal(t)).toBe(t);
  });
});
