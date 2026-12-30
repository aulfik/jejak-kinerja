// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from "vitest";

type Lib = {
  normal: (s: string) => string;
  cocokkanOpsiRhk: (
    o: { value: string; text: string; group?: string }[],
    r: { code: string; title: string; indikator: string[] },
    ingatan?: string,
    targetIndikator?: string,
  ) => { value: string; cara: string } | null;
  cocokkanRhkRealisasi: (j: string, r: { code: string; title: string }[]) => { code: string } | null;
  cocokkanRhkDariTeks: (t: string, r: { id: string; code: string; title: string; indikator: string[] }[], g?: string) => { id: string; code: string } | null;
  samaAktivitas: (a: string, b: string) => boolean;
  indeksBerikutnya: (l: { diinputPortalAt: string | null }[], dari: number, arah: number, lewati: boolean) => number;
  indeksAwal: (l: { diinputPortalAt: string | null }[]) => number;
  indeksUntukTanggal: (l: { tanggal: string; diinputPortalAt: string | null }[], tgl: string) => number;
  logPadaTanggal: <T extends { tanggal: string }>(l: T[], tgl: string) => { log: T; idx: number }[];
  indeksBerikutnyaSetelahTandai: (l: { tanggal: string; diinputPortalAt: string | null }[], dari: number) => number;
  teksKeHtml: (s: string) => string;
  htmlKeTeks: (h: string) => string;
  normalisasiTanggal: (s: string) => string | null;
  twDari: (t: string) => string;
  adalahHalamanEvaluasi: (p: string, teksHalaman?: string) => boolean;
  tabDariHalaman: (p: string, teksHalaman?: string) => string | null;
  twDariHalaman: (p: string, teksHalaman?: string) => string | null;
  kandidatUrlDetailRealisasi: (arg: {
    origin: string;
    pathname: string;
    hasilKerjaId: string;
    sumberFn?: string;
  }) => string[];
  bandingkanLog: (
    logJk: Record<string, unknown>,
    formPortal: Record<string, unknown>,
    daftarRhk: { id: string; code: string; title: string; indikator: string[] }[],
  ) => { field: string; label: string; portal: string; jk: string }[];
  saringEventKalender: (
    events: { id?: string; name?: string; description?: string; date?: string; type?: string }[],
    logsJk: { id: string; tanggal: string; namaAktivitas: string }[],
    opsi?: { bulan?: string },
  ) => { portalId: string | null; tanggal: string; namaAktivitas: string; deskripsi: string; isHoliday: boolean; sudahAda: boolean; duplikatId: string | null }[];
  ekstrakRhkDanRealisasiDariBaris: (
    rows: { cells: { text: string; liTexts?: string[]; links?: string[]; onclick?: string }[] }[],
  ) => {
    code: string;
    jenis: string;
    title: string;
    penugasanDari: string[];
    indikator: string[];
    realisasiText: string;
    linkBukti: string | null;
    hasilKerjaId: string | null;
    aksiRealisasi: string | null;
  }[];
  statusSinkronLog: (arg: {
    logsTw: { diinputPortalAt: string | null; tanggal: string; namaAktivitas: string }[];
    logRingkasTahun?: { tanggal: string; namaAktivitas: string }[];
    calendarEvents: { id?: string; name?: string; description?: string; date?: string; type?: string }[];
    tw: string;
    tahun: number;
  }) => { adaPortal: boolean; sinkron: boolean; totalDb: number; sudahDiPortalDb: number; belumDiPortalDb: number; totalPortalTw: number; adaDiDbPortal: number; belumDiDbPortal: number };
  statusSinkronRealisasi: (arg: {
    portalItems: { code: string; title: string; realisasiText: string; linkBukti?: string | null; hasilKerjaId?: string | null }[];
    daftarRhk: { id: string; code: string; title: string }[];
    realisasiDb: { rhkId: string; teks: string; tautanBukti?: string | null }[];
  }) => {
    items: {
      portalCode: string | null;
      portalTitle: string;
      hasilKerjaId: string | null;
      aksiRealisasi: string | null;
      rhkId: string | null;
      rhkCode: string | null;
      teksPortal: string;
      teksDb: string;
      linkPortal: string;
      linkDb: string;
      bedaLink: boolean;
      status: string;
    }[];
    ringkas: { sesuai: number; beda: number; hanyaPortal: number; hanyaDb: number; sinkron: boolean };
  };
  rincianBandingLog: (
    logJk: Record<string, unknown> | null,
    formPortal: Record<string, unknown> | null,
    daftarRhk: { id: string; code: string; shortTitle?: string; title: string; indikator: string[] }[],
  ) => { field: string; label: string; osdm: string; jk: string; osdmKosong: boolean; jkKosong: boolean; berbeda: boolean }[];
  idLogKerjaDariEvent: (id: string) => string | null;
  indikasiTerpotongKalender: (teks: string) => boolean;
  pendekatanDariHalaman: (pathname: string, teksTabel?: string) => "Kualitatif" | "Kuantitatif";
  ekstrakIdentitasDariBaris: (
    rows: { cells: { text: string }[] }[],
  ) => {
    pegawai: { nama: string | null; nip: null; pangkatGol: string | null; jabatan: string | null; unitKerja: string | null } | null;
    pejabatPenilai: { nama: string | null; nip: null; pangkatGol: string | null; jabatan: string | null; unitKerja: string | null } | null;
  };
  ekstrakRencanaDariBaris: (
    rows: { cells: { text: string; liTexts?: string[] }[] }[],
  ) => {
    pendekatan: "Kualitatif" | "Kuantitatif";
    rhk: {
      code: string;
      jenis: "Utama" | "Tambahan";
      title: string;
      shortTitle: string;
      penugasanDari: string[];
      rhkPimpinan: string | null;
      indikator: string[];
      indikatorTerstruktur: { teks: string; aspek: string[]; targetTeks: string | null }[];
      targetDeskripsi: string;
    }[];
  };
  ekstrakPerilakuDariBaris: (
    rows: { cells: { text: string; headText?: string; liTexts?: string[] }[] }[],
  ) => { aspek: string; butir: string[]; ekspektasiKhusus: string }[];
  ekstrakLampiranDariBaris: (
    rows: { cells: { text: string }[] }[],
  ) => { dukunganSumberDaya: string[]; skemaPertanggungjawaban: string[]; konsekuensi: string[] };
  statusSinkronRencana: (arg: {
    portalRencana: {
      rhk: {
        code: string;
        jenis: "Utama" | "Tambahan";
        title: string;
        shortTitle?: string;
        penugasanDari?: string[];
        rhkPimpinan?: string | null;
        indikator: string[];
        indikatorTerstruktur?: { teks: string; aspek: string[]; targetTeks: string | null }[];
        targetDeskripsi?: string;
      }[];
      pegawai?: Record<string, unknown> | null;
      pejabatPenilai?: Record<string, unknown> | null;
      perilaku?: { aspek: string; butir: string[]; ekspektasiKhusus: string }[];
      lampiran?: { dukunganSumberDaya: string[]; skemaPertanggungjawaban: string[]; konsekuensi: string[] };
    };
    rencanaDb: {
      rhk: { id: string; code: string; jenis?: string; title: string; shortTitle?: string; indikator: string[]; penugasanDari?: string[] }[];
      dokumen?: Record<string, unknown> | null;
    } | null;
  }) => {
    items: {
      portalCode: string | null;
      portalTitle: string;
      rhkId: string | null;
      rhkCode: string | null;
      indikatorPortal: string[];
      indikatorDb: string[];
      indikatorBaru: string[];
      indikatorHanyaDb: string[];
      bedaJudul: boolean;
      bedaJenis: boolean;
      status: string;
    }[];
    metadata: { field: string; label: string; osdm: string; jk: string; berbeda: boolean }[];
    ringkas: { sesuai: number; beda: number; hanyaPortal: number; hanyaDb: number; bedaMetadata: number; sinkron: boolean };
  };
  ringkasSinkronDropdownRhk: (
    dropdownRhk: { code: string; jenis: string; title: string; indikator: string[] }[],
    daftarRhk: { id: string; code: string; title: string; indikator: string[] }[],
  ) => {
    totalDropdown: number;
    rhkBaru: number;
    rhkKurangOutput: number;
    totalOutputBaru: number;
    kandidatGabung: { code: string; jenis: string; title: string; indikator: string[]; alasan: string }[];
  };
  adalahHurufBesarSemua: (teks: string) => boolean;
  periksaFormatTeksPortal: (
    nilai: string | null | undefined,
    opsi?: { jenis?: string; wajib?: boolean; batasMaks?: number; labelBidang?: string },
  ) => {
    sesuai: boolean;
    peringatan: { kode: string; tingkat: string; bidang?: string; pesan: string }[];
    jumlahKritis: number;
    jumlahPeringatan: number;
  };
  periksaFormatLogPortal: (log: {
    tanggal?: string | null;
    namaAktivitas?: string | null;
    deskripsi?: string | null;
    rhkId?: string | null;
    menungguRhk?: boolean;
    indikatorTeks?: string | null;
    kuantitas?: number | null;
    satuan?: string | null;
    tautanBukti?: string | null;
    isHoliday?: boolean;
  }) => {
    sesuai: boolean;
    peringatan: { kode: string; tingkat: string; bidang?: string; pesan: string }[];
    jumlahKritis: number;
    jumlahPeringatan: number;
  };
  periodeDariTeksBkn: (teks: string) => string | null;
  parseBannerTenggat: (teks: string) => { tanggal: string } | null;
  parseTabelEviden: (html: string) => {
    urutan: number;
    rhk: string;
    indikator: string;
    realisasi: string;
    sumberData: string;
    buktiDukung: { nama: string; url: string }[];
    feedback: string;
  }[];
  cocokkanBarisBkn: (daftarJudul: string[], judulJk: string, ke?: number) => { indeks: number; cara: string } | null;
  potongKe: (teks: string, maks: number) => string;
  periodeDariSegmenKinerjaHarian: (segmen: string | null | undefined, teksHalaman?: string) => string | null;
  cocokkanRencanaAksiUntukLog: (
    daftarRencanaAksi: { id: string; rhkId: string; periode?: string; deskripsi: string }[],
    log: { rhkId?: string | null },
    periode?: string | null,
  ) => { id: string; rhkId: string; periode?: string; deskripsi: string } | null;
  teksKegiatanHarian: (log: { deskripsi?: string | null; namaAktivitas?: string | null }) => string;
  realisasiBulatPositif: (kuantitas: unknown) => string | null;
};
let L: Lib;
beforeAll(async () => {
  await import("../../../ekstensi/src/lib.js");
  L = (globalThis as unknown as { JKLib: Lib }).JKLib;
});

const OPSI = [
  { value: "", text: "- Silakan Pilih -" },
  { value: "kualitatif_1", text: "Persentase perkuliahan yang terlaksana sesuai RPS target terlaksana 100%" },
  { value: "kualitatif_2", text: "Jadwal dengan target terlaksana 100% atau minimal sesuai ketentuan akademik" },
  { value: "kualitatif_3", text: "Jumlah artikel ilmiah yang dipublikasikan pada jurnal nasional" },
];
const U1 = { code: "U-1", title: "Terlaksananya pembelajaran", indikator: ["Persentase perkuliahan yang terlaksana sesuai RPS  target terlaksana 100%", "Jadwal dengan target terlaksana 100% atau minimal sesuai ketentuan akademik"] };

describe("cocokkanOpsiRhk", () => {
  it("indikator pertama yang cocok persis (abaikan spasi/tanda baca/huruf besar)", () => {
    expect(L.cocokkanOpsiRhk(OPSI, U1)).toEqual({ value: "kualitatif_1", cara: "persis" });
  });
  it("pilihan yang diingat menang bila masih ada di dropdown", () => {
    expect(L.cocokkanOpsiRhk(OPSI, U1, "kualitatif_2")).toEqual({ value: "kualitatif_2", cara: "ingatan" });
    expect(L.cocokkanOpsiRhk(OPSI, U1, "kualitatif_hilang")?.cara).toBe("persis");
  });
  it("teks sedikit berbeda → paling mirip", () => {
    const r = { code: "U-2", title: "x", indikator: ["Jumlah artikel ilmiah dipublikasikan di jurnal nasional"] };
    expect(L.cocokkanOpsiRhk(OPSI, r)?.value).toBe("kualitatif_3");
  });
  it("tidak menebak bila tidak ada yang cukup mirip", () => {
    const r = { code: "T-9", title: "Panitia wisuda", indikator: ["Jumlah SK kepanitiaan wisuda"] };
    expect(L.cocokkanOpsiRhk(OPSI, r)).toBeNull();
  });
});

describe("cocokkanRhkRealisasi", () => {
  const rhk = [
    { code: "U-1", title: "Terlaksananya proses belajar mengajar mata kuliah sesuai kurikulum" },
    { code: "U-2", title: "Terlaksananya penelitian dan publikasi artikel ilmiah pada jurnal nasional terakreditasi" },
  ];
  it("judul persis dan judul yang terpotong", () => {
    expect(L.cocokkanRhkRealisasi("Terlaksananya proses belajar mengajar mata kuliah sesuai kurikulum", rhk)?.code).toBe("U-1");
    expect(L.cocokkanRhkRealisasi("Terlaksananya penelitian dan publikasi artikel ilmiah pada jurnal", rhk)?.code).toBe("U-2");
  });
  it("null bila tidak cocok", () => {
    expect(L.cocokkanRhkRealisasi("Terlaksananya pelayanan perpustakaan", rhk)).toBeNull();
    expect(L.cocokkanRhkRealisasi("", rhk)).toBeNull();
  });
});

describe("navigasi dan pembantu", () => {
  const logs = [{ diinputPortalAt: "x" }, { diinputPortalAt: null }, { diinputPortalAt: "x" }, { diinputPortalAt: null }];
  it("melewati log yang sudah masuk portal", () => {
    expect(L.indeksAwal(logs)).toBe(1);
    expect(L.indeksBerikutnya(logs, 1, 1, true)).toBe(3);
    expect(L.indeksBerikutnya(logs, 1, 1, false)).toBe(2);
    expect(L.indeksBerikutnya(logs, 3, 1, true)).toBe(-1);
    expect(L.indeksBerikutnya(logs, 3, -1, true)).toBe(1);
  });
  it("teksKeHtml meloloskan HTML dan baris baru", () => {
    expect(L.teksKeHtml('a <b> & "c"\nd')).toBe("a &lt;b&gt; &amp; &quot;c&quot;<br>d");
  });
  it("twDari", () => {
    expect(L.twDari("2026-11-02")).toBe("TW4");
  });
});

describe("deteksi log harian dan penyaringan kalender", () => {
  const daftarRhk = [
    { id: "r1", code: "U-1", title: "Terlaksananya pembelajaran", indikator: ["Jumlah SKS mata kuliah yang diampu per semester"] },
    { id: "r2", code: "U-2", title: "Publikasi ilmiah", indikator: ["Jumlah artikel ilmiah yang dipublikasikan pada jurnal nasional"] },
  ];

  it("htmlKeTeks membersihkan HTML Summernote dan script", () => {
    expect(L.htmlKeTeks("<p>Materi&nbsp;kuliah<br>bab 1</p><script>alert(1)</script>")).toBe("Materi kuliah\nbab 1");
  });

  it("normalisasiTanggal menerima berbagai format portal dan menolak tanggal tidak sah", () => {
    expect(L.normalisasiTanggal("2026/1/5")).toBe("2026-01-05");
    expect(L.normalisasiTanggal("05/11/2026")).toBe("2026-11-05");
    expect(L.normalisasiTanggal("2026-02-30")).toBeNull();
  });

  it("tabDariHalaman & twDariHalaman mengenali rute OSDM", () => {
    expect(L.tabDariHalaman("/skp/pegawai/logharian/cal")).toBe("log");
    expect(L.tabDariHalaman("/skp/pegawai/evalperiodik/tri_tiga")).toBe("realisasi");
    expect(L.twDariHalaman("/skp/pegawai/evalperiodik/tri_dua")).toBe("TW2");
    expect(L.twDariHalaman("/skp/pegawai/logharian/cal")).toBeNull();
  });

  it("cocokkanRhkDariTeks memetakan opsi dropdown kembali ke RHK", () => {
    expect(L.cocokkanRhkDariTeks("Jumlah SKS mata kuliah yang diampu per semester", daftarRhk)?.id).toBe("r1");
    expect(L.cocokkanRhkDariTeks("- Silakan Pilih -", daftarRhk)).toBeNull();
  });

  it("bandingkanLog menemukan perbedaan antara form portal dan log Jejak Kinerja", () => {
    const logJk = {
      id: "l1",
      tanggal: "2026-10-05",
      rhkId: "r1",
      rhkCode: "U-1",
      indikatorTeks: "Jumlah SKS mata kuliah yang diampu per semester",
      namaAktivitas: "Mengajar kelas A",
      deskripsi: "Mengajar pertemuan 3",
      kuantitas: 2,
      satuan: "Sesi",
      isHoliday: false,
      tautanBukti: "https://drive.google.com/a",
    };
    const sama = L.bandingkanLog(
      logJk,
      {
        tanggal: "2026-10-05",
        namaAktivitas: "Mengajar kelas A",
        deskripsiHtml: "<p>Mengajar pertemuan 3</p>",
        indikatorValue: "kualitatif_9002",
        indikatorText: "Jumlah SKS mata kuliah yang diampu per semester",
        kuantitas: "2",
        satuan: "Sesi",
        linkBukti: "https://drive.google.com/a",
      },
      daftarRhk,
    );
    expect(sama).toEqual([]);

    const beda = L.bandingkanLog(
      logJk,
      {
        tanggal: "2026-10-05",
        namaAktivitas: "Mengajar kelas A revisi",
        deskripsiHtml: "<p>Mengajar pertemuan 4</p>",
        indikatorValue: "",
        indikatorText: "- Silakan Pilih -",
        kuantitas: "3",
        satuan: "Sesi",
        linkBukti: "",
      },
      daftarRhk,
    );
    expect(beda.map((d) => d.field)).toEqual(["namaAktivitas", "deskripsi", "rhkId", "kuantitas", "linkBukti"]);
  });

  it("saringEventKalender membuang placeholder kosong, menandai libur & duplikat", () => {
    const events = [
      { id: "kosong_1", name: "Belum Terisi", description: "Belum ada aktivitas.", date: "2026-10-01", type: "warning" },
      { id: "weekend_2", name: "Libur / Cuti", description: "Libur Akhir Pekan", date: "2026-10-03", type: "holiday" },
      { id: "kerja_10", name: "Mengajar kelas A", description: "Materi&nbsp;RPS", date: "2026-10-05", type: "event" },
      { id: "kerja_11", name: "Rapat Jurusan", description: "", date: "2026-10-06", type: "event" },
      { id: "kerja_12", name: "Beda Bulan", description: "Nov", date: "2026-11-02", type: "event" },
    ];
    const logsJk = [{ id: "jk1", tanggal: "2026-10-05", namaAktivitas: "Mengajar kelas A" }];
    const hasil = L.saringEventKalender(events, logsJk, { bulan: "10" });
    expect(hasil).toEqual([
      { portalId: "weekend_2", tanggal: "2026-10-03", namaAktivitas: "Libur / Cuti", deskripsi: "Libur Akhir Pekan", isHoliday: true, sudahAda: false, duplikatId: null },
      { portalId: "kerja_10", tanggal: "2026-10-05", namaAktivitas: "Mengajar kelas A", deskripsi: "Materi RPS", isHoliday: false, sudahAda: true, duplikatId: "jk1" },
      { portalId: "kerja_11", tanggal: "2026-10-06", namaAktivitas: "Rapat Jurusan", deskripsi: "Rapat Jurusan", isHoliday: false, sudahAda: false, duplikatId: null },
    ]);
  });

  it("indeksUntukTanggal memprioritaskan log yang belum masuk portal pada tanggal itu", () => {
    const logs = [
      { tanggal: "2026-10-05", diinputPortalAt: "2026-10-06" },
      { tanggal: "2026-10-05", diinputPortalAt: null },
      { tanggal: "2026-10-06", diinputPortalAt: null },
    ];
    expect(L.indeksUntukTanggal(logs, "2026/10/05")).toBe(1);
    expect(L.indeksUntukTanggal(logs, "2026-10-09")).toBe(-1);
  });

  it("logPadaTanggal mengembalikan seluruh log pada tanggal yang sama beserta indeks globalnya", () => {
    const logs = [
      { id: "a", tanggal: "2026-10-05" },
      { id: "b", tanggal: "2026-10-06" },
      { id: "c", tanggal: "2026-10-05" },
      { id: "d", tanggal: "2026-10-05" },
    ];
    expect(L.logPadaTanggal(logs, "2026/10/05")).toEqual([
      { log: logs[0], idx: 0 },
      { log: logs[2], idx: 2 },
      { log: logs[3], idx: 3 },
    ]);
    expect(L.logPadaTanggal(logs, "2026-10-09")).toEqual([]);
  });

  it("indeksBerikutnyaSetelahTandai mengutamakan sisa log di tanggal yang sama lalu ke tanggal berikutnya", () => {
    const logs = [
      { tanggal: "2026-10-05", diinputPortalAt: null },
      { tanggal: "2026-10-05", diinputPortalAt: "2026-10-06" },
      { tanggal: "2026-10-05", diinputPortalAt: null },
      { tanggal: "2026-10-06", diinputPortalAt: null },
    ];
    // Setelah log #1 (idx 0) ditandai masuk, loncat ke sisa log di tanggal sama (idx 2, melewati idx 1 yang sudah masuk).
    logs[0].diinputPortalAt = "2026-10-06";
    expect(L.indeksBerikutnyaSetelahTandai(logs, 0)).toBe(2);

    // Jika sisa log di tanggal sama ada sebelum indeks aktif (misal user mengisi idx 2 dulu baru idx 0), kembali ke idx 0.
    logs[0].diinputPortalAt = null;
    logs[2].diinputPortalAt = "2026-10-06";
    expect(L.indeksBerikutnyaSetelahTandai(logs, 2)).toBe(0);

    // Jika semua log pada 2026-10-05 sudah masuk portal, lanjut ke tanggal berikutnya (idx 3).
    logs[0].diinputPortalAt = "2026-10-06";
    expect(L.indeksBerikutnyaSetelahTandai(logs, 0)).toBe(3);
  });

  it("ekstrakRhkDanRealisasiDariBaris mengurai tabel HASIL KERJA OSDM", () => {
    const rows = [
      { cells: [{ text: "A. Utama" }] },
      {
        cells: [
          { text: "1." },
          { text: "Mengajar kuliah (Penugasan dari Ketua Jurusan) [Hapus]" },
          { text: "Realisasi:", liTexts: ["2 sesi sesuai RPS", "Sumber data: presensi"], links: ["https://drive.google.com/drive/folders/abc"] },
          { text: "Umpan Balik:" },
          { text: "", onclick: "form_isi_realisasi(790506)" },
        ],
      },
      { cells: [{ text: "Persentase RPS [Hapus]", liTexts: ["Persentase perkuliahan sesuai RPS [Hapus]"] }] },
      { cells: [{ text: "B. Tambahan" }] },
      { cells: [{ text: "1." }, { text: "Panitia seminar [Hapus]" }, { text: "Realisasi:" }, { text: "Umpan Balik:" }, { text: "" }] },
    ];
    const hasil = L.ekstrakRhkDanRealisasiDariBaris(rows);
    expect(hasil).toHaveLength(2);
    expect(hasil[0]).toMatchObject({
      code: "U-1",
      jenis: "Utama",
      title: "Mengajar kuliah (Penugasan dari Ketua Jurusan)",
      penugasanDari: ["Ketua Jurusan"],
      indikator: ["Persentase perkuliahan sesuai RPS"],
      realisasiText: "2 sesi sesuai RPS; Sumber data: presensi",
      linkBukti: "https://drive.google.com/drive/folders/abc",
      hasilKerjaId: "790506",
    });
    expect(hasil[1]).toMatchObject({ code: "T-1", jenis: "Tambahan", realisasiText: "" });
  });

  it("statusSinkronLog dan statusSinkronRealisasi menghitung kecocokan DB vs OSDM", () => {
    const logStat = L.statusSinkronLog({
      logsTw: [{ tanggal: "2026-10-05", namaAktivitas: "Mengajar kelas A", diinputPortalAt: "2026-10-06" }],
      logRingkasTahun: [{ tanggal: "2026-10-05", namaAktivitas: "Mengajar kelas A" }],
      calendarEvents: [
        { id: "kerja_1", name: "Mengajar kelas A", date: "2026-10-05", type: "event" },
        { id: "kerja_2", name: "Rapat Jurusan", date: "2026-10-06", type: "event" },
      ],
      tw: "TW4",
      tahun: 2026,
    });
    expect(logStat).toMatchObject({ adaPortal: true, sinkron: false, sudahDiPortalDb: 1, belumDiPortalDb: 0, adaDiDbPortal: 1, belumDiDbPortal: 1 });

    const realStat = L.statusSinkronRealisasi({
      portalItems: [
        { code: "U-1", title: "Mengajar kuliah", realisasiText: "Terlaksana 2 sesi" },
        { code: "U-2", title: "Penelitian dosen", realisasiText: "Draf artikel selesai" },
      ],
      daftarRhk: [
        { id: "r1", code: "U-1", title: "Mengajar kuliah" },
        { id: "r2", code: "U-2", title: "Penelitian dosen" },
      ],
      realisasiDb: [{ rhkId: "r1", teks: "Terlaksana 2 sesi" }],
    });
    expect(realStat.ringkas).toEqual({ sesuai: 1, beda: 0, hanyaPortal: 1, hanyaDb: 0, sinkron: false });
  });

  it("idLogKerjaDariEvent, indikasiTerpotongKalender, dan rincianBandingLog bekerja akurat", () => {
    expect(L.idLogKerjaDariEvent("kerja_912345")).toBe("912345");
    expect(L.idLogKerjaDariEvent("weekend_12")).toBeNull();
    expect(L.indikasiTerpotongKalender("Kalimat 150 karakter persis " + "a".repeat(122))).toBe(true);
    expect(L.indikasiTerpotongKalender("Ringkas...")).toBe(true);
    expect(L.indikasiTerpotongKalender("Deskripsi lengkap.")).toBe(false);

    const daftarRhk = [
      { id: "r1", code: "U-1", shortTitle: "Pengajaran", title: "Mengajar", indikator: ["Jumlah SKS mata kuliah"] },
    ];
    const logJk = {
      id: "l1",
      tanggal: "2026-01-01",
      rhkId: "r1",
      rhkCode: "U-1",
      namaAktivitas: "Libur Tahun Baru",
      deskripsi: "Catatan pendek",
      kuantitas: 2,
      satuan: "Jam",
      tautanBukti: "https://drive.google.com/a",
      isHoliday: false,
    };
    const formPortal = {
      tanggal: "2026-01-01",
      namaAktivitas: "Libur Tahun Baru",
      deskripsiHtml: "<p>Deskripsi lengkap resmi dari modal.</p>",
      indikatorValue: "kualitatif_9002",
      indikatorText: "Jumlah SKS mata kuliah",
      kuantitas: "2",
      satuan: "Jam",
      linkBukti: "https://drive.google.com/b",
    };
    const rincian = L.rincianBandingLog(logJk, formPortal, daftarRhk);
    expect(rincian).toHaveLength(8);
    expect(rincian.find((x) => x.field === "namaAktivitas")?.berbeda).toBe(false);
    expect(rincian.find((x) => x.field === "indikatorTeks")).toMatchObject({
      berbeda: true,
      osdm: "Jumlah SKS mata kuliah",
      jk: "",
    });
    expect(rincian.find((x) => x.field === "deskripsi")).toMatchObject({
      berbeda: true,
      osdm: "Deskripsi lengkap resmi dari modal.",
      jk: "Catatan pendek",
    });
    expect(rincian.find((x) => x.field === "linkBukti")).toMatchObject({
      berbeda: true,
      osdm: "https://drive.google.com/b",
      jk: "https://drive.google.com/a",
    });
  });

  it("membedakan aktivitas berbeda pada tanggal sama dan mencocokkan kalender 1-to-1", () => {
    expect(
      L.samaAktivitas(
        "Verifikasi berkas keanggotaan organisasi profesi HATHI",
        "Verifikasi berkas keanggotaan organisasi profesi GATENSI",
      ),
    ).toBe(false);
    expect(
      L.samaAktivitas(
        "Mengajar Statistika kelas B",
        "Mengajar Statistika kelas B (pertemuan 5)",
      ),
    ).toBe(true);

    const events = [
      { id: "kerja_1", name: "Verifikasi berkas keanggotaan organisasi profesi GATENSI", date: "2026-03-31", type: "event" },
      { id: "kerja_2", name: "Verifikasi berkas keanggotaan organisasi profesi HATHI", date: "2026-03-31", type: "event" },
      { id: "kerja_3", name: "Verifikasi berkas keanggotaan organisasi profesi PAKKI", date: "2026-03-31", type: "event" },
    ];
    const db = [{ id: "db-1", tanggal: "2026-03-31", namaAktivitas: "Verifikasi berkas keanggotaan organisasi profesi GATENSI", diinputPortalAt: "2026-03-31" }];

    const saring = L.saringEventKalender(events, db);
    expect(saring.filter((e) => e.sudahAda)).toHaveLength(1);
    expect(saring.find((e) => e.portalId === "kerja_1")).toMatchObject({ sudahAda: true, duplikatId: "db-1" });
    expect(saring.find((e) => e.portalId === "kerja_2")).toMatchObject({ sudahAda: false, duplikatId: null });
    expect(saring.find((e) => e.portalId === "kerja_3")).toMatchObject({ sudahAda: false, duplikatId: null });

    const stat = L.statusSinkronLog({
      logsTw: db,
      logRingkasTahun: db,
      calendarEvents: events,
      tw: "TW1",
      tahun: 2026,
    });
    expect(stat).toMatchObject({ totalPortalTw: 3, adaDiDbPortal: 1, belumDiDbPortal: 2, sinkron: false });
  });

  it("membedakan kode kelas dan pertemuan pendek pada tanggal sama di samaAktivitas dan saringEventKalender", () => {
    expect(
      L.samaAktivitas(
        "Melaksanakan perkuliahan tatap muka mata kuliah Pemrograman Komputer (Kelas A) (Pertemuan ke-5)",
        "Melaksanakan perkuliahan tatap muka mata kuliah Pemrograman Komputer (Kelas D) (Pertemuan ke-5)",
      ),
    ).toBe(false);
    expect(
      L.samaAktivitas(
        "Melaksanakan perkuliahan tatap muka mata kuliah Pemrograman Komputer (Kelas A) (Pertemuan ke-4)",
        "Melaksanakan perkuliahan tatap muka mata kuliah Pemrograman Komputer (Kelas A) (Pertemuan ke-5)",
      ),
    ).toBe(false);
    expect(L.samaAktivitas("Mengajar Statistika kelas B", "Mengajar Statistika kelas C")).toBe(false);

    const events = [
      {
        id: "kerja_1",
        name: "Melaksanakan perkuliahan tatap muka mata kuliah Pemrograman Komputer (Kelas A) (Pertemuan ke-5)",
        date: "2026-09-08",
        type: "event",
      },
      {
        id: "kerja_2",
        name: "Melaksanakan perkuliahan tatap muka mata kuliah Pemrograman Komputer (Kelas D) (Pertemuan ke-5)",
        date: "2026-09-08",
        type: "event",
      },
    ];
    const db = [
      {
        id: "db-1",
        tanggal: "2026-09-08",
        namaAktivitas: "Melaksanakan perkuliahan tatap muka mata kuliah Pemrograman Komputer (Kelas A) (Pertemuan ke-5)",
        diinputPortalAt: "2026-09-08",
      },
    ];
    const saring = L.saringEventKalender(events, db);
    expect(saring.find((e) => e.portalId === "kerja_1")).toMatchObject({ sudahAda: true, duplikatId: "db-1" });
    expect(saring.find((e) => e.portalId === "kerja_2")).toMatchObject({ sudahAda: false, duplikatId: null });
  });

  it("memprioritaskan label optgroup saat mencocokkan indikator generik antar RHK berbeda", () => {
    const daftarRhk = [
      { id: "r-rps", code: "T-1", title: "Tim Penyusun Rencana Pembelajaran Semester (RPS) PS Sarjana", indikator: ["Laporan Kegiatan"] },
      { id: "r-tf", code: "T-2", title: "Tim Task Force Akreditasi Program Studi", indikator: ["Laporan Kegiatan"] },
    ];
    expect(L.cocokkanRhkDariTeks("Laporan Kegiatan", daftarRhk, "Tim Task Force Akreditasi Program Studi")?.id).toBe("r-tf");
    expect(
      L.cocokkanRhkDariTeks("Laporan Kegiatan", [daftarRhk[0]], "Tim Task Force Akreditasi Program Studi"),
    ).toBeNull();

    const opsi = [
      { value: "k_1", text: "Laporan Kegiatan", group: "Tim Penyusun Rencana Pembelajaran Semester (RPS) PS Sarjana" },
      { value: "k_2", text: "SK Penugasan", group: "Tim Task Force Akreditasi Program Studi" },
      { value: "k_3", text: "Laporan Kegiatan", group: "Tim Task Force Akreditasi Program Studi" },
    ];
    expect(L.cocokkanOpsiRhk(opsi, daftarRhk[1], "k_2", "Laporan Kegiatan")).toEqual({ value: "k_3", cara: "output" });
    expect(L.cocokkanOpsiRhk(opsi, daftarRhk[1], "k_2")).toEqual({ value: "k_2", cara: "ingatan" });
  });

  it("menampilkan kuantitas/satuan/link/output pada log Menunggu RHK dan fallback deskripsi kalender", () => {
    const daftarRhk = [
      { id: "r-1", code: "T-1", shortTitle: "RPS", title: "Tim Penyusun RPS", indikator: ["Laporan Kegiatan"] },
    ];
    const logMenunggu = {
      id: "l-wait",
      tanggal: "2026-01-05",
      rhkId: null,
      indikatorTeks: "Laporan Kegiatan",
      namaAktivitas: "Penyusunan Dokumen Akreditasi",
      deskripsi: "Mengisi data LKPS prodi teknik sipil.",
      kuantitas: 1,
      satuan: "Dokumen Draf",
      tautanBukti: "https://drive.google.com/drive/folders/abc",
      isHoliday: false,
    };
    const evKalender = {
      tanggal: "2026-01-05",
      namaAktivitas: "Penyusunan Dokumen Akreditasi",
      deskripsi: "Cuplikan deskripsi kalender OSDM...",
      indikatorValue: "kualitatif_99",
      indikatorGroup: "Tim Task Force Akreditasi Program Studi",
      indikatorText: "Laporan Kegiatan",
      kuantitas: "1",
      satuan: "Dokumen Draf",
      linkBukti: "https://drive.google.com/drive/folders/abc",
    };

    const rincian = L.rincianBandingLog(logMenunggu, evKalender, daftarRhk);
    expect(rincian.find((x) => x.field === "deskripsi")?.osdm).toBe("Cuplikan deskripsi kalender OSDM...");
    expect(rincian.find((x) => x.field === "kuantitas")).toMatchObject({ jk: "1", berbeda: false });
    expect(rincian.find((x) => x.field === "satuan")).toMatchObject({ jk: "Dokumen Draf", berbeda: false });
    expect(rincian.find((x) => x.field === "linkBukti")).toMatchObject({
      jk: "https://drive.google.com/drive/folders/abc",
      berbeda: false,
    });
    expect(rincian.find((x) => x.field === "indikatorTeks")).toMatchObject({
      osdm: "Laporan Kegiatan",
      jk: "Laporan Kegiatan",
      berbeda: false,
    });
    expect(rincian.find((x) => x.field === "rhkId")).toMatchObject({ jk: "Menunggu RHK", berbeda: true });

    const diffs = L.bandingkanLog(logMenunggu, evKalender, daftarRhk);
    expect(diffs.find((d) => d.field === "rhkId")?.jk).toBe("Menunggu RHK");
    expect(diffs.some((d) => d.field === "kuantitas" || d.field === "satuan" || d.field === "linkBukti")).toBe(false);
  });

  it("ringkasSinkronDropdownRhk mendeteksi RHK baru dan output yang belum ada di DB", () => {
    const dropdownRhk = [
      { code: "T-1", jenis: "Tambahan", title: "Tim Penyusun RPS", indikator: ["SK Penugasan", "Laporan Kegiatan"] },
      { code: "T-2", jenis: "Tambahan", title: "Tim Task Force Akreditasi", indikator: ["SK Penugasan", "Laporan Kegiatan", "Hasil Akreditasi"] },
    ];
    const daftarRhk = [
      { id: "r-1", code: "T-1", title: "Tim Penyusun RPS", indikator: ["Laporan Kegiatan"] },
    ];
    const ringkas = L.ringkasSinkronDropdownRhk(dropdownRhk, daftarRhk);
    expect(ringkas.totalDropdown).toBe(2);
    expect(ringkas.rhkBaru).toBe(1);
    expect(ringkas.rhkKurangOutput).toBe(1);
    expect(ringkas.totalOutputBaru).toBe(4);
    expect(ringkas.kandidatGabung).toHaveLength(2);
    expect(ringkas.kandidatGabung[0]).toMatchObject({ title: "Tim Penyusun RPS", indikator: ["SK Penugasan"], alasan: "output" });
    expect(ringkas.kandidatGabung[1]).toMatchObject({ title: "Tim Task Force Akreditasi", alasan: "baru" });
  });
});

describe("parser dan sinkronisasi Rencana SKP OSDM (Tahap 1)", () => {
  it("tabDariHalaman dan pendekatanDariHalaman mengenali rute SKP beserta varian pendekatan", () => {
    expect(L.tabDariHalaman("/skp/pegawai/skp/index")).toBe("rencana");
    expect(L.tabDariHalaman("/skp/pegawai/skpkualitatifjajf/index")).toBe("rencana");
    expect(L.tabDariHalaman("/skp/pegawai/skpkuantitatifjajf/index")).toBe("rencana");
    expect(L.tabDariHalaman("/skp/pegawai/evalperiodik/tri_satu")).toBe("realisasi");
    expect(L.tabDariHalaman("/skp/pegawai/logharian/cal")).toBe("log");
    expect(L.tabDariHalaman("/skp/pegawai/arsip/index")).toBeNull();

    expect(L.pendekatanDariHalaman("/skp/pegawai/skpkualitatifjajf/index", "")).toBe("Kualitatif");
    expect(L.pendekatanDariHalaman("/skp/pegawai/skpkuantitatifjajf/index", "")).toBe("Kuantitatif");
    expect(L.pendekatanDariHalaman("/skp/pegawai/skp/index", "Aspek Indikator Target")).toBe("Kuantitatif");
  });

  it("ekstrakIdentitasDariBaris membaca tabel gabungan 6 kolom (&nbsp;) dan selalu membuang NIP", () => {
    const id = L.ekstrakIdentitasDariBaris([
      {
        cells: [
          { text: "No" },
          { text: "Pegawai yang Dinilai" },
          { text: "No" },
          { text: "Pejabat Penilai Kinerja" },
        ],
      },
      {
        cells: [
          { text: "1." },
          { text: "Nama" },
          { text: "Dr. Rina Wijaya, M.T." },
          { text: "1." },
          { text: "Nama" },
          { text: "Prof. Hendra Kusuma, Ph.D." },
        ],
      },
      {
        cells: [
          { text: "2." },
          { text: "NIP" },
          { text: "198801012015042001" },
          { text: "2." },
          { text: "NIP" },
          { text: "197205121999031002" },
        ],
      },
      {
        cells: [
          { text: "3." },
          { text: "Pangkat\u00a0/\u00a0Gol." },
          { text: "Penata Tk. I / III/d" },
          { text: "3." },
          { text: "Pangkat\u00a0/\u00a0Gol." },
          { text: "Pembina Utama Muda / IV/c" },
        ],
      },
      {
        cells: [
          { text: "4." },
          { text: "Jabatan" },
          { text: "Lektor" },
          { text: "4." },
          { text: "Jabatan" },
          { text: "Dekan Fakultas Teknik" },
        ],
      },
      {
        cells: [
          { text: "5." },
          { text: "Unit Kerja" },
          { text: "Program Studi Teknik Sipil" },
          { text: "5." },
          { text: "Unit Kerja" },
          { text: "Fakultas Teknik" },
        ],
      },
    ]);

    expect(id.pegawai).toEqual({
      nama: "Dr. Rina Wijaya, M.T.",
      nip: null,
      pangkatGol: "Penata Tk. I / III/d",
      jabatan: "Lektor",
      unitKerja: "Program Studi Teknik Sipil",
    });
    expect(id.pejabatPenilai).toEqual({
      nama: "Prof. Hendra Kusuma, Ph.D.",
      nip: null,
      pangkatGol: "Pembina Utama Muda / IV/c",
      jabatan: "Dekan Fakultas Teknik",
      unitKerja: "Fakultas Teknik",
    });
  });

  it("ekstrakRencanaDariBaris mengekstrak tabel Kualitatif 3 kolom (rowspan & ul.mb-0 > li)", () => {
    const res = L.ekstrakRencanaDariBaris([
      { cells: [{ text: "HASIL KERJA" }] },
      { cells: [{ text: "A. Utama" }, { text: "" }] },
      {
        cells: [
          { text: "1." },
          { text: "\u00a0Terlaksananya perkuliahan sesuai RPS (Penugasan dari Dekan Fakultas Teknik)" },
          { text: "" },
        ],
      },
      {
        cells: [
          { text: "\u00a0" },
          { text: "Ukuran keberhasilan / Indikator Kinerja Individu, dan Target:" },
          { text: "" },
        ],
      },
      {
        cells: [
          { text: "Persentase perkuliahan terlaksana 100%", liTexts: ["Persentase perkuliahan terlaksana 100%"] },
          { text: "" },
        ],
      },
      {
        cells: [
          { text: "Evaluasi RPS akhir semester", liTexts: ["Evaluasi RPS akhir semester"] },
          { text: "" },
        ],
      },
      { cells: [{ text: "\u00a0" }, { text: "\u00a0" }] },
      { cells: [{ text: "B. Tambahan" }, { text: "" }] },
      {
        cells: [
          { text: "1." },
          { text: "Tim Task Force Akreditasi Program Studi" },
          { text: "" },
        ],
      },
      {
        cells: [
          { text: "\u00a0" },
          { text: "Ukuran keberhasilan / Indikator Kinerja Individu, dan Target:" },
          { text: "" },
        ],
      },
      {
        cells: [
          { text: "Tersusunnya dokumen LKPS tepat waktu", liTexts: ["Tersusunnya dokumen LKPS tepat waktu"] },
          { text: "" },
        ],
      },
    ]);

    expect(res.pendekatan).toBe("Kualitatif");
    expect(res.rhk).toHaveLength(2);
    expect(res.rhk[0]).toMatchObject({
      code: "U-1",
      jenis: "Utama",
      shortTitle: "Terlaksananya perkuliahan sesuai RPS",
      penugasanDari: ["Dekan Fakultas Teknik"],
      indikator: ["Persentase perkuliahan terlaksana 100%", "Evaluasi RPS akhir semester"],
    });
    expect(res.rhk[1]).toMatchObject({
      code: "T-1",
      jenis: "Tambahan",
      title: "Tim Task Force Akreditasi Program Studi",
      penugasanDari: [],
      indikator: ["Tersusunnya dokumen LKPS tepat waktu"],
    });
  });

  it("ekstrakRencanaDariBaris mengekstrak tabel Kuantitatif multi-kolom (rowspan Aspek/Indikator/Target)", () => {
    const res = L.ekstrakRencanaDariBaris([
      { cells: [{ text: "HASIL KERJA" }] },
      {
        cells: [
          { text: "No" },
          { text: "Rencana Hasil Kerja Pimpinan yang Diintervensi" },
          { text: "Rencana Hasil Kerja" },
          { text: "Aspek" },
          { text: "Indikator Kinerja Individu" },
          { text: "Target" },
        ],
      },
      { cells: [{ text: "A. Utama" }, { text: "" }] },
      {
        cells: [
          { text: "1." },
          { text: "Meningkatnya mutu lulusan program studi" },
          { text: "Terlaksananya bimbingan tugas akhir mahasiswa" },
          { text: "Kuantitas" },
          { text: "Jumlah mahasiswa bimbingan yang lulus tepat waktu" },
          { text: "8 Mahasiswa" },
        ],
      },
      {
        cells: [
          { text: "Waktu" },
          { text: "Ketepatan waktu penyelesaian bimbingan" },
          { text: "12 Bulan" },
        ],
      },
      {
        cells: [
          { text: "2." },
          { text: "Terlaksananya penelitian terapan bidang rekayasa" },
          { text: "Kualitas" },
          { text: "Persentase luaran jurnal nasional terakreditasi" },
          { text: "100%" },
        ],
      },
    ]);

    expect(res.pendekatan).toBe("Kuantitatif");
    expect(res.rhk).toHaveLength(2);
    expect(res.rhk[0]).toMatchObject({
      code: "U-1",
      rhkPimpinan: "Meningkatnya mutu lulusan program studi",
      targetDeskripsi: "8 Mahasiswa; 12 Bulan",
      indikatorTerstruktur: [
        { teks: "Jumlah mahasiswa bimbingan yang lulus tepat waktu", aspek: ["kuantitas"], targetTeks: "8 Mahasiswa" },
        { teks: "Ketepatan waktu penyelesaian bimbingan", aspek: ["waktu"], targetTeks: "12 Bulan" },
      ],
    });
    expect(res.rhk[1]).toMatchObject({
      code: "U-2",
      rhkPimpinan: "Meningkatnya mutu lulusan program studi",
      indikatorTerstruktur: [
        { teks: "Persentase luaran jurnal nasional terakreditasi", aspek: ["kualitas"], targetTeks: "100%" },
      ],
    });
  });

  it("ekstrakPerilakuDariBaris dan ekstrakLampiranDariBaris mengekstrak BerAKHLAK serta 3 subbagian lampiran", () => {
    const perilaku = L.ekstrakPerilakuDariBaris([
      { cells: [{ text: "PERILAKU KERJA" }] },
      {
        cells: [
          { text: "1." },
          {
            headText: "Berorientasi Pelayanan",
            text: "Berorientasi Pelayanan Memahami kebutuhan masyarakat",
            liTexts: ["Memahami kebutuhan masyarakat", "Ramah, cekatan, solutif"],
          },
          { text: "Ekspektasi Khusus Pimpinan:" },
        ],
      },
      {
        cells: [
          { text: "2." },
          {
            text: "Akuntabel\nMelaksanakan tugas dengan jujur",
            liTexts: ["Melaksanakan tugas dengan jujur"],
          },
          { text: "Ekspektasi Khusus Pimpinan:\nMenjaga integritas laporan keuangan." },
        ],
      },
    ]);

    expect(perilaku).toEqual([
      {
        aspek: "Berorientasi Pelayanan",
        butir: ["Memahami kebutuhan masyarakat", "Ramah, cekatan, solutif"],
        ekspektasiKhusus: "",
      },
      {
        aspek: "Akuntabel",
        butir: ["Melaksanakan tugas dengan jujur"],
        ekspektasiKhusus: "Menjaga integritas laporan keuangan.",
      },
    ]);

    const lampiran = L.ekstrakLampiranDariBaris([
      { cells: [{ text: "LAMPIRAN" }] },
      { cells: [{ text: "Dukungan Sumber Daya" }, { text: "" }] },
      { cells: [{ text: "1." }, { text: "Sarana prasarana laboratorium komputer" }, { text: "" }] },
      { cells: [{ text: "Skema Pertanggungjawaban" }, { text: "" }] },
      { cells: [{ text: "1." }, { text: "Laporan kinerja dilaporkan setiap triwulan" }, { text: "" }] },
      { cells: [{ text: "Konsekuensi" }, { text: "" }] },
      { cells: [{ text: "1." }, { text: "Penghargaan atas pencapaian melebihi ekspektasi" }, { text: "" }] },
    ]);

    expect(lampiran).toEqual({
      dukunganSumberDaya: ["Sarana prasarana laboratorium komputer"],
      skemaPertanggungjawaban: ["Laporan kinerja dilaporkan setiap triwulan"],
      konsekuensi: ["Penghargaan atas pencapaian melebihi ekspektasi"],
    });
  });

  it("statusSinkronRencana membandingkan RHK OSDM vs Jejak Kinerja tanpa menghapus RHK hanyaDb", () => {
    const portalRencana = {
      rhk: [
        {
          code: "U-1",
          jenis: "Utama" as const,
          title: "Terlaksananya perkuliahan sesuai RPS",
          indikator: ["Persentase perkuliahan 100%", "Evaluasi RPS akhir semester"],
        },
        {
          code: "T-1",
          jenis: "Tambahan" as const,
          title: "Tim Task Force Akreditasi Program Studi",
          indikator: ["Dokumen LKPS"],
        },
      ],
      pegawai: { nama: "Dr. Rina", pangkatGol: "III/d", jabatan: "Lektor", unitKerja: "Prodi Sipil" },
      pejabatPenilai: { nama: "Prof. Hendra", pangkatGol: "IV/c", jabatan: "Dekan", unitKerja: "FT" },
      perilaku: [{ aspek: "Akuntabel", butir: ["Jujur"], ekspektasiKhusus: "" }],
      lampiran: { dukunganSumberDaya: ["Lab"], skemaPertanggungjawaban: [], konsekuensi: [] },
    };

    const belumAda = L.statusSinkronRencana({ portalRencana, rencanaDb: null });
    expect(belumAda.ringkas).toMatchObject({ sesuai: 0, beda: 0, hanyaPortal: 2, hanyaDb: 0, sinkron: false });

    const sebagianBeda = L.statusSinkronRencana({
      portalRencana,
      rencanaDb: {
        rhk: [
          {
            id: "db-u1",
            code: "U-1",
            jenis: "Utama",
            title: "Terlaksananya perkuliahan sesuai RPS",
            indikator: ["Persentase perkuliahan 100%"],
          },
          {
            id: "db-t9",
            code: "T-2",
            jenis: "Tambahan",
            title: "Panitia Wisuda Periode Lama",
            indikator: ["SK Panitia"],
          },
        ],
        dokumen: {
          pegawai: portalRencana.pegawai,
          pejabatPenilai: { nama: "Pejabat Lama", jabatan: "Dekan" },
          perilaku: [],
          lampiran: { dukunganSumberDaya: [], skemaPertanggungjawaban: [], konsekuensi: [] },
        },
      },
    });

    expect(sebagianBeda.ringkas).toMatchObject({
      sesuai: 0,
      beda: 1,
      hanyaPortal: 1,
      hanyaDb: 1,
      bedaMetadata: 3,
      sinkron: false,
    });
    expect(sebagianBeda.items.find((x) => x.rhkId === "db-u1")).toMatchObject({
      status: "beda",
      indikatorBaru: ["Evaluasi RPS akhir semester"],
    });
    expect(sebagianBeda.items.find((x) => x.rhkId === "db-t9")).toMatchObject({ status: "hanyaDb" });

    const tepatSama = L.statusSinkronRencana({
      portalRencana,
      rencanaDb: {
        rhk: [
          {
            id: "db-u1",
            code: "U-1",
            jenis: "Utama",
            title: "Terlaksananya perkuliahan sesuai RPS",
            indikator: ["Persentase perkuliahan 100%", "Evaluasi RPS akhir semester"],
          },
          {
            id: "db-t1",
            code: "T-1",
            jenis: "Tambahan",
            title: "Tim Task Force Akreditasi Program Studi",
            indikator: ["Dokumen LKPS"],
          },
        ],
        dokumen: {
          pegawai: portalRencana.pegawai,
          pejabatPenilai: portalRencana.pejabatPenilai,
          perilaku: portalRencana.perilaku,
          lampiran: portalRencana.lampiran,
        },
      },
    });
    expect(tepatSama.ringkas).toEqual({
      sesuai: 2,
      beda: 0,
      hanyaPortal: 0,
      hanyaDb: 0,
      bedaMetadata: 0,
      sinkron: true,
    });
  });

  it("periksaFormatTeksPortal dan periksaFormatLogPortal mendeteksi huruf kapital semua, panjang berlebih, karakter khusus, dan field wajib kosong", () => {
    expect(L.adalahHurufBesarSemua("SKS")).toBe(false);
    expect(L.adalahHurufBesarSemua("MENYUSUN LAPORAN KEGIATAN HARIAN")).toBe(true);

    const fmtTeks = L.periksaFormatTeksPortal("RAPAT KOORDINASI FAKULTAS 📋", {
      jenis: "aktivitas",
      wajib: true,
      labelBidang: "Aktivitas",
    });
    expect(fmtTeks.sesuai).toBe(false);
    expect(fmtTeks.peringatan.map((p) => p.kode)).toEqual(["huruf_besar_semua", "karakter_khusus"]);

    const fmtLog = L.periksaFormatLogPortal({
      tanggal: "2026-12-16",
      namaAktivitas: "PENYUSUNAN SILABUS MATA KULIAH",
      deskripsi: "Rincian kegiatan tersimpan.",
      rhkId: null,
      menungguRhk: true,
      kuantitas: 1,
      satuan: "Dokumen",
    });
    expect(fmtLog.sesuai).toBe(false);
    expect(fmtLog.peringatan.some((p) => p.kode === "huruf_besar_semua")).toBe(true);
    expect(fmtLog.peringatan.some((p) => p.bidang === "RHK")).toBe(true);
  });

  it("mendukung deteksi Evaluasi Akhir Tahunan, slug tri_empat_akhir, dan aksi realisasi adaptif", () => {
    expect(L.adalahHalamanEvaluasi("/skp/pegawai/evalakhir/index")).toBe(true);
    expect(L.adalahHalamanEvaluasi("/skp/pegawai/evaltahunan/index")).toBe(true);
    expect(L.adalahHalamanEvaluasi("/skp/pegawai/realisasi/tahunan")).toBe(true);
    expect(L.adalahHalamanEvaluasi("/skp/pegawai/realisasikualitatif/tahunan")).toBe(true);
    expect(L.adalahHalamanEvaluasi("/skp/pegawai/realisasikuantitatif/tahunan")).toBe(true);
    expect(L.adalahHalamanEvaluasi("/skp/pegawai/logharian/cal", "Log Harian")).toBe(false);

    expect(L.tabDariHalaman("/skp/pegawai/evalakhir/index")).toBe("realisasi");
    expect(L.tabDariHalaman("/skp/pegawai/evaltahunan/index")).toBe("realisasi");
    expect(L.tabDariHalaman("/skp/pegawai/realisasi/tahunan")).toBe("realisasi");
    expect(L.tabDariHalaman("/skp/pegawai/realisasikualitatif/tahunan")).toBe("realisasi");
    expect(L.tabDariHalaman("/skp/pegawai/index", "TRIWULAN IV-AKHIR")).toBe("realisasi");
    expect(L.tabDariHalaman("/skp/pegawai/index", "Evaluasi Akhir SKP")).toBe("realisasi");

    expect(L.twDariHalaman("/skp/pegawai/evalakhir/index")).toBe("Tahunan");
    expect(L.twDariHalaman("/skp/pegawai/evaltahunan/index")).toBe("Tahunan");
    expect(L.twDariHalaman("/skp/pegawai/realisasi/tahunan")).toBe("Tahunan");
    expect(L.twDariHalaman("/skp/pegawai/realisasikualitatif/tahunan")).toBe("Tahunan");
    expect(L.twDariHalaman("/skp/pegawai/evalperiodik/akhir")).toBe("Tahunan");
    expect(L.twDariHalaman("/skp/pegawai/evalperiodik/tahunan")).toBe("Tahunan");
    expect(L.twDariHalaman("/skp/pegawai/evalperiodik/final")).toBe("Tahunan");
    expect(L.twDariHalaman("/skp/pegawai/evalperiodik/tri_empat_akhir")).toBe("Tahunan");
    expect(L.twDariHalaman("/skp/pegawai/evalperiodik/index", "Evaluasi Kinerja Tahunan (Akhir)")).toBe("Tahunan");
    expect(L.twDariHalaman("/skp/pegawai/evalperiodik/index", "Evaluasi Akhir SKP")).toBe("Tahunan");
    expect(L.twDariHalaman("/skp/pegawai/evalperiodik/index", "TRIWULAN IV-AKHIR")).toBe("Tahunan");
    expect(L.twDariHalaman("/skp/pegawai/evalperiodik/tri_empat")).toBe("TW4");
    expect(L.twDariHalaman("/skp/pegawai/evalperiodik/index", "Evaluasi Periodik")).toBeNull();

    const syncTahunan = L.statusSinkronLog({
      logsTw: [{ diinputPortalAt: "2026-01-10T00:00:00Z", tanggal: "2026-01-10", namaAktivitas: "Rapat awal" }],
      calendarEvents: [
        { id: "kerja_1", name: "Rapat awal", description: "Rapat awal tahun", date: "2026-01-10", type: "event" },
        { id: "kerja_2", name: "Laporan akhir", description: "Laporan akhir tahun", date: "2026-12-20", type: "event" },
      ],
      tw: "Tahunan",
      tahun: 2026,
    });
    expect(syncTahunan.totalPortalTw).toBe(2);
    expect(syncTahunan.adaDiDbPortal).toBe(1);
    expect(syncTahunan.belumDiDbPortal).toBe(1);

    const hasilBaris = L.ekstrakRhkDanRealisasiDariBaris([
      {
        cells: [
          { text: "1." },
          { text: "Terlaksananya penelitian tahunan (Penugasan dari Dekan)" },
          { text: "Realisasi: 2 artikel" },
          { text: "", onclick: "form_isi_realisasi_akhir(42)" },
        ],
      },
    ]);
    expect(hasilBaris[0].hasilKerjaId).toBe("42");
    expect(hasilBaris[0].aksiRealisasi).toBe("form_isi_realisasi_akhir");

    const syncReal = L.statusSinkronRealisasi({
      portalItems: hasilBaris,
      daftarRhk: [{ id: "r1", code: "U-1", title: "Terlaksananya penelitian tahunan" }],
      realisasiDb: [],
    });
    expect(syncReal.items[0].aksiRealisasi).toBe("form_isi_realisasi_akhir");
    expect(syncReal.items[0].hasilKerjaId).toBe("42");

    const urlsDariSumber = L.kandidatUrlDetailRealisasi({
      origin: "https://osdm.kemdiktisaintek.go.id",
      pathname: "/skp/pegawai/realisasikualitatif/tahunan",
      hasilKerjaId: "42",
      sumberFn: 'function form_isi_realisasi(id) { $.ajax({ url: "/skp/pegawai/realisasiKualitatif/get_realisasi_tahunan_ajax", type: "get", data: {hasil_kerja_id: id} }); }',
    });
    expect(urlsDariSumber[0]).toBe("https://osdm.kemdiktisaintek.go.id/skp/pegawai/realisasiKualitatif/get_realisasi_tahunan_ajax?hasil_kerja_id=42");
    expect(urlsDariSumber).toContain("https://osdm.kemdiktisaintek.go.id/skp/pegawai/evalperiodik/get_realisasi_periodik_ajax?hasil_kerja_id=42");
    expect(new Set(urlsDariSumber).size).toBe(urlsDariSumber.length);

    const urlsFallbackKualitatif = L.kandidatUrlDetailRealisasi({
      origin: "https://osdm.kemdiktisaintek.go.id",
      pathname: "/skp/pegawai/realisasikualitatif/tahunan",
      hasilKerjaId: "42",
    });
    expect(urlsFallbackKualitatif[0]).toBe("https://osdm.kemdiktisaintek.go.id/skp/pegawai/realisasiKualitatif/get_realisasi_tahunan_ajax?hasil_kerja_id=42");

    const urlsLintasOrigin = L.kandidatUrlDetailRealisasi({
      origin: "https://osdm.kemdiktisaintek.go.id",
      pathname: "/skp/pegawai/evalakhir/index",
      hasilKerjaId: "42",
      sumberFn: "$.get('https://evil.example/skp/pegawai/get_realisasi_ajax')",
    });
    expect(urlsLintasOrigin.some((u) => u.includes("evil.example"))).toBe(false);
    expect(L.kandidatUrlDetailRealisasi({ origin: "https://osdm.kemdiktisaintek.go.id", pathname: "/skp/pegawai/evalakhir/index", hasilKerjaId: "bukan-angka" })).toEqual([]);
  });
});

describe("helper murni e-Kinerja BKN", () => {
  it("periodeDariTeksBkn mengenali bulan Indonesia, rentang tanggal, tahun, dan null", () => {
    expect(L.periodeDariTeksBkn("Periode Januari 2026")).toBe("B01");
    expect(L.periodeDariTeksBkn("01 Februari 2026 s/d 28 Februari 2026")).toBe("B02");
    expect(L.periodeDariTeksBkn("01-03-2026 s/d 31-03-2026")).toBe("B03");
    expect(L.periodeDariTeksBkn("Desember")).toBe("B12");
    expect(L.periodeDariTeksBkn("01 Januari 2026 s/d 31 Desember 2026")).toBe("Tahunan");
    expect(L.periodeDariTeksBkn("01-01-2026 s/d 31-12-2026")).toBe("Tahunan");
    expect(L.periodeDariTeksBkn("Tahun 2026")).toBe("Tahunan");
    expect(L.periodeDariTeksBkn("Evaluasi Tahunan 2026")).toBe("Tahunan");
    expect(L.periodeDariTeksBkn("B07")).toBe("B07");
    expect(L.periodeDariTeksBkn("")).toBeNull();
    expect(L.periodeDariTeksBkn("Halaman beranda")).toBeNull();
  });

  it("parseBannerTenggat mengenali ISO dan tanggal Indonesia", () => {
    expect(L.parseBannerTenggat("Batas waktu pengisian tanggal 2026-02-10")).toEqual({ tanggal: "2026-02-10" });
    expect(L.parseBannerTenggat("Tenggat pengisian: 10 Februari 2026")).toEqual({ tanggal: "2026-02-10" });
    expect(L.parseBannerTenggat("Batas waktu sampai 5 Maret 2026")).toEqual({ tanggal: "2026-03-05" });
    expect(L.parseBannerTenggat("Tidak ada tenggat pada teks ini")).toBeNull();
    expect(L.parseBannerTenggat("tanggal 2026-02-31")).toBeNull();
  });

  it("parseTabelEviden menangani rowspan, colspan, multi bukti dukung, dan pembersihan tombol", () => {
    const html = `
      <table>
        <thead>
          <tr>
            <th>No</th>
            <th>RHK Pimpinan</th>
            <th>RHK</th>
            <th>IKI</th>
            <th>REALISASI</th>
            <th>BUKTI DUKUNG</th>
            <th>FEEDBACK</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td colspan="7">UTAMA</td>
          </tr>
          <tr>
            <td rowspan="2">1</td>
            <td rowspan="2">Tata kelola baik</td>
            <td rowspan="2">Terlaksananya layanan kepegawaian</td>
            <td rowspan="2">Persentase tepat waktu</td>
            <td rowspan="2">12 laporan selesai; Sumber data: SIA <button>Edit</button></td>
            <td><a href="https://drive.google.com/file/d/a">Rekap A</a></td>
            <td rowspan="2">Pertahankan mutu <button>Ubah</button></td>
          </tr>
          <tr>
            <td><a href="https://drive.google.com/file/d/b">Daftar B</a></td>
          </tr>
        </tbody>
      </table>
    `;
    const hasil = L.parseTabelEviden(html);
    expect(hasil).toHaveLength(1);
    expect(hasil[0]).toMatchObject({
      urutan: 1,
      rhk: "Terlaksananya layanan kepegawaian",
      indikator: "Persentase tepat waktu",
      realisasi: "12 laporan selesai",
      sumberData: "SIA",
      feedback: "Pertahankan mutu",
      buktiDukung: [
        { nama: "Rekap A", url: "https://drive.google.com/file/d/a" },
        { nama: "Daftar B", url: "https://drive.google.com/file/d/b" },
      ],
    });
  });

  it("parseTabelEviden mendukung urutan kolom berbeda", () => {
    const html = `
      <table>
        <thead>
          <tr><th>FEEDBACK</th><th>BUKTI DUKUNG</th><th>REALISASI</th><th>Rencana Hasil Kerja</th></tr>
        </thead>
        <tbody>
          <tr>
            <td>Bagus</td>
            <td><a href="https://contoh.go.id/doc">Dokumen</a></td>
            <td>3 dokumen</td>
            <td>Penyusunan laporan triwulanan</td>
          </tr>
        </tbody>
      </table>
    `;
    const hasil = L.parseTabelEviden(html);
    expect(hasil).toHaveLength(1);
    expect(hasil[0].rhk).toBe("Penyusunan laporan triwulanan");
    expect(hasil[0].realisasi).toBe("3 dokumen");
    expect(hasil[0].feedback).toBe("Bagus");
    expect(hasil[0].buktiDukung).toEqual([{ nama: "Dokumen", url: "https://contoh.go.id/doc" }]);
  });

  it("cocokkanBarisBkn mendukung persis, memuat, mirip, dan indeks kemunculan kembar", () => {
    const daftar = [
      "Tersusunnya laporan evaluasi kinerja bulanan",
      "Terlaksananya layanan administrasi kepegawaian tepat waktu",
      "Tersusunnya laporan evaluasi kinerja bulanan",
    ];
    expect(L.cocokkanBarisBkn(daftar, "Tersusunnya laporan evaluasi kinerja bulanan", 0)).toEqual({
      indeks: 0,
      cara: "persis",
    });
    expect(L.cocokkanBarisBkn(daftar, "Tersusunnya laporan evaluasi kinerja bulanan", 1)).toEqual({
      indeks: 2,
      cara: "persis",
    });
    expect(L.cocokkanBarisBkn(daftar, "layanan administrasi kepegawaian", 0)).toEqual({
      indeks: 1,
      cara: "memuat",
    });
    expect(L.cocokkanBarisBkn(daftar, "Tersusunnya laporan evaluasi kinerja tiap bulan", 0)).toEqual({
      indeks: 0,
      cara: "mirip",
    });
    expect(L.cocokkanBarisBkn(daftar, "Kegiatan yang sama sekali berbeda", 0)).toBeNull();
  });

  it("potongKe menjaga panjang tidak melebihi batas", () => {
    expect(L.potongKe("Pendek", 45)).toBe("Pendek");
    const panjang = "Terlaksana kegiatan koordinasi dan penyusunan laporan evaluasi kinerja bulanan secara tepat waktu";
    const h45 = L.potongKe(panjang, 45);
    expect(h45.length).toBeLessThanOrEqual(45);
    expect(h45.length).toBeGreaterThan(20);
    expect(L.potongKe("A".repeat(300), 255).length).toBe(255);
    expect(L.potongKe("Halo", 0)).toBe("");
  });

  it("periodeDariSegmenKinerjaHarian mengenali angka bulan, Bxx, YYYY-MM, TW, Tahunan, Final, dan fallback teks", () => {
    expect(L.periodeDariSegmenKinerjaHarian("7")).toBe("B07");
    expect(L.periodeDariSegmenKinerjaHarian("07")).toBe("B07");
    expect(L.periodeDariSegmenKinerjaHarian("b11")).toBe("B11");
    expect(L.periodeDariSegmenKinerjaHarian("2026-03")).toBe("B03");
    expect(L.periodeDariSegmenKinerjaHarian("tw2")).toBe("TW2");
    expect(L.periodeDariSegmenKinerjaHarian("Tahunan")).toBe("Tahunan");
    expect(L.periodeDariSegmenKinerjaHarian("final")).toBe("Final");
    expect(L.periodeDariSegmenKinerjaHarian("xyz", "Periode Agustus 2026")).toBe("B08");
    expect(L.periodeDariSegmenKinerjaHarian("xyz", "Tanpa bulan")).toBeNull();
  });

  it("cocokkanRencanaAksiUntukLog memprioritaskan rhkId dan periode yang sama", () => {
    const daftar = [
      { id: "a1", rhkId: "r1", periode: "B06", deskripsi: "Juni" },
      { id: "a2", rhkId: "r1", periode: "B07", deskripsi: "Juli" },
      { id: "a3", rhkId: "r2", periode: "B07", deskripsi: "RHK 2 Juli" },
    ];
    expect(L.cocokkanRencanaAksiUntukLog(daftar, { rhkId: "r1" }, "B07")?.id).toBe("a2");
    expect(L.cocokkanRencanaAksiUntukLog(daftar, { rhkId: "r1" }, "B09")?.id).toBe("a1");
    expect(L.cocokkanRencanaAksiUntukLog(daftar, { rhkId: "r9" }, "B07")).toBeNull();
    expect(L.cocokkanRencanaAksiUntukLog(daftar, { rhkId: null }, "B07")).toBeNull();
  });

  it("teksKegiatanHarian dan realisasiBulatPositif menangani input valid dan tidak valid", () => {
    expect(L.teksKegiatanHarian({ deskripsi: "Deskripsi lengkap", namaAktivitas: "Judul" })).toBe("Deskripsi lengkap");
    expect(L.teksKegiatanHarian({ deskripsi: "", namaAktivitas: "Judul singkat" })).toBe("Judul singkat");
    expect(L.realisasiBulatPositif(1)).toBe("1");
    expect(L.realisasiBulatPositif("12")).toBe("12");
    expect(L.realisasiBulatPositif(0)).toBeNull();
    expect(L.realisasiBulatPositif(-3)).toBeNull();
    expect(L.realisasiBulatPositif(1.5)).toBeNull();
    expect(L.realisasiBulatPositif("1.5")).toBeNull();
    expect(L.realisasiBulatPositif("dua")).toBeNull();
    expect(L.realisasiBulatPositif(null)).toBeNull();
  });
});
