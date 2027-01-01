import "server-only";
import { GalatAI } from "./klien";
import type { BlokKonten } from "./konversi";
import type { DrafRencana } from "./impor";
import type { DrafLog } from "./log";
import type { ItemRealisasi, ItemRealisasiBkn } from "./realisasi";
import type { DrafRencanaAksi } from "./rencana-aksi";

export function modePalsuDiizinkan(): boolean {
  if (process.env.VERCEL) return false;
  if (process.env.NODE_ENV !== "production") return true;
  const appUrl = (process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || "").trim();
  return (
    process.env.BYOK_ALLOW_DEV_FALLBACK === "1" &&
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(appUrl)
  );
}

export function pastikanBukanVercel(): void {
  if (!modePalsuDiizinkan()) {
    throw new GalatAI("Penyedia AI palsu tidak boleh aktif di lingkungan produksi Vercel.");
  }
}

export function drafImporPalsu(teks?: string): DrafRencana {
  pastikanBukanVercel();
  const sumber = (teks && (ambilTag(teks, "dokumen") || ambilTag(teks, "dokumen_pdf"))) || teks || "";
  const mTahun = sumber.match(/\b(?:TAHUN|Tahun|tahun)\s+(20\d{2})\b/) ?? sumber.match(/\b(20\d{2})\b/);
  const tahun = mTahun ? Number(mTahun[1]) : 2026;
  return {
    dokumenDikenali: true,
    portal: "osdm",
    eksternalId: null,
    periodeMulai: null,
    periodeAkhir: null,
    labelPeriode: null,
    statusPortal: null,
    tahun,
    periode: `1 Januari - 31 Desember ${tahun}`,
    pendekatan: "Kuantitatif",
    instansi: "Universitas Contoh",
    pegawai: {
      nama: "Dosen Contoh",
      nip: "198501012010121001",
      pangkatGol: "Penata / III/c",
      jabatan: "Lektor",
      unitKerja: "Fakultas Teknik",
    },
    pejabatPenilai: {
      nama: "Dekan Contoh",
      nip: "197501012000031001",
      pangkatGol: "Pembina Utama Muda / IV/c",
      jabatan: "Dekan",
      unitKerja: "Fakultas Teknik",
    },
    periodeEvaluasi: "triwulanan",
    rhk: [
      {
        code: "U-1",
        jenis: "Utama",
        title: "Terlaksananya proses belajar mengajar mata kuliah sesuai kurikulum",
        shortTitle: "Pengajaran Mata Kuliah",
        penugasanDari: ["Ketua Jurusan"],
        rhkPimpinan: null,
        eksternalId: null,
        indikator: [
          {
            teks: "Jumlah SKS mata kuliah yang diampu per semester",
            aspek: ["kuantitas"],
            target: { operator: "=", nilai: 12, satuan: "SKS", per: "semester", catatan: null },
            jenisBukti: ["SK Pengajaran", "Presensi Kuliah"],
            catatan: "",
            perspektif: null,
            targetTeks: null,
            indikatorKunci: null,
            eksternalId: null,
          },
        ],
        targetDeskripsi: "12 SKS per semester",
        defaultSatuan: "SKS",
      },
      {
        code: "U-2",
        jenis: "Utama",
        title: "Terlaksananya penelitian dan publikasi artikel ilmiah pada jurnal nasional terakreditasi",
        shortTitle: "Penelitian dan Publikasi",
        penugasanDari: ["Ketua Jurusan"],
        rhkPimpinan: null,
        eksternalId: null,
        indikator: [
          {
            teks: "Jumlah artikel ilmiah yang dipublikasikan pada jurnal nasional",
            aspek: ["kuantitas"],
            target: { operator: "=", nilai: 1, satuan: "Artikel", per: "tahun", catatan: null },
            jenisBukti: ["Artikel Jurnal", "Bukti Submit"],
            catatan: "",
            perspektif: null,
            targetTeks: null,
            indikatorKunci: null,
            eksternalId: null,
          },
        ],
        targetDeskripsi: "1 Artikel per tahun",
        defaultSatuan: "Artikel",
      },
      {
        code: "U-3",
        jenis: "Utama",
        title: "Terlaksananya pengabdian kepada masyarakat yang bermanfaat bagi mitra",
        shortTitle: "Pengabdian Kepada Masyarakat",
        penugasanDari: ["Ketua Jurusan"],
        rhkPimpinan: null,
        eksternalId: null,
        indikator: [
          {
            teks: "Jumlah kegiatan pengabdian masyarakat yang terlaksana",
            aspek: ["kuantitas"],
            target: { operator: "=", nilai: 1, satuan: "Kegiatan", per: "tahun", catatan: null },
            jenisBukti: ["Laporan Pengabdian", "Surat Keterangan Mitra"],
            catatan: "",
            perspektif: null,
            targetTeks: null,
            indikatorKunci: null,
            eksternalId: null,
          },
        ],
        targetDeskripsi: "1 Kegiatan per tahun",
        defaultSatuan: "Kegiatan",
      },
      {
        code: "T-1",
        jenis: "Tambahan",
        title: "Terlaksananya tugas sebagai panitia kegiatan akademik tingkat fakultas",
        shortTitle: "Panitia Akademik Fakultas",
        penugasanDari: ["Dekan"],
        rhkPimpinan: null,
        eksternalId: null,
        indikator: [
          {
            teks: "Jumlah kepanitiaan kegiatan akademik yang diikuti",
            aspek: ["kuantitas"],
            target: { operator: "=", nilai: 1, satuan: "SK", per: "tahun", catatan: null },
            jenisBukti: ["SK Kepanitiaan"],
            catatan: "",
            perspektif: null,
            targetTeks: null,
            indikatorKunci: null,
            eksternalId: null,
          },
        ],
        targetDeskripsi: "1 SK per tahun",
        defaultSatuan: "SK",
      },
    ],
    perilaku: [
      {
        aspek: "Berorientasi Pelayanan",
        butir: ["Memahami dan memenuhi kebutuhan masyarakat"],
        ekspektasiKhusus: "Ramah dan cekatan dalam melayani mahasiswa",
      },
    ],
    lampiran: {
      dukunganSumberDaya: ["Laboratorium komputer dan akses jurnal elektronik"],
      skemaPertanggungjawaban: ["Laporan kinerja berkala per triwulan"],
      konsekuensi: ["Apresiasi capaian kinerja sesuai ketentuan instansi"],
    },
    hitungan: {
      rhkUtamaDiDokumen: 3,
      rhkTambahanDiDokumen: 1,
    },
    peringatan: [],
    dokumenLain: [],
  };
}

export function drafLogPalsu(teks: string): DrafLog {
  pastikanBukanVercel();
  const kecocokanRhk = teks.match(/([UT]-\d+)\s*\|/);
  const rhkCode = kecocokanRhk ? kecocokanRhk[1] : "U-1";

  const kecocokanTgl = teks.match(/<hari_ini>(\d{4}-\d{2}-\d{2})/);
  const tanggal = kecocokanTgl ? kecocokanTgl[1] : new Date().toISOString().slice(0, 10);

  return {
    balasan: "Draf log kegiatan berhasil dibuat dari cerita Anda.",
    entri: [
      {
        tanggal,
        hari: "Senin",
        rhkCode,
        pilihanRhkLain: [],
        alasanRhk: "Sesuai dengan pelaksanaan kegiatan tridharma pada RHK terkait.",
        namaAktivitas: "Melaksanakan perkuliahan tatap muka dan diskusi kelas",
        deskripsi: "Menyampaikan materi kuliah sesuai silabus dan mendiskusikan tugas kelompok mahasiswa.",
        kuantitas: 2,
        satuan: "Jam",
        dokumenPendukung: ["Presensi Kuliah"],
        isHoliday: false,
        peringatan: [],
      },
    ],
    duplikat: [],
    pertanyaan: [],
    diLuarRhk: [],
    jejak: [{ frasa: "kegiatan", hasil: "dicatat sebagai perkuliahan" }],
    // Uji E2E usulan ingatan: cerita yang memuat "statistika" mengusulkan satu butir.
    usulanIngatan: /statistika/i.test(ambilTag(teks, "cerita_baru"))
      ? [{ jenis: "pengguna" as const, isi: "Mengajar Statistika kelas B (AI palsu)." }]
      : [],
  };
}

export function itemRealisasiPalsu(teks: string): ItemRealisasi | ItemRealisasiBkn {
  pastikanBukanVercel();
  const kecocokanRhk = teks.match(/code="([^"]+)"/);
  const rhkCode = kecocokanRhk ? kecocokanRhk[1] : "U-1";

  if (/<portal>\s*bkn\s*<\/portal>/i.test(teks)) {
    const indikatorKunci = ambilTag(teks, "indikator_kunci");
    const tautanPertama = teks.match(/https?:\/\/[^\s|<>"']+/i)?.[0] ?? null;
    return {
      rhkCode,
      indikatorKunci,
      realisasi: "1 kegiatan terlaksana",
      sumberData: "Laporan dan dokumen pendukung log harian",
      kandidatBuktiDukung: tautanPertama
        ? [{ nama: "Bukti dukung kegiatan", url: tautanPertama, logId: null }]
        : [],
      kondisi: "terisi",
      jejak: "1 log kegiatan (AI palsu)",
      peringatan: [],
      kekurangan: [],
    };
  }

  return {
    rhkCode,
    narasi: `Telah terlaksana kegiatan tridharma pada periode ini untuk RHK ${rhkCode} dengan bukti dokumen pendukung yang sah dan lengkap.`,
    kondisi: "terisi",
    jejak: "1 log kegiatan, bukti lengkap",
    peringatan: [],
    kekurangan: [],
  };
}

export function rencanaAksiPalsu(teks: string): DrafRencanaAksi {
  pastikanBukanVercel();
  const kecocokanRhk = teks.match(/code="([^"]+)"/);
  const rhkCode = kecocokanRhk ? kecocokanRhk[1] : "U-1";
  const indikatorKunci = ambilTag(teks, "indikator_kunci");
  return {
    rhkCode,
    butir: [
      {
        indikatorKunci,
        deskripsi: `Melaksanakan tahapan kerja utama untuk ${rhkCode} pada periode ini`,
        target: "1 Dokumen",
      },
    ],
    peringatan: [],
  };
}

function ambilTag(teks: string, tag: string): string {
  return teks.match(new RegExp(`<${tag}(?:\\s[^>]*)?>\\n?([\\s\\S]*?)\\n?</${tag}>`))?.[1]?.trim() ?? "";
}

/** Revisi Rencana SKP: menyebut kode (mis. "U-2") mengganti judul pendeknya, selain itu menambah T-1. */
function revisiRencanaPalsu(teks: string) {
  const permintaan = ambilTag(teks, "permintaan");
  const kode = permintaan.match(/\b([UT])-(\d+)\b/i);
  const contoh = drafImporPalsu().rhk[0];
  const rhk = kode
    ? { ...contoh, code: `${kode[1].toUpperCase()}-${kode[2]}`, jenis: kode[1].toUpperCase() === "U" ? ("Utama" as const) : ("Tambahan" as const), shortTitle: `RHK ${kode[1].toUpperCase()}-${kode[2]} (diperbarui)` }
    : { ...contoh, code: "T-1", jenis: "Tambahan" as const, title: "Tugas tambahan contoh", shortTitle: "Tugas tambahan contoh" };
  return {
    balasan: kode ? `RHK ${rhk.code} sudah saya perbarui (AI palsu).` : "RHK Tambahan contoh sudah saya tambahkan (AI palsu).",
    rhkBaru: [rhk],
    hapusRhk: [],
    identitas: {
      tahun: /tahun\s+(\d{4})/i.test(permintaan) ? Number(permintaan.match(/tahun\s+(\d{4})/i)![1]) : null,
      periode: null,
      instansi: null,
      periodeEvaluasi: null,
      pegawai: { nama: null, nip: null, pangkatGol: null, jabatan: null, unitKerja: null },
      pejabatPenilai: { nama: null, nip: null, pangkatGol: null, jabatan: null, unitKerja: null },
    },
    hitungan: { rhkUtamaDiDokumen: null, rhkTambahanDiDokumen: null },
    peringatan: [],
  };
}

/** Revisi log: usulkan menambah kalimat pada deskripsi log pertama di daftar. */
function revisiLogPalsu(teks: string) {
  const id = ambilTag(teks, "log_tersimpan").match(/^([0-9a-f-]{36}) \|/m)?.[1];
  return {
    balasan: id ? "Saya usulkan satu perubahan (AI palsu)." : "Tidak ada log pada rentang ini (AI palsu).",
    usulan: id
      ? [
          {
            logId: id,
            aksi: "ubah" as const,
            alasan: "Contoh usulan dari AI palsu.",
            tanggal: null,
            rhkCode: null,
            namaAktivitas: null,
            deskripsi: "Deskripsi diperbarui oleh AI palsu sesuai permintaan pengguna.",
            kuantitas: null,
            satuan: null,
            dokumenPendukung: null,
          },
        ]
      : [],
    pertanyaan: [],
    usulanIngatan: [],
  };
}

// Semua log ke RHK pertama, kecuali log terakhir dibiarkan kosong (supaya tampilan "belum dipilih" ikut teruji).
function petakanLogPalsu(teks: string) {
  const kode = ambilTag(teks, "rhk_aktif").match(/^([^|\n]+?) \|/m)?.[1]?.trim() ?? null;
  const id = [...ambilTag(teks, "log_menunggu").matchAll(/^([0-9a-f-]{36}) \|/gm)].map((m) => m[1]);
  return {
    pemetaan: id.map((logId, i) => ({
      logId,
      rhkCode: i === id.length - 1 && id.length > 1 ? null : kode,
      alasan: i === id.length - 1 && id.length > 1 ? "Tidak ada RHK yang cocok (AI palsu)." : "Contoh pemetaan dari AI palsu.",
    })),
  };
}

// Setiap baris dokumen yang diawali tanggal (YYYY-MM-DD atau DD/MM/YYYY) menjadi satu entri: tanggal | aktivitas.
function imporLogPalsu(teks: string) {
  const dokumen = ambilTag(teks, "dokumen");
  const entri = [...dokumen.matchAll(/^(\d{4}-\d{2}-\d{2}|\d{2}\/\d{2}\/\d{4})\s*[|,;]?\s*(.+)$/gm)].map((m) => {
    const [d, b, y] = m[1].includes("/") ? m[1].split("/") : [];
    const tanggal = m[1].includes("/") ? `${y}-${b}-${d}` : m[1];
    const kolom = m[2].split(/\s*\|\s*/);
    return {
      tanggal,
      namaAktivitas: kolom[0],
      deskripsi: kolom[1] || kolom[0],
      kuantitas: kolom[2] ? Number(kolom[2]) || null : null,
      satuan: kolom[3] || null,
      dokumenPendukung: [],
      rhkCode: null,
    };
  });
  return { entri, catatan: `Ditemukan ${entri.length} kegiatan (AI palsu).` };
}

function revisiRealisasiPalsu(teks: string) {
  const item = itemRealisasiPalsu(teks) as ItemRealisasi;
  const sekarang = ambilTag(teks, "narasi_sekarang");
  return { ...item, narasi: `${sekarang || item.narasi} (diperbarui)`.trim(), balasan: "Narasi sudah saya sesuaikan (AI palsu)." };
}

export async function buatKeluaranPalsu(
  fitur:
    | "log"
    | "impor"
    | "realisasi"
    | "rencana_aksi"
    | "revisi_rencana"
    | "revisi_log"
    | "revisi_realisasi"
    | "petakan_log"
    | "impor_log",
  konten: BlokKonten[],
): Promise<unknown> {
  pastikanBukanVercel();
  const teks = konten
    .map((k) => (k.type === "text" ? k.text : ""))
    .join("\n");

  switch (fitur) {
    case "impor":
      return drafImporPalsu(teks);
    case "log":
      return drafLogPalsu(teks);
    case "realisasi":
      return itemRealisasiPalsu(teks);
    case "rencana_aksi":
      return rencanaAksiPalsu(teks);
    case "revisi_rencana":
      return revisiRencanaPalsu(teks);
    case "revisi_log":
      return revisiLogPalsu(teks);
    case "revisi_realisasi":
      return revisiRealisasiPalsu(teks);
    case "petakan_log":
      return petakanLogPalsu(teks);
    case "impor_log":
      return imporLogPalsu(teks);
  }
}
