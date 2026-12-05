import type { HariLibur } from "./kalender";
import { rentangPeriode, type Periode } from "./periode";
import type { LogPohon, RhkPohon } from "./pohon";

export type PeranDemo = "asn" | "dosen";

export const TAHUN_DEMO = 2026;
export const HARI_INI_DEMO = "2026-10-15";
export const BATAS_SIMULASI_CATAT = 5;

export interface ProfilDemo {
  peran: PeranDemo;
  labelPeran: string;
  nama: string;
  nip: string;
  jabatan: string;
  unit_kerja: string;
  instansi: string;
  folder_drive_utama: string;
}

export interface RhkDemo extends RhkPohon {
  indikator: string[];
}

export interface LogDemo extends LogPohon {
  menunggu_rhk: boolean;
  diinput_portal_at: string | null;
}

export interface RealisasiDemo {
  rhk_id: string;
  periode: Periode;
  tahun: number;
  teks: string;
  sumber?: "tersimpan" | "simulasi";
}

export interface IngatanDemo {
  id: string;
  kategori: "kebiasaan" | "istilah" | "bukti";
  fakta: string;
}

export interface DrafEntriDemo {
  rhkCode: string | null;
  rhkId: string | null;
  tanggal: string;
  namaAktivitas: string;
  deskripsi: string;
  kuantitas: number | null;
  satuan: string | null;
  dokumenPendukung: string[];
  isHoliday: boolean;
  tersimpan?: boolean;
}

export interface PesanChatDemo {
  id: string;
  peran: "pengguna" | "asisten";
  teks: string;
  entri?: DrafEntriDemo[];
  perkiraanKredit?: number;
}

export interface ContohCeritaDemo {
  judul: string;
  cerita: string;
  entri: Omit<DrafEntriDemo, "tersimpan">[];
  balasan: string;
}

export interface DatasetDemo {
  profil: ProfilDemo;
  rhk: RhkDemo[];
  logs: LogDemo[];
  realisasi: RealisasiDemo[];
  ingatan: IngatanDemo[];
  chatAwal: PesanChatDemo[];
  contohCerita: ContohCeritaDemo[];
}

export const LIBUR_DEMO: HariLibur[] = [
  { tanggal: "2026-10-05", nama: "Cuti Bersama Contoh", jenis: "cuti_bersama" },
  { tanggal: "2026-10-28", nama: "Peringatan Hari Sumpah Pemuda (Contoh)", jenis: "nasional" },
];

function buatDatasetAsn(): DatasetDemo {
  const rhk: RhkDemo[] = [
    {
      id: "demo-asn-u1",
      code: "U-1",
      jenis: "Utama",
      short_title: "Telaahan Staf & Kebijakan Layanan",
      title: "Tersusunnya dokumen telaahan staf dan analisis kebijakan tata kelola layanan organisasi",
      indikator: ["Jumlah dokumen telaahan staf tata kelola layanan", "Ketepatan waktu penyelesaian telaahan"],
      target_deskripsi: "12 Dokumen per tahun",
      default_satuan: "Dokumen",
      penugasan_dari: ["Kepala Bagian Organisasi & Tata Laksana"],
      link_bukti: "https://drive.google.com/drive/folders/demo-asn-u1",
    },
    {
      id: "demo-asn-u2",
      code: "U-2",
      jenis: "Utama",
      short_title: "Pemutakhiran SOP Layanan Unit",
      title: "Terlaksananya penyusunan dan evaluasi Standar Operasional Prosedur (SOP) layanan unit kerja",
      indikator: ["Jumlah rancangan SOP yang dimutakhirkan"],
      target_deskripsi: "8 Dokumen SOP per tahun",
      default_satuan: "Dokumen",
      penugasan_dari: ["Kepala Bagian Organisasi & Tata Laksana"],
      link_bukti: "https://drive.google.com/drive/folders/demo-asn-u2",
    },
    {
      id: "demo-asn-u3",
      code: "U-3",
      jenis: "Utama",
      short_title: "Fasilitasi Rapat & Koordinasi Lintas Unit",
      title: "Terlaksananya koordinasi, asistensi, dan rapat teknis penataan kelembagaan lintas unit",
      indikator: ["Jumlah kegiatan rapat koordinasi dan asistensi"],
      target_deskripsi: "24 Kegiatan per tahun",
      default_satuan: "Kegiatan",
      penugasan_dari: ["Sekretaris Daerah"],
      link_bukti: "https://drive.google.com/drive/folders/demo-asn-u3",
    },
    {
      id: "demo-asn-u4",
      code: "U-4",
      jenis: "Utama",
      short_title: "Evaluasi Kinerja & Layanan Publik",
      title: "Tersusunnya laporan pemantauan dan evaluasi indeks kepuasan masyarakat serta akuntabilitas kinerja",
      indikator: ["Jumlah laporan evaluasi triwulanan"],
      target_deskripsi: "4 Laporan per tahun",
      default_satuan: "Laporan",
      penugasan_dari: ["Kepala Bagian Organisasi & Tata Laksana"],
      link_bukti: "https://drive.google.com/drive/folders/demo-asn-u4",
    },
    {
      id: "demo-asn-t1",
      code: "T-1",
      jenis: "Tambahan",
      short_title: "Tim Reformasi Birokrasi Internal",
      title: "Keikutsertaan aktif dalam Tim Kerja Zona Integritas dan Reformasi Birokrasi perangkat daerah",
      indikator: ["Jumlah kegiatan tim kerja Zona Integritas"],
      target_deskripsi: "6 Kegiatan per tahun",
      default_satuan: "Kegiatan",
      penugasan_dari: ["Ketua Tim Reformasi Birokrasi"],
      link_bukti: null,
    },
    {
      id: "demo-asn-t2",
      code: "T-2",
      jenis: "Tambahan",
      short_title: "Pengembangan Kompetensi Teknis ASN",
      title: "Mengikuti pelatihan, bimbingan teknis, atau seminar peningkatan kompetensi analis kebijakan",
      indikator: ["Jumlah sertifikat atau kegiatan bimtek"],
      target_deskripsi: "20 JP / 3 Kegiatan",
      default_satuan: "Kegiatan",
      penugasan_dari: ["BPSDM Provinsi Contoh"],
      link_bukti: null,
    },
  ];

  const logs: LogDemo[] = [
    {
      id: "demo-asn-log-1",
      tanggal: "2026-01-14",
      rhk_id: "demo-asn-u1",
      indikator_teks: "Jumlah dokumen telaahan staf tata kelola layanan",
      nama_aktivitas: "Menyusun telaahan staf penyederhanaan alur perizinan layanan terpadu",
      deskripsi: "Menganalisis hambatan waktu layanan pada loket perizinan dan menyusun rekomendasi alur baru dalam 1 dokumen telaahan staf.",
      kuantitas: 1,
      satuan: "Dokumen",
      dokumen_pendukung: ["Naskah Telaahan Staf", "Nota Dinas"],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: false,
      diinput_portal_at: "2026-01-15T09:10:00Z",
    },
    {
      id: "demo-asn-log-2",
      tanggal: "2026-01-27",
      rhk_id: "demo-asn-u2",
      indikator_teks: "Jumlah rancangan SOP yang dimutakhirkan",
      nama_aktivitas: "Memutakhirkan draf SOP pelayanan surat masuk dan disposisi elektronik",
      deskripsi: "Merevisi bagan alir SOP disposisi elektronik agar selaras dengan sistem persuratan terbaru unit kerja.",
      kuantitas: 1,
      satuan: "Dokumen",
      dokumen_pendukung: ["Draf SOP", "Matriks Perubahan"],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: false,
      diinput_portal_at: "2026-01-28T08:30:00Z",
    },
    {
      id: "demo-asn-log-3",
      tanggal: "2026-02-11",
      rhk_id: "demo-asn-u3",
      indikator_teks: "Jumlah kegiatan rapat koordinasi dan asistensi",
      nama_aktivitas: "Rapat koordinasi evaluasi peta proses bisnis bersama 4 bidang teknis",
      deskripsi: "Memfasilitasi penyelarasan peta proses bisnis lintas bidang dan merangkum daftar tindak lanjut unit.",
      kuantitas: 1,
      satuan: "Kegiatan",
      dokumen_pendukung: ["Daftar Hadir", "Notula Rapat"],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: false,
      diinput_portal_at: "2026-02-12T10:00:00Z",
    },
    {
      id: "demo-asn-log-4",
      tanggal: "2026-03-19",
      rhk_id: "demo-asn-u4",
      indikator_teks: "Jumlah laporan evaluasi triwulanan",
      nama_aktivitas: "Menyusun laporan rekapitulasi survei kepuasan masyarakat TW1",
      deskripsi: "Mengolah hasil kuesioner 120 responden layanan unit dan menyusun laporan evaluasi layanan Triwulan I.",
      kuantitas: 1,
      satuan: "Laporan",
      dokumen_pendukung: ["Laporan SKM TW1"],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: false,
      diinput_portal_at: "2026-03-25T14:20:00Z",
    },
    {
      id: "demo-asn-log-5",
      tanggal: "2026-04-09",
      rhk_id: "demo-asn-u1",
      indikator_teks: "Jumlah dokumen telaahan staf tata kelola layanan",
      nama_aktivitas: "Menyusun telaahan staf penyesuaian standar waktu layanan konsultasi",
      deskripsi: "Menyusun kajian beban kerja petugas loket dan usulan standar waktu tunggu maksimal 15 menit.",
      kuantitas: 1,
      satuan: "Dokumen",
      dokumen_pendukung: ["Naskah Telaahan Staf"],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: false,
      diinput_portal_at: "2026-04-10T09:00:00Z",
    },
    {
      id: "demo-asn-log-6",
      tanggal: "2026-04-22",
      rhk_id: "demo-asn-u2",
      indikator_teks: "Jumlah rancangan SOP yang dimutakhirkan",
      nama_aktivitas: "Finalisasi 2 dokumen SOP penanganan pengaduan dan konsultasi publik",
      deskripsi: "Menyelesaikan penyelarasan indikator mutu pada SOP pengaduan masyarakat serta SOP konsultasi publik.",
      kuantitas: 2,
      satuan: "Dokumen",
      dokumen_pendukung: ["Dokumen SOP Final", "Berita Acara"],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: false,
      diinput_portal_at: "2026-04-25T11:00:00Z",
    },
    {
      id: "demo-asn-log-7",
      tanggal: "2026-05-14",
      rhk_id: "demo-asn-t1",
      indikator_teks: "Jumlah kegiatan tim kerja Zona Integritas",
      nama_aktivitas: "Rapat pemenuhan dokumen eviden area tata laksana Zona Integritas",
      deskripsi: "Menginventarisasi dokumen bukti dukung area penataan tata laksana bersama pokja Zona Integritas.",
      kuantitas: 1,
      satuan: "Kegiatan",
      dokumen_pendukung: ["Daftar Hadir", "Matriks Eviden"],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: false,
      diinput_portal_at: "2026-05-15T13:15:00Z",
    },
    {
      id: "demo-asn-log-8",
      tanggal: "2026-06-18",
      rhk_id: "demo-asn-u4",
      indikator_teks: "Jumlah laporan evaluasi triwulanan",
      nama_aktivitas: "Menyusun laporan evaluasi kinerja dan kepuasan layanan TW2",
      deskripsi: "Menghimpun capaian indikator kinerja utama unit pada semester I beserta tindak lanjut perbaikan layanan.",
      kuantitas: 1,
      satuan: "Laporan",
      dokumen_pendukung: ["Laporan Evaluasi TW2"],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: false,
      diinput_portal_at: "2026-06-24T15:00:00Z",
    },
    {
      id: "demo-asn-log-9",
      tanggal: "2026-07-08",
      rhk_id: "demo-asn-u1",
      indikator_teks: "Jumlah dokumen telaahan staf tata kelola layanan",
      nama_aktivitas: "Menyusun telaahan staf integrasi layanan arsip digital perangkat daerah",
      deskripsi: "Mengidentifikasi kebutuhan klasifikasi arsip dan menyusun naskah telaahan staf integrasi layanan.",
      kuantitas: 1,
      satuan: "Dokumen",
      dokumen_pendukung: ["Naskah Telaahan Staf", "Nota Dinas"],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: false,
      diinput_portal_at: "2026-07-10T08:45:00Z",
    },
    {
      id: "demo-asn-log-10",
      tanggal: "2026-07-23",
      rhk_id: "demo-asn-u3",
      indikator_teks: "Jumlah kegiatan rapat koordinasi dan asistensi",
      nama_aktivitas: "Asistensi penyusunan SOP mikro pada unit pelaksana teknis",
      deskripsi: "Memberikan pendampingan teknis penyusunan bagan alir dan standar waktu kepada 3 kepala subbagian UPT.",
      kuantitas: 1,
      satuan: "Kegiatan",
      dokumen_pendukung: ["Notula Asistensi", "Daftar Hadir"],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: false,
      diinput_portal_at: "2026-07-24T10:15:00Z",
    },
    {
      id: "demo-asn-log-11",
      tanggal: "2026-08-19",
      rhk_id: "demo-asn-t2",
      indikator_teks: "Jumlah sertifikat atau kegiatan bimtek",
      nama_aktivitas: "Mengikuti bimbingan teknis penyusunan naskah kebijakan berbasis data",
      deskripsi: "Menyelesaikan pelatihan 8 JP mengenai metode analisis dampak regulasi dan perumusan opsi kebijakan.",
      kuantitas: 1,
      satuan: "Kegiatan",
      dokumen_pendukung: ["Sertifikat Bimtek"],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: false,
      diinput_portal_at: "2026-08-21T09:00:00Z",
    },
    {
      id: "demo-asn-log-12",
      tanggal: "2026-09-22",
      rhk_id: "demo-asn-u4",
      indikator_teks: "Jumlah laporan evaluasi triwulanan",
      nama_aktivitas: "Menyusun laporan evaluasi tindak lanjut pengaduan layanan TW3",
      deskripsi: "Merekapitulasi 28 tiket pengaduan selama Triwulan III beserta tingkat penyelesaian tepat waktu.",
      kuantitas: 1,
      satuan: "Laporan",
      dokumen_pendukung: ["Laporan Evaluasi TW3"],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: false,
      diinput_portal_at: "2026-09-28T16:10:00Z",
    },
    {
      id: "demo-asn-log-13",
      tanggal: "2026-10-02",
      rhk_id: "demo-asn-u1",
      indikator_teks: "Jumlah dokumen telaahan staf tata kelola layanan",
      nama_aktivitas: "Menyusun telaahan staf penataan jadwal layanan publik akhir tahun",
      deskripsi: "Menyusun 2 opsi pengaturan jam layanan loket menjelang penutupan anggaran tahun berjalan.",
      kuantitas: 1,
      satuan: "Dokumen",
      dokumen_pendukung: ["Naskah Telaahan Staf"],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: false,
      diinput_portal_at: "2026-10-03T09:00:00Z",
    },
    {
      id: "demo-asn-log-14",
      tanggal: "2026-10-05",
      rhk_id: null,
      indikator_teks: null,
      nama_aktivitas: "Cuti bersama / hari libur kalender",
      deskripsi: "Tidak ada pelaksanaan tugas harian pada tanggal cuti bersama.",
      kuantitas: null,
      satuan: null,
      dokumen_pendukung: [],
      link_bukti: null,
      is_holiday: true,
      menunggu_rhk: false,
      diinput_portal_at: null,
    },
    {
      id: "demo-asn-log-15",
      tanggal: "2026-10-07",
      rhk_id: "demo-asn-u2",
      indikator_teks: "Jumlah rancangan SOP yang dimutakhirkan",
      nama_aktivitas: "Merevisi 2 draf SOP layanan legalisasi dan verifikasi berkas",
      deskripsi: "Menyederhanakan tahap verifikasi dokumen pemohon dan memperbarui estimasi waktu penyelesaian.",
      kuantitas: 2,
      satuan: "Dokumen",
      dokumen_pendukung: ["Draf SOP Revisi", "Catatan Review"],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: false,
      diinput_portal_at: null,
    },
    {
      id: "demo-asn-log-16",
      tanggal: "2026-10-09",
      rhk_id: "demo-asn-u3",
      indikator_teks: "Jumlah kegiatan rapat koordinasi dan asistensi",
      nama_aktivitas: "Rapat koordinasi finalisasi pedoman layanan antarbidang",
      deskripsi: "Membahas kesepakatan standar layanan bersama kepala subbagian dan admin layanan tiap bidang.",
      kuantitas: 1,
      satuan: "Kegiatan",
      dokumen_pendukung: ["Notula Rapat"],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: false,
      diinput_portal_at: null,
    },
    {
      id: "demo-asn-log-17",
      tanggal: "2026-10-12",
      rhk_id: null,
      indikator_teks: null,
      nama_aktivitas: "Koordinasi tindak lanjut temuan pengawasan kearsipan internal",
      deskripsi: "Mengikuti pembahasan matriks tindak lanjut tata kelola arsip dinamis sebelum dipetakan ke RHK terkait.",
      kuantitas: 1,
      satuan: "Kegiatan",
      dokumen_pendukung: [],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: true,
      diinput_portal_at: null,
    },
    {
      id: "demo-asn-log-18",
      tanggal: "2026-10-14",
      rhk_id: null,
      indikator_teks: null,
      nama_aktivitas: "Pendampingan penyusunan standar pelayanan minimal loket daerah",
      deskripsi: "Membantu peninjauan indikator standar pelayanan unit baru (menunggu pemetaan RHK).",
      kuantitas: 1,
      satuan: "Kegiatan",
      dokumen_pendukung: [],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: true,
      diinput_portal_at: null,
    },
  ];

  const realisasi: RealisasiDemo[] = [
    {
      rhk_id: "demo-asn-u1",
      periode: "TW1",
      tahun: TAHUN_DEMO,
      teks: "Tersusun 1 dokumen telaahan staf penyederhanaan alur perizinan layanan terpadu sesuai jadwal triwulan I. Bukti: Naskah Telaahan Staf dan Nota Dinas.",
      sumber: "tersimpan",
    },
    {
      rhk_id: "demo-asn-u2",
      periode: "TW1",
      tahun: TAHUN_DEMO,
      teks: "Dimutakhirkan 1 dokumen SOP pelayanan surat masuk dan disposisi elektronik sesuai sistem persuratan terbaru. Bukti: Draf SOP dan Matriks Perubahan.",
      sumber: "tersimpan",
    },
    {
      rhk_id: "demo-asn-u4",
      periode: "TW1",
      tahun: TAHUN_DEMO,
      teks: "Tersusun 1 laporan evaluasi survei kepuasan masyarakat TW1 dari pengolahan 120 responden layanan unit. Bukti: Laporan SKM TW1.",
      sumber: "tersimpan",
    },
    {
      rhk_id: "demo-asn-u1",
      periode: "TW2",
      tahun: TAHUN_DEMO,
      teks: "Tersusun 1 dokumen telaahan staf penyesuaian standar waktu layanan konsultasi unit. Bukti: Naskah Telaahan Staf.",
      sumber: "tersimpan",
    },
    {
      rhk_id: "demo-asn-u2",
      periode: "TW2",
      tahun: TAHUN_DEMO,
      teks: "Diselesaikan 2 dokumen SOP final penanganan pengaduan dan konsultasi publik. Bukti: Dokumen SOP Final dan Berita Acara.",
      sumber: "tersimpan",
    },
    {
      rhk_id: "demo-asn-u4",
      periode: "TW2",
      tahun: TAHUN_DEMO,
      teks: "Tersusun 1 laporan evaluasi kinerja dan kepuasan layanan TW2 beserta tindak lanjut perbaikan layanan. Bukti: Laporan Evaluasi TW2.",
      sumber: "tersimpan",
    },
    {
      rhk_id: "demo-asn-u1",
      periode: "TW3",
      tahun: TAHUN_DEMO,
      teks: "Tersusun 1 dokumen telaahan staf integrasi layanan arsip digital perangkat daerah. Bukti: Naskah Telaahan Staf dan Nota Dinas.",
      sumber: "tersimpan",
    },
    {
      rhk_id: "demo-asn-u3",
      periode: "TW3",
      tahun: TAHUN_DEMO,
      teks: "Dilaksanakan 1 kegiatan asistensi penyusunan SOP mikro bagi 3 kepala subbagian unit pelaksana teknis. Bukti: Notula Asistensi dan Daftar Hadir.",
      sumber: "tersimpan",
    },
    {
      rhk_id: "demo-asn-u4",
      periode: "TW3",
      tahun: TAHUN_DEMO,
      teks: "Tersusun 1 laporan evaluasi tindak lanjut 28 tiket pengaduan layanan selama Triwulan III. Bukti: Laporan Evaluasi TW3.",
      sumber: "tersimpan",
    },
  ];

  const ingatan: IngatanDemo[] = [
    { id: "ing-asn-1", kategori: "istilah", fakta: "Rapat koordinasi tata kelola dan proses bisnis lintas bidang masuk ke RHK U-3." },
    { id: "ing-asn-2", kategori: "bukti", fakta: "Telaahan staf selalu melampirkan Naskah Telaahan Staf dan Nota Dinas di folder Drive." },
    { id: "ing-asn-3", kategori: "kebiasaan", fakta: "Pemutakhiran SOP memakai satuan Dokumen sesuai template Bagian Organisasi." },
  ];

  const contohCerita: ContohCeritaDemo[] = [
    {
      judul: "Telaahan staf & rapat SOP",
      cerita: "Tadi pagi menyelesaikan 2 telaahan staf tata kelola layanan, terus siang rapat koordinasi pemutakhiran SOP dengan bidang teknis.",
      balasan: "Simulasi AI memetakan 2 kegiatan dari cerita Anda ke RHK U-1 dan U-3. Periksa kembali lalu tekan Setujui & Simpan.",
      entri: [
        {
          rhkCode: "U-1",
          rhkId: "demo-asn-u1",
          tanggal: HARI_INI_DEMO,
          namaAktivitas: "Menyusun telaahan staf peningkatan tata kelola layanan unit",
          deskripsi: "Menyelesaikan 2 naskah telaahan staf terkait peningkatan tata kelola layanan sesuai kebutuhan unit kerja.",
          kuantitas: 2,
          satuan: "Dokumen",
          dokumenPendukung: ["Naskah Telaahan Staf", "Nota Dinas"],
          isHoliday: false,
        },
        {
          rhkCode: "U-3",
          rhkId: "demo-asn-u3",
          tanggal: HARI_INI_DEMO,
          namaAktivitas: "Rapat koordinasi pemutakhiran SOP bersama bidang teknis",
          deskripsi: "Melaksanakan rapat koordinasi pembahasan revisi dan pemutakhiran SOP layanan bersama perwakilan bidang teknis.",
          kuantitas: 1,
          satuan: "Kegiatan",
          dokumenPendukung: ["Daftar Hadir", "Notula Rapat"],
          isHoliday: false,
        },
      ],
    },
    {
      judul: "Revisi SOP layanan",
      cerita: "Hari ini memutakhirkan 1 dokumen SOP alur pelayanan pengaduan daring agar lebih ringkas.",
      balasan: "Simulasi AI memetakan kegiatan ke RHK U-2 (Pemutakhiran SOP Layanan Unit).",
      entri: [
        {
          rhkCode: "U-2",
          rhkId: "demo-asn-u2",
          tanggal: HARI_INI_DEMO,
          namaAktivitas: "Memutakhirkan dokumen SOP alur pelayanan pengaduan daring",
          deskripsi: "Merevisi langkah alur pelayanan pengaduan daring agar waktu tanggap unit kerja lebih ringkas dan terukur.",
          kuantitas: 1,
          satuan: "Dokumen",
          dokumenPendukung: ["Draf SOP", "Matriks Perubahan"],
          isHoliday: false,
        },
      ],
    },
    {
      judul: "Bimtek analis kebijakan",
      cerita: "Mengikuti bimbingan teknis penyusunan evaluasi kebijakan publik selama 1 sesi penuh.",
      balasan: "Simulasi AI mengarahkan kegiatan pengembangan kompetensi ini ke RHK Tambahan T-2.",
      entri: [
        {
          rhkCode: "T-2",
          rhkId: "demo-asn-t2",
          tanggal: HARI_INI_DEMO,
          namaAktivitas: "Mengikuti bimbingan teknis penyusunan evaluasi kebijakan publik",
          deskripsi: "Berpartisipasi dalam kegiatan bimbingan teknis peningkatan kompetensi analis kebijakan publik.",
          kuantitas: 1,
          satuan: "Kegiatan",
          dokumenPendukung: ["Sertifikat / Daftar Hadir Bimtek"],
          isHoliday: false,
        },
      ],
    },
  ];

  const chatAwal: PesanChatDemo[] = [
    {
      id: "demo-asn-chat-1",
      peran: "pengguna",
      teks: "Kemarin menyelesaikan revisi 2 draf SOP layanan legalisasi dan verifikasi berkas.",
    },
    {
      id: "demo-asn-chat-2",
      peran: "asisten",
      teks: "Draf log sudah disusun berdasarkan RHK U-2. Anda dapat memeriksa lalu menyetujui draf di bawah, atau coba kirim cerita baru.",
      perkiraanKredit: 2,
      entri: [
        {
          rhkCode: "U-2",
          rhkId: "demo-asn-u2",
          tanggal: "2026-10-07",
          namaAktivitas: "Merevisi 2 draf SOP layanan legalisasi dan verifikasi berkas",
          deskripsi: "Menyederhanakan tahap verifikasi dokumen pemohon dan memperbarui estimasi waktu penyelesaian.",
          kuantitas: 2,
          satuan: "Dokumen",
          dokumenPendukung: ["Draf SOP Revisi", "Catatan Review"],
          isHoliday: false,
          tersimpan: true,
        },
      ],
    },
  ];

  return {
    profil: {
      peran: "asn",
      labelPeran: "ASN Fungsional & Pelaksana",
      nama: "Rina Kartika, S.E.",
      nip: "199001012019032001",
      jabatan: "Analis Kebijakan Ahli Muda",
      unit_kerja: "Bagian Organisasi & Tata Laksana",
      instansi: "Pemerintah Daerah Contoh",
      folder_drive_utama: "https://drive.google.com/drive/folders/demo-asn-skp-2026",
    },
    rhk,
    logs,
    realisasi,
    ingatan,
    chatAwal,
    contohCerita,
  };
}

function buatDatasetDosen(): DatasetDemo {
  const rhk: RhkDemo[] = [
    {
      id: "demo-dsn-u1",
      code: "U-1",
      jenis: "Utama",
      short_title: "Pelaksanaan Perkuliahan & Bimbingan",
      title: "Terlaksananya perkuliahan tatap muka, praktikum, dan pembimbingan tugas akhir mahasiswa program sarjana",
      indikator: ["Jumlah pertemuan perkuliahan mata kuliah diampu", "Ketepatan pengisian BAP dan presensi"],
      target_deskripsi: "12 SKS / 28 Pertemuan per semester",
      default_satuan: "Pertemuan",
      penugasan_dari: ["Dekan Fakultas Ilmu Komputer"],
      link_bukti: "https://drive.google.com/drive/folders/demo-dosen-u1",
    },
    {
      id: "demo-dsn-u2",
      code: "U-2",
      jenis: "Utama",
      short_title: "Penelitian & Publikasi Ilmiah",
      title: "Tersusunnya artikel ilmiah hasil penelitian terapan pada jurnal terakreditasi nasional atau internasional",
      indikator: ["Jumlah draf atau naskah artikel ilmiah penelitian"],
      target_deskripsi: "2 Naskah artikel per tahun",
      default_satuan: "Naskah",
      penugasan_dari: ["Ketua LPPM Universitas Contoh"],
      link_bukti: "https://drive.google.com/drive/folders/demo-dosen-u2",
    },
    {
      id: "demo-dsn-u3",
      code: "U-3",
      jenis: "Utama",
      short_title: "Pengabdian kepada Masyarakat",
      title: "Terlaksananya kegiatan pendampingan digitalisasi administrasi desa dan UMKM binaan program studi",
      indikator: ["Jumlah kegiatan pelatihan dan pendampingan masyarakat"],
      target_deskripsi: "4 Kegiatan per tahun",
      default_satuan: "Kegiatan",
      penugasan_dari: ["Ketua LPPM Universitas Contoh"],
      link_bukti: "https://drive.google.com/drive/folders/demo-dosen-u3",
    },
    {
      id: "demo-dsn-u4",
      code: "U-4",
      jenis: "Utama",
      short_title: "Evaluasi Pembelajaran & RPS",
      title: "Tersusunnya Rencana Pembelajaran Semester (RPS) dan evaluasi capaian pembelajaran lulusan",
      indikator: ["Jumlah dokumen RPS dan laporan evaluasi mata kuliah"],
      target_deskripsi: "4 Dokumen per tahun",
      default_satuan: "Dokumen",
      penugasan_dari: ["Ketua Program Studi Sistem Informasi"],
      link_bukti: "https://drive.google.com/drive/folders/demo-dosen-u4",
    },
    {
      id: "demo-dsn-t1",
      code: "T-1",
      jenis: "Tambahan",
      short_title: "Tim Task Force Akreditasi Prodi",
      title: "Keanggotaan aktif pada Tim Penyusun Laporan Evaluasi Diri (LED) akreditasi program studi",
      indikator: ["Jumlah rapat dan draf borang kriteria akreditasi"],
      target_deskripsi: "8 Kegiatan per tahun",
      default_satuan: "Kegiatan",
      penugasan_dari: ["Ketua Program Studi Sistem Informasi"],
      link_bukti: null,
    },
    {
      id: "demo-dsn-t2",
      code: "T-2",
      jenis: "Tambahan",
      short_title: "Reviewer Jurnal & Seminar Nasional",
      title: "Melaksanakan penelaahan sejawat (peer review) naskah ilmiah untuk jurnal dan prosiding seminar",
      indikator: ["Jumlah naskah yang ditelaah"],
      target_deskripsi: "4 Naskah per tahun",
      default_satuan: "Naskah",
      penugasan_dari: ["Pengelola Jurnal Sistem Informasi"],
      link_bukti: null,
    },
  ];

  const logs: LogDemo[] = [
    {
      id: "demo-dsn-log-1",
      tanggal: "2026-01-19",
      rhk_id: "demo-dsn-u4",
      indikator_teks: "Jumlah dokumen RPS dan laporan evaluasi mata kuliah",
      nama_aktivitas: "Memutakhirkan 2 dokumen RPS mata kuliah Pengantar Statistika dan Basis Data",
      deskripsi: "Menyesuaikan capaian pembelajaran mata kuliah, rubrik penilaian proyek, dan daftar pustaka semester genap.",
      kuantitas: 2,
      satuan: "Dokumen",
      dokumen_pendukung: ["Dokumen RPS", "Pengesahan Prodi"],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: false,
      diinput_portal_at: "2026-01-20T08:00:00Z",
    },
    {
      id: "demo-dsn-log-2",
      tanggal: "2026-02-12",
      rhk_id: "demo-dsn-u1",
      indikator_teks: "Jumlah pertemuan perkuliahan mata kuliah diampu",
      nama_aktivitas: "Melaksanakan perkuliahan Pengantar Statistika Kelas B pertemuan 2",
      deskripsi: "Menyampaikan materi distribusi probabilitas dan latihan studi kasus kepada 38 mahasiswa.",
      kuantitas: 1,
      satuan: "Pertemuan",
      dokumen_pendukung: ["Presensi Mahasiswa", "BAP Akademik"],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: false,
      diinput_portal_at: "2026-02-13T10:20:00Z",
    },
    {
      id: "demo-dsn-log-3",
      tanggal: "2026-03-04",
      rhk_id: "demo-dsn-u2",
      indikator_teks: "Jumlah draf atau naskah artikel ilmiah penelitian",
      nama_aktivitas: "Menyusun bagian metodologi dan pengolahan data draf artikel jurnal",
      deskripsi: "Mengolah hasil pengujian model klasifikasi dokumen kinerja serta menyusun tabel evaluasi untuk naskah jurnal.",
      kuantitas: 1,
      satuan: "Naskah",
      dokumen_pendukung: ["Draf Manuskrip Artikel"],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: false,
      diinput_portal_at: "2026-03-06T14:00:00Z",
    },
    {
      id: "demo-dsn-log-4",
      tanggal: "2026-03-18",
      rhk_id: "demo-dsn-t1",
      indikator_teks: "Jumlah rapat dan draf borang kriteria akreditasi",
      nama_aktivitas: "Rapat tim task force akreditasi membahas pemutakhiran data LED kriteria 4",
      deskripsi: "Memverifikasi tabel rasio dosen-mahasiswa dan publikasi dosen tetap program studi.",
      kuantitas: 1,
      satuan: "Kegiatan",
      dokumen_pendukung: ["Notula Rapat", "Draf LED Kriteria 4"],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: false,
      diinput_portal_at: "2026-03-20T09:15:00Z",
    },
    {
      id: "demo-dsn-log-5",
      tanggal: "2026-04-15",
      rhk_id: "demo-dsn-u1",
      indikator_teks: "Jumlah pertemuan perkuliahan mata kuliah diampu",
      nama_aktivitas: "Melaksanakan praktikum Basis Data Lanjut dan bimbingan proyek kelompok",
      deskripsi: "Membimbing perancangan skema relasional dan optimasi indeks pada 10 kelompok praktikum.",
      kuantitas: 2,
      satuan: "Pertemuan",
      dokumen_pendukung: ["Presensi Praktikum", "BAP Akademik"],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: false,
      diinput_portal_at: "2026-04-16T11:30:00Z",
    },
    {
      id: "demo-dsn-log-6",
      tanggal: "2026-05-07",
      rhk_id: "demo-dsn-u3",
      indikator_teks: "Jumlah kegiatan pelatihan dan pendampingan masyarakat",
      nama_aktivitas: "Pelatihan pencatatan keuangan digital untuk 20 pelaku UMKM desa mitra",
      deskripsi: "Memberikan pendampingan penggunaan buku kas digital sederhana bersama 3 mahasiswa KKN tematik.",
      kuantitas: 1,
      satuan: "Kegiatan",
      dokumen_pendukung: ["Daftar Hadir", "Laporan Pengabdian", "Dokumentasi"],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: false,
      diinput_portal_at: "2026-05-09T13:00:00Z",
    },
    {
      id: "demo-dsn-log-7",
      tanggal: "2026-06-11",
      rhk_id: "demo-dsn-t2",
      indikator_teks: "Jumlah naskah yang ditelaah",
      nama_aktivitas: "Menelaah 2 naskah artikel untuk edisi Juni Jurnal Sistem Informasi",
      deskripsi: "Memberikan ulasan metodologi eksperimen, kejelasan evaluasi, dan kelayakan publikasi 2 manuskrip.",
      kuantitas: 2,
      satuan: "Naskah",
      dokumen_pendukung: ["Surat Tugas Reviewer", "Lembar Review"],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: false,
      diinput_portal_at: "2026-06-15T10:00:00Z",
    },
    {
      id: "demo-dsn-log-8",
      tanggal: "2026-06-25",
      rhk_id: "demo-dsn-u4",
      indikator_teks: "Jumlah dokumen RPS dan laporan evaluasi mata kuliah",
      nama_aktivitas: "Menyusun laporan evaluasi capaian pembelajaran semester genap",
      deskripsi: "Merekapitulasi distribusi nilai akhir dan ketercapaian CPMK pada 2 mata kuliah yang diampu.",
      kuantitas: 1,
      satuan: "Dokumen",
      dokumen_pendukung: ["Laporan Evaluasi Pembelajaran"],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: false,
      diinput_portal_at: "2026-06-27T15:40:00Z",
    },
    {
      id: "demo-dsn-log-9",
      tanggal: "2026-07-16",
      rhk_id: "demo-dsn-u2",
      indikator_teks: "Jumlah draf atau naskah artikel ilmiah penelitian",
      nama_aktivitas: "Mengirimkan revisi mayor naskah penelitian ke jurnal terakreditasi SINTA 2",
      deskripsi: "Melengkapi uji ablasi tambahan sesuai komentar mitra bestari dan mengunggah naskah revisi beserta surat tanggapan.",
      kuantitas: 1,
      satuan: "Naskah",
      dokumen_pendukung: ["Bukti Submit OJS", "Response to Reviewers"],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: false,
      diinput_portal_at: "2026-07-17T09:10:00Z",
    },
    {
      id: "demo-dsn-log-10",
      tanggal: "2026-08-20",
      rhk_id: "demo-dsn-u3",
      indikator_teks: "Jumlah kegiatan pelatihan dan pendampingan masyarakat",
      nama_aktivitas: "Pendampingan tata kelola arsip layanan surat desa binaan",
      deskripsi: "Membantu perangkat desa menyusun formulir arsip digital berbasis spreadsheet dan folder daring.",
      kuantitas: 1,
      satuan: "Kegiatan",
      dokumen_pendukung: ["Berita Acara", "Daftar Hadir"],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: false,
      diinput_portal_at: "2026-08-22T11:00:00Z",
    },
    {
      id: "demo-dsn-log-11",
      tanggal: "2026-09-10",
      rhk_id: "demo-dsn-u1",
      indikator_teks: "Jumlah pertemuan perkuliahan mata kuliah diampu",
      nama_aktivitas: "Melaksanakan perkuliahan Pengantar Statistika Kelas A & B minggu ke-2",
      deskripsi: "Membahas ukuran pemusatan dan penyebaran data pada dua kelas paralel semester gasal.",
      kuantitas: 2,
      satuan: "Pertemuan",
      dokumen_pendukung: ["Presensi", "BAP Akademik"],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: false,
      diinput_portal_at: "2026-09-12T08:40:00Z",
    },
    {
      id: "demo-dsn-log-12",
      tanggal: "2026-09-24",
      rhk_id: "demo-dsn-t1",
      indikator_teks: "Jumlah rapat dan draf borang kriteria akreditasi",
      nama_aktivitas: "Finalisasi lampiran bukti dukung kriteria 5 dan 6 LED akreditasi",
      deskripsi: "Menyusun daftar tautan dokumen kurikulum, RPS, dan laporan tracer study untuk unggahan borang.",
      kuantitas: 1,
      satuan: "Kegiatan",
      dokumen_pendukung: ["Draf LED", "Matriks Eviden"],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: false,
      diinput_portal_at: "2026-09-26T14:20:00Z",
    },
    {
      id: "demo-dsn-log-13",
      tanggal: "2026-10-01",
      rhk_id: "demo-dsn-u1",
      indikator_teks: "Jumlah pertemuan perkuliahan mata kuliah diampu",
      nama_aktivitas: "Mengajar Pengantar Statistika Kelas B pertemuan 5 dan diskusi tugas",
      deskripsi: "Membahas teknik pengambilan sampel acak terstratifikasi serta memberi umpan balik rancangan survei mahasiswa.",
      kuantitas: 1,
      satuan: "Pertemuan",
      dokumen_pendukung: ["Presensi Mahasiswa", "BAP Akademik"],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: false,
      diinput_portal_at: "2026-10-02T09:00:00Z",
    },
    {
      id: "demo-dsn-log-14",
      tanggal: "2026-10-05",
      rhk_id: null,
      indikator_teks: null,
      nama_aktivitas: "Cuti bersama / hari libur kalender",
      deskripsi: "Tidak ada perkuliahan atau aktivitas kedinasan pada tanggal cuti bersama.",
      kuantitas: null,
      satuan: null,
      dokumen_pendukung: [],
      link_bukti: null,
      is_holiday: true,
      menunggu_rhk: false,
      diinput_portal_at: null,
    },
    {
      id: "demo-dsn-log-15",
      tanggal: "2026-10-08",
      rhk_id: "demo-dsn-u1",
      indikator_teks: "Jumlah pertemuan perkuliahan mata kuliah diampu",
      nama_aktivitas: "Membimbing 4 mahasiswa tugas akhir tahap penyusunan bab metodologi",
      deskripsi: "Meninjau kerangka eksperimen, instrumen pengujian, dan jadwal pengumpulan data mahasiswa bimbingan.",
      kuantitas: 4,
      satuan: "Pertemuan",
      dokumen_pendukung: ["Kartu Bimbingan Skripsi"],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: false,
      diinput_portal_at: null,
    },
    {
      id: "demo-dsn-log-16",
      tanggal: "2026-10-10",
      rhk_id: "demo-dsn-t1",
      indikator_teks: "Jumlah rapat dan draf borang kriteria akreditasi",
      nama_aktivitas: "Rapat simulasi asesmen lapangan bersama tim penjaminan mutu fakultas",
      deskripsi: "Menyelaraskan paparan pimpinan prodi dan memeriksa kelengkapan dokumen verifikasi lapangan.",
      kuantitas: 1,
      satuan: "Kegiatan",
      dokumen_pendukung: ["Daftar Hadir", "Notula Rapat"],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: false,
      diinput_portal_at: null,
    },
    {
      id: "demo-dsn-log-17",
      tanggal: "2026-10-12",
      rhk_id: null,
      indikator_teks: null,
      nama_aktivitas: "Menjadi narasumber lokakarya penyusunan instrumen evaluasi dosen",
      deskripsi: "Membagikan praktik penyusunan rubrik evaluasi berbasis capaian pembelajaran (menunggu pemetaan RHK).",
      kuantitas: 1,
      satuan: "Kegiatan",
      dokumen_pendukung: [],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: true,
      diinput_portal_at: null,
    },
    {
      id: "demo-dsn-log-18",
      tanggal: "2026-10-14",
      rhk_id: null,
      indikator_teks: null,
      nama_aktivitas: "Meninjau 1 naskah prosiding seminar nasional teknologi informasi",
      deskripsi: "Menyusun komentar penelaahan untuk satu makalah jalur sistem informasi (menunggu pemetaan RHK).",
      kuantitas: 1,
      satuan: "Naskah",
      dokumen_pendukung: [],
      link_bukti: null,
      is_holiday: false,
      menunggu_rhk: true,
      diinput_portal_at: null,
    },
  ];

  const realisasi: RealisasiDemo[] = [
    {
      rhk_id: "demo-dsn-u1",
      periode: "TW1",
      tahun: TAHUN_DEMO,
      teks: "Terlaksana 1 pertemuan perkuliahan Pengantar Statistika Kelas B beserta pengisian BAP dan presensi 38 mahasiswa. Bukti: Presensi Mahasiswa dan BAP Akademik.",
      sumber: "tersimpan",
    },
    {
      rhk_id: "demo-dsn-u2",
      periode: "TW1",
      tahun: TAHUN_DEMO,
      teks: "Tersusun 1 draf naskah artikel ilmiah mencakup bagian metodologi dan tabel hasil pengujian model. Bukti: Draf Manuskrip Artikel.",
      sumber: "tersimpan",
    },
    {
      rhk_id: "demo-dsn-u4",
      periode: "TW1",
      tahun: TAHUN_DEMO,
      teks: "Dimutakhirkan 2 dokumen RPS mata kuliah Pengantar Statistika dan Basis Data untuk semester genap. Bukti: Dokumen RPS dan Pengesahan Prodi.",
      sumber: "tersimpan",
    },
    {
      rhk_id: "demo-dsn-u1",
      periode: "TW2",
      tahun: TAHUN_DEMO,
      teks: "Terlaksana 2 sesi praktikum Basis Data Lanjut dan bimbingan proyek bagi 10 kelompok mahasiswa. Bukti: Presensi Praktikum dan BAP Akademik.",
      sumber: "tersimpan",
    },
    {
      rhk_id: "demo-dsn-u3",
      periode: "TW2",
      tahun: TAHUN_DEMO,
      teks: "Dilaksanakan 1 kegiatan pelatihan pencatatan keuangan digital bagi 20 pelaku UMKM desa mitra. Bukti: Daftar Hadir dan Laporan Pengabdian.",
      sumber: "tersimpan",
    },
    {
      rhk_id: "demo-dsn-u4",
      periode: "TW2",
      tahun: TAHUN_DEMO,
      teks: "Tersusun 1 laporan evaluasi capaian pembelajaran semester genap untuk 2 mata kuliah. Bukti: Laporan Evaluasi Pembelajaran.",
      sumber: "tersimpan",
    },
    {
      rhk_id: "demo-dsn-u1",
      periode: "TW3",
      tahun: TAHUN_DEMO,
      teks: "Terlaksana 2 pertemuan perkuliahan Pengantar Statistika Kelas A dan B pada awal semester gasal. Bukti: Presensi dan BAP Akademik.",
      sumber: "tersimpan",
    },
    {
      rhk_id: "demo-dsn-u2",
      periode: "TW3",
      tahun: TAHUN_DEMO,
      teks: "Dikirimkan 1 naskah revisi mayor artikel penelitian ke jurnal terakreditasi SINTA 2 lengkap dengan tanggapan reviewer. Bukti: Bukti Submit OJS dan Response to Reviewers.",
      sumber: "tersimpan",
    },
    {
      rhk_id: "demo-dsn-u3",
      periode: "TW3",
      tahun: TAHUN_DEMO,
      teks: "Dilaksanakan 1 kegiatan pendampingan tata kelola arsip layanan surat desa binaan. Bukti: Berita Acara dan Daftar Hadir.",
      sumber: "tersimpan",
    },
  ];

  const ingatan: IngatanDemo[] = [
    { id: "ing-dsn-1", kategori: "istilah", fakta: "Mengajar Pengantar Statistika, Basis Data, dan bimbingan skripsi masuk ke RHK U-1." },
    { id: "ing-dsn-2", kategori: "bukti", fakta: "Bukti kuliah tatap muka selalu berupa Presensi Mahasiswa dan BAP di sistem akademik." },
    { id: "ing-dsn-3", kategori: "kebiasaan", fakta: "Rapat penyusunan LED kriteria masuk ke RHK Tambahan T-1 (Task Force Akreditasi)." },
  ];

  const contohCerita: ContohCeritaDemo[] = [
    {
      judul: "Mengajar & rapat akreditasi",
      cerita: "Tadi pagi mengajar Pengantar Statistika kelas B, terus siang rapat tim akreditasi bahas perbaikan LED kriteria 4.",
      balasan: "Simulasi AI memetakan 2 kegiatan dari cerita Anda ke RHK U-1 dan T-1. Periksa kolom volume dan bukti sebelum disimpan.",
      entri: [
        {
          rhkCode: "U-1",
          rhkId: "demo-dsn-u1",
          tanggal: HARI_INI_DEMO,
          namaAktivitas: "Melaksanakan perkuliahan tatap muka Pengantar Statistika Kelas B",
          deskripsi: "Menyampaikan materi perkuliahan Pengantar Statistika Kelas B sesuai RPS dan mengisi berita acara perkuliahan.",
          kuantitas: 1,
          satuan: "Pertemuan",
          dokumenPendukung: ["Presensi Mahasiswa", "BAP Akademik"],
          isHoliday: false,
        },
        {
          rhkCode: "T-1",
          rhkId: "demo-dsn-t1",
          tanggal: HARI_INI_DEMO,
          namaAktivitas: "Rapat Tim Akreditasi: pemutakhiran data LED Kriteria 4",
          deskripsi: "Mengikuti rapat koordinasi tim task force akreditasi prodi untuk pemutakhiran data Laporan Evaluasi Diri Kriteria 4.",
          kuantitas: 1,
          satuan: "Kegiatan",
          dokumenPendukung: ["Notula Rapat", "Draf LED"],
          isHoliday: false,
        },
      ],
    },
    {
      judul: "Bimbingan tugas akhir",
      cerita: "Sore ini membimbing 3 mahasiswa skripsi memeriksa hasil olah data dan bab pembahasan.",
      balasan: "Simulasi AI memetakan bimbingan skripsi ke RHK U-1 dengan satuan Pertemuan.",
      entri: [
        {
          rhkCode: "U-1",
          rhkId: "demo-dsn-u1",
          tanggal: HARI_INI_DEMO,
          namaAktivitas: "Membimbing 3 mahasiswa skripsi tahap analisis hasil dan pembahasan",
          deskripsi: "Memberikan arahan atas hasil pengolahan data penelitian serta perbaikan struktur bab pembahasan skripsi.",
          kuantitas: 3,
          satuan: "Pertemuan",
          dokumenPendukung: ["Kartu Bimbingan Skripsi"],
          isHoliday: false,
        },
      ],
    },
    {
      judul: "Review naskah jurnal",
      cerita: "Menyelesaikan review 1 naskah artikel sistem informasi untuk jurnal nasional.",
      balasan: "Simulasi AI memetakan penelaahan naskah ilmiah ke RHK Tambahan T-2.",
      entri: [
        {
          rhkCode: "T-2",
          rhkId: "demo-dsn-t2",
          tanggal: HARI_INI_DEMO,
          namaAktivitas: "Menelaah 1 naskah artikel sistem informasi untuk jurnal nasional",
          deskripsi: "Melaksanakan peer review atas metode penelitian, kelengkapan hasil, dan kelayakan publikasi 1 naskah ilmiah.",
          kuantitas: 1,
          satuan: "Naskah",
          dokumenPendukung: ["Lembar Review", "Surat Tugas Reviewer"],
          isHoliday: false,
        },
      ],
    },
  ];

  const chatAwal: PesanChatDemo[] = [
    {
      id: "demo-dsn-chat-1",
      peran: "pengguna",
      teks: "Kemarin membimbing 4 mahasiswa tugas akhir tahap penyusunan bab metodologi.",
    },
    {
      id: "demo-dsn-chat-2",
      peran: "asisten",
      teks: "Draf log sudah disusun ke RHK U-1. Anda dapat meninjau draf di bawah atau mencoba contoh cerita baru.",
      perkiraanKredit: 2,
      entri: [
        {
          rhkCode: "U-1",
          rhkId: "demo-dsn-u1",
          tanggal: "2026-10-08",
          namaAktivitas: "Membimbing 4 mahasiswa tugas akhir tahap penyusunan bab metodologi",
          deskripsi: "Meninjau kerangka eksperimen, instrumen pengujian, dan jadwal pengumpulan data mahasiswa bimbingan.",
          kuantitas: 4,
          satuan: "Pertemuan",
          dokumenPendukung: ["Kartu Bimbingan Skripsi"],
          isHoliday: false,
          tersimpan: true,
        },
      ],
    },
  ];

  return {
    profil: {
      peran: "dosen",
      labelPeran: "Dosen ASN",
      nama: "Dr. Hendra Wijaya, M.T.",
      nip: "198805152018031001",
      jabatan: "Lektor",
      unit_kerja: "Program Studi Sistem Informasi",
      instansi: "Universitas Negeri Contoh",
      folder_drive_utama: "https://drive.google.com/drive/folders/demo-dosen-skp-2026",
    },
    rhk,
    logs,
    realisasi,
    ingatan,
    chatAwal,
    contohCerita,
  };
}

export function buatDatasetDemo(peran: PeranDemo): DatasetDemo {
  return peran === "dosen" ? buatDatasetDosen() : buatDatasetAsn();
}

function tokenKata(teks: string): Set<string> {
  return new Set(
    teks
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .split(" ")
      .filter((k) => k.length >= 3),
  );
}

function pilihRhkTerbaik(pesan: string, daftarRhk: RhkDemo[]): RhkDemo {
  const kataPesan = tokenKata(pesan);
  let terbaik = daftarRhk[0];
  let skorTerbaik = -1;
  for (const r of daftarRhk) {
    const kataRhk = tokenKata(`${r.short_title} ${r.title} ${r.indikator.join(" ")}`);
    let sama = 0;
    kataPesan.forEach((k) => {
      if (kataRhk.has(k)) sama++;
    });
    if (sama > skorTerbaik) {
      skorTerbaik = sama;
      terbaik = r;
    }
  }
  return terbaik;
}

export type HasilSimulasiCatat =
  | { jenis: "ingat"; fakta: string; balasan: string; perkiraanKredit: 0 }
  | { jenis: "draf"; balasan: string; entri: Omit<DrafEntriDemo, "tersimpan">[]; perkiraanKredit: number };

export function simulasikanCatatDemo(
  peran: PeranDemo,
  pesan: string,
  daftarRhk: RhkDemo[],
  hariIni: string = HARI_INI_DEMO,
): HasilSimulasiCatat {
  const bersih = pesan.trim();
  const cocokIngat = /^ingat\s*:\s*(.+)$/i.exec(bersih);
  if (cocokIngat) {
    const fakta = cocokIngat[1].trim();
    return {
      jenis: "ingat",
      fakta,
      balasan: `Tersimpan di ingatan demo: "${fakta}". Perintah ingat: selalu gratis dan tidak memotong kredit.`,
      perkiraanKredit: 0,
    };
  }

  const dataset = buatDatasetDemo(peran);
  const cocokContoh = dataset.contohCerita.find(
    (c) => c.cerita.trim().toLowerCase() === bersih.toLowerCase(),
  );
  if (cocokContoh) {
    return {
      jenis: "draf",
      balasan: cocokContoh.balasan,
      entri: cocokContoh.entri.map((e) => ({ ...e, tanggal: hariIni })),
      perkiraanKredit: 2,
    };
  }

  const rhk = pilihRhkTerbaik(bersih, daftarRhk);
  const angkaCocok = /\b(\d{1,3})\b/.exec(bersih);
  const kuantitas = angkaCocok ? Math.max(1, Math.min(Number(angkaCocok[1]), 100)) : 1;
  const ringkas = bersih.replace(/\s+/g, " ").slice(0, 140);

  return {
    jenis: "draf",
    balasan: `Simulasi mode demo memetakan cerita Anda ke ${rhk.code} (${rhk.short_title}). Di akun sungguhan, AI menyesuaikan narasi dengan konteks SKP dan ingatan Anda.`,
    perkiraanKredit: 2,
    entri: [
      {
        rhkCode: rhk.code,
        rhkId: rhk.id,
        tanggal: hariIni,
        namaAktivitas: ringkas.charAt(0).toUpperCase() + ringkas.slice(1),
        deskripsi: `Melaksanakan kegiatan ${ringkas} yang mendukung pencapaian ${rhk.short_title}.`,
        kuantitas,
        satuan: rhk.default_satuan || "Kegiatan",
        dokumenPendukung: ["Catatan / Bukti Kegiatan (isi tautan atau nama berkas)"],
        isHoliday: false,
      },
    ],
  };
}

export function simulasikanRealisasiDemo(
  rhk: RhkDemo,
  logs: LogDemo[],
  periode: Periode,
  tahun: number = TAHUN_DEMO,
): { teks: string; jumlahLog: number; perkiraanKredit: number; catatan: string } {
  const { mulai, akhir } = rentangPeriode(periode, tahun);
  const relevan = logs.filter(
    (l) =>
      !l.is_holiday &&
      l.rhk_id === rhk.id &&
      l.tanggal >= mulai &&
      l.tanggal <= akhir &&
      l.tanggal <= HARI_INI_DEMO,
  );

  if (relevan.length === 0) {
    return {
      teks: "",
      jumlahLog: 0,
      perkiraanKredit: 0,
      catatan: "RHK tanpa log pada periode ini tidak menghasilkan draf dan tidak memotong kredit.",
    };
  }

  const totalPerSatuan = new Map<string, number>();
  const buktiSet = new Set<string>();
  for (const l of relevan) {
    const sat = l.satuan || rhk.default_satuan || "Kegiatan";
    const qty = typeof l.kuantitas === "number" && l.kuantitas > 0 ? l.kuantitas : 1;
    totalPerSatuan.set(sat, (totalPerSatuan.get(sat) ?? 0) + qty);
    for (const d of l.dokumen_pendukung ?? []) {
      if (d.trim()) buktiSet.add(d.trim());
    }
  }

  const ringkasVolume = Array.from(totalPerSatuan.entries())
    .map(([sat, jml]) => `${jml} ${sat}`)
    .join(" dan ");
  const contohKegiatan = relevan
    .slice(0, 2)
    .map((l) => l.nama_aktivitas.charAt(0).toLowerCase() + l.nama_aktivitas.slice(1))
    .join(" serta ");
  const daftarBukti = buktiSet.size > 0 ? Array.from(buktiSet).join(", ") : "belum ada dokumen bukti tercatat";

  const teks = `Tercapai ${ringkasVolume} dari ${relevan.length} catatan kegiatan pada ${periode} ${tahun} untuk ${rhk.short_title}, antara lain ${contohKegiatan}. Bukti dukung tercatat: ${daftarBukti}.`;

  return {
    teks,
    jumlahLog: relevan.length,
    perkiraanKredit: 6,
    catatan: `Simulasi dirangkum dari ${relevan.length} log nyata pada sesi demo.`,
  };
}
