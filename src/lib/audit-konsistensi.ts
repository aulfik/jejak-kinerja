import {
  adalahBuktiAktivitasLemah,
  buktiTerverifikasiDiLog,
  ekstrakBuktiTercatat,
  type RingkasanBuktiTercatat,
} from "@/lib/bukti";
import {
  ekstrakAngkaDanSatuanNarasi,
  ekstrakSumberDataNarasi,
  periksaAturanNarasi,
} from "@/lib/narasi";
import type { Periode } from "@/lib/periode";

export interface TargetIndikatorAudit {
  operator?: string;
  nilai?: number;
  satuan?: string;
  per?: string | null;
  catatan?: string | null;
}

export interface IndikatorTerstrukturAudit {
  teks: string;
  aspek?: string[];
  target?: TargetIndikatorAudit | null;
  jenisBukti?: string[];
  catatan?: string;
}

export interface RhkAuditKonsistensiMasukan {
  id: string;
  code: string;
  shortTitle: string;
  title?: string;
  jenis?: "Utama" | "Tambahan";
  indikator?: string[];
  indikatorTerstruktur?: IndikatorTerstrukturAudit[];
  targetDeskripsi?: string | null;
  defaultSatuan?: string | null;
  linkBukti?: string | null;
}

export interface LogAuditKonsistensiMasukan {
  id: string;
  tanggal: string;
  nama_aktivitas: string;
  deskripsi?: string;
  kuantitas?: number | null;
  satuan?: string | null;
  dokumen_pendukung?: string[] | null;
  link_bukti?: string | null;
  is_holiday?: boolean;
}

export interface UmpanBalikAtasanMasukan {
  teks?: string | null;
  ditindaklanjuti?: boolean;
}

export type StatusButirAudit = "lulus" | "peringatan" | "gagal";

export type KodeButirAudit =
  | "target_tertulis"
  | "realisasi_menjawab_target"
  | "bukti_tersedia"
  | "umpan_balik_atasan";

export interface ButirAuditKonsistensi {
  kode: KodeButirAudit;
  label: string;
  status: StatusButirAudit;
  skor: number;
  skorMaks: number;
  ringkasan: string;
}

export interface KesenjanganKonsistensi {
  id: string;
  kode: KodeButirAudit;
  tingkat: "kritis" | "peringatan";
  pesan: string;
  saran: string;
}

export type TingkatKonsistensi = "siap" | "perlu_tinjau" | "belum_konsisten";

export interface HasilAuditKonsistensiRhk {
  rhkId: string;
  rhkCode: string;
  skor: number;
  tingkat: TingkatKonsistensi;
  nonaktif: boolean;
  butir: ButirAuditKonsistensi[];
  kesenjangan: KesenjanganKonsistensi[];
  jumlahKritis: number;
  jumlahPeringatan: number;
  sumberDataNarasi: string[];
  buktiTercatat: RingkasanBuktiTercatat;
}

export interface RingkasanAuditKonsistensiPeriode {
  rataSkor: number;
  totalRhk: number;
  jumlahSiapSalin: number;
  totalKesenjangan: number;
  jumlahUmpanBalikTertunda: number;
  hasilPerRhk: Record<string, HasilAuditKonsistensiRhk>;
}

const STOPWORDS_INDIKATOR = new Set([
  "yang",
  "dengan",
  "untuk",
  "dari",
  "pada",
  "dalam",
  "atau",
  "sesuai",
  "secara",
  "terhadap",
  "melalui",
  "sebagai",
  "tahun",
  "semester",
  "triwulan",
  "bulan",
  "periode",
  "jumlah",
  "persentase",
  "tingkat",
  "persen",
  "target",
  "rata",
  "minimal",
  "maksimal",
]);

const POLA_SATUAN_TARGET =
  /\b(sks|dokumen|laporan|pertemuan|naskah|artikel|kegiatan|jp|sesi|mahasiswa|matakuliah|mata\s+kuliah|kelas|modul|buku|sertifikat|prosiding|berkas|surat|proyek|penelitian|pengabdian|persen)\b|%/gi;

const POLA_BUKTI_UMUM_NARASI =
  /\b(sk|bap|berita\s+acara|laporan|notula|notulen|presensi|daftar\s+hadir|sertifikat|naskah|dokumen|rekap|surat\s+tugas|rps|bukti|modul|artikel|prosiding)\b/i;

const POLA_BELUM_ADA_BUKTI_NARASI = /⚠|menunggu\s+konfirmasi\s+bukti|belum\s+ada\s+bukti/i;

function clamp(nilai: number, min: number, maks: number): number {
  return Math.max(min, Math.min(maks, nilai));
}

function normalisasiKataIndikator(teks: string): string[] {
  return teks
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .split(/\s+/)
    .filter((k) => k.length >= 4 && !STOPWORDS_INDIKATOR.has(k));
}

function kumpulkanSatuanTarget(rhk: RhkAuditKonsistensiMasukan): string[] {
  const unik = new Map<string, string>();
  const tambah = (s: string | null | undefined) => {
    const bersih = (s ?? "").trim();
    if (!bersih) return;
    const kunci = bersih.toLowerCase();
    if (["tahun", "semester", "triwulan", "bulan", "per tahun"].includes(kunci)) return;
    if (!unik.has(kunci)) unik.set(kunci, bersih);
  };

  for (const ind of rhk.indikatorTerstruktur ?? []) {
    if (ind.target?.satuan) tambah(ind.target.satuan);
  }
  const desc = (rhk.targetDeskripsi ?? "").trim();
  if (desc) {
    for (const m of desc.matchAll(POLA_SATUAN_TARGET)) {
      tambah(m[0]);
    }
  }
  return [...unik.values()];
}

function narasiMemuatSatuan(narasiLower: string, satuan: string): boolean {
  const s = satuan.trim().toLowerCase();
  if (!s) return false;
  if (s === "%" || s === "persen") {
    return narasiLower.includes("%") || /\bpersen\b/i.test(narasiLower);
  }
  return narasiLower.includes(s);
}

/**
 * Audit konsistensi deterministik (tanpa AI) per RHK:
 * memeriksa kejelasan target, keterjawaban target pada narasi realisasi,
 * kecocokan bukti dukung yang disebut dengan log, serta tindak lanjut umpan balik atasan.
 */
export function auditKonsistensiRhk(opsi: {
  rhk: RhkAuditKonsistensiMasukan;
  logs: LogAuditKonsistensiMasukan[];
  narasi: string;
  periode: Periode;
  folderUtama?: string | null;
  nonaktif?: boolean;
  umpanBalik?: UmpanBalikAtasanMasukan | null;
}): HasilAuditKonsistensiRhk {
  const { rhk, logs, narasi, periode, folderUtama = null, nonaktif = false, umpanBalik = null } = opsi;
  const narasiTrim = narasi.trim();
  const narasiLower = narasiTrim.toLowerCase();
  const logsKerja = logs.filter((l) => !l.is_holiday);
  const buktiTercatat = ekstrakBuktiTercatat(logsKerja, rhk.linkBukti, folderUtama);
  const sumberDataNarasi = ekstrakSumberDataNarasi(narasiTrim);
  const kesenjangan: KesenjanganKonsistensi[] = [];

  // 1. Pemeriksa Target Tertulis (maks 20)
  const terstruktur = rhk.indikatorTerstruktur ?? [];
  const teksIndikator =
    terstruktur.length > 0
      ? terstruktur.map((i) => i.teks.trim()).filter(Boolean)
      : (rhk.indikator ?? []).map((i) => i.trim()).filter(Boolean);
  const targetDesc = (rhk.targetDeskripsi ?? "").trim();
  const targetDescBermakna = targetDesc.length >= 3 && targetDesc !== "-";
  const targetDescTerukur =
    targetDescBermakna && (/\d/.test(targetDesc) || POLA_SATUAN_TARGET.test(targetDesc));
  // Reset lastIndex after global regex .test
  POLA_SATUAN_TARGET.lastIndex = 0;
  const adaTargetTerstruktur = terstruktur.some((i) => i.target != null);

  let skorTarget = 0;
  let statusTarget: StatusButirAudit = "gagal";
  let ringkasanTarget = "";

  if (targetDescTerukur || adaTargetTerstruktur) {
    skorTarget = 20;
    statusTarget = "lulus";
    ringkasanTarget = targetDescBermakna
      ? `Target terukur tercatat (${targetDesc}).`
      : "Indikator terstruktur memiliki target numerik.";
  } else if (targetDescBermakna || teksIndikator.length > 0) {
    skorTarget = 10;
    statusTarget = "peringatan";
    ringkasanTarget = "Indikator tertulis, tetapi angka atau satuan target belum eksplisit.";
    kesenjangan.push({
      id: `${rhk.code}-target-angka`,
      kode: "target_tertulis",
      tingkat: "peringatan",
      pesan: "Target RHK belum mencantumkan angka atau satuan terukur secara eksplisit.",
      saran: "Lengkapi target atau indikator RHK di Rencana SKP agar capaian mudah diverifikasi.",
    });
  } else {
    skorTarget = 0;
    statusTarget = "gagal";
    ringkasanTarget = "Target dan indikator RHK belum tertulis.";
    kesenjangan.push({
      id: `${rhk.code}-target-kosong`,
      kode: "target_tertulis",
      tingkat: "kritis",
      pesan: "Target dan indikator kinerja untuk RHK ini masih kosong.",
      saran: "Perbarui Rencana SKP agar target dan indikator RHK terekam sebelum evaluasi.",
    });
  }

  // 2. Pemeriksa Realisasi Menjawab Target (maks 35)
  let skorRealisasi = 0;
  let statusRealisasi: StatusButirAudit = "gagal";
  let ringkasanRealisasi = "";

  if (nonaktif && logsKerja.length === 0) {
    skorRealisasi = 35;
    statusRealisasi = "lulus";
    ringkasanRealisasi = "RHK ditandai tidak aktif pada periode ini.";
  } else if (!narasiTrim) {
    skorRealisasi = 0;
    statusRealisasi = "gagal";
    ringkasanRealisasi = "Narasi realisasi belum diisi.";
    kesenjangan.push({
      id: `${rhk.code}-narasi-kosong`,
      kode: "realisasi_menjawab_target",
      tingkat: "kritis",
      pesan: "Narasi realisasi masih kosong; belum menjawab target RHK.",
      saran: 'Susun narasi dengan AI atau tulis manual berdasarkan log kegiatan.',
    });
  } else {
    skorRealisasi = 35;
    const angkaSatuan = ekstrakAngkaDanSatuanNarasi(narasiTrim);
    const punyaTargetKuantitatif = adaTargetTerstruktur || (targetDescBermakna && /\d/.test(targetDesc));
    const satuanTarget = kumpulkanSatuanTarget(rhk);

    if (punyaTargetKuantitatif && angkaSatuan.length === 0) {
      skorRealisasi -= 15;
      kesenjangan.push({
        id: `${rhk.code}-tanpa-angka`,
        kode: "realisasi_menjawab_target",
        tingkat: "kritis",
        pesan: "Narasi realisasi belum memuat angka capaian untuk menjawab target kuantitatif.",
        saran: "Tambahkan jumlah atau volume capaian nyata yang sesuai dengan log kegiatan.",
      });
    }

    if (satuanTarget.length > 0 && !satuanTarget.some((s) => narasiMemuatSatuan(narasiLower, s))) {
      skorRealisasi -= 10;
      kesenjangan.push({
        id: `${rhk.code}-satuan-target`,
        kode: "realisasi_menjawab_target",
        tingkat: "peringatan",
        pesan: `Satuan target (${satuanTarget.join(", ")}) belum disebut dalam narasi realisasi.`,
        saran: `Pastikan narasi menyebut satuan capaian yang relevan dengan target (${satuanTarget[0]}).`,
      });
    }

    if (teksIndikator.length > 0) {
      let indikatorTerjawab = 0;
      for (const teks of teksIndikator) {
        const kataKunci = normalisasiKataIndikator(teks);
        if (kataKunci.length === 0) {
          indikatorTerjawab += 1;
          continue;
        }
        const cocok = kataKunci.some((k) => {
          if (narasiLower.includes(k)) return true;
          const akar = k.length >= 6 ? k.slice(0, 5) : k;
          return akar.length >= 4 && narasiLower.includes(akar);
        });
        if (cocok) indikatorTerjawab += 1;
      }

      if (indikatorTerjawab === 0 || indikatorTerjawab / teksIndikator.length < 0.5) {
        skorRealisasi -= 10;
        kesenjangan.push({
          id: `${rhk.code}-indikator-belum-terjawab`,
          kode: "realisasi_menjawab_target",
          tingkat: "peringatan",
          pesan: `Baru ${indikatorTerjawab} dari ${teksIndikator.length} indikator RHK yang tercermin kata kuncinya pada narasi.`,
          saran: "Sesuaikan isi narasi agar menjawab seluruh indikator pada target RHK.",
        });
      }
    } else if (narasiTrim.length < 25) {
      skorRealisasi -= 10;
      kesenjangan.push({
        id: `${rhk.code}-narasi-pendek`,
        kode: "realisasi_menjawab_target",
        tingkat: "peringatan",
        pesan: "Narasi realisasi terlalu singkat untuk menggambarkan capaian kerja.",
        saran: "Lengkapi uraian hasil kerja dan bukti pendukungnya.",
      });
    }

    const temuanAturan = periksaAturanNarasi(narasiTrim);
    if (temuanAturan.length > 0) {
      skorRealisasi -= 10;
      for (const t of temuanAturan) {
        kesenjangan.push({
          id: `${rhk.code}-aturan-${t.kode}`,
          kode: "realisasi_menjawab_target",
          tingkat: t.tingkat,
          pesan: t.pesan,
          saran:
            t.kode === "tanda_peringatan"
              ? "Lengkapi bukti yang kurang dan hapus tanda ⚠ sebelum menyalin ke portal."
              : "Perbaiki redaksi narasi agar memenuhi kaidah pelaporan e-SKP.",
        });
      }
    }

    if (logsKerja.length === 0) {
      skorRealisasi -= 10;
      kesenjangan.push({
        id: `${rhk.code}-narasi-tanpa-log`,
        kode: "realisasi_menjawab_target",
        tingkat: "peringatan",
        pesan: "Narasi realisasi sudah terisi, tetapi belum ada log kegiatan pada periode ini.",
        saran: "Catat log harian yang mendukung narasi agar rekam jejak lengkap saat evaluasi.",
      });
    }

    skorRealisasi = clamp(skorRealisasi, 0, 35);
    statusRealisasi = skorRealisasi >= 35 ? "lulus" : skorRealisasi >= 18 ? "peringatan" : "gagal";
    ringkasanRealisasi =
      statusRealisasi === "lulus"
        ? "Narasi realisasi menjawab target dengan angka dan bahasa hasil."
        : "Ada butir narasi yang perlu disesuaikan dengan target atau aturan penulisan.";
  }

  // 3. Pemeriksa Bukti yang Disebut Tersedia & Relevan (maks 30)
  let skorBukti = 0;
  let statusBukti: StatusButirAudit = "gagal";
  let ringkasanBukti = "";

  if (nonaktif && logsKerja.length === 0) {
    skorBukti = 30;
    statusBukti = "lulus";
    ringkasanBukti = "RHK tidak aktif pada periode ini; tidak membutuhkan bukti dukung.";
  } else if (!narasiTrim && logsKerja.length === 0) {
    skorBukti = 0;
    statusBukti = "gagal";
    ringkasanBukti = "Belum ada log kegiatan maupun bukti dukung.";
    kesenjangan.push({
      id: `${rhk.code}-bukti-awal-kosong`,
      kode: "bukti_tersedia",
      tingkat: "kritis",
      pesan: "Belum ada log kegiatan dan bukti dukung untuk RHK ini pada periode berjalan.",
      saran: "Catat kegiatan dan sertakan dokumen atau tautan bukti di halaman Catat/Log.",
    });
  } else {
    skorBukti = 30;
    const sebutBelumAdaBukti = POLA_BELUM_ADA_BUKTI_NARASI.test(narasiTrim);

    if (sebutBelumAdaBukti) {
      skorBukti -= 15;
      kesenjangan.push({
        id: `${rhk.code}-penanda-belum-bukti`,
        kode: "bukti_tersedia",
        tingkat: "kritis",
        pesan: "Narasi masih menandai bukti belum tersedia atau menunggu konfirmasi.",
        saran: "Tambahkan dokumen pendukung pada log lalu perbarui sumber data di narasi.",
      });
    } else if (narasiTrim && sumberDataNarasi.length === 0) {
      const narasiPunyaBuktiTercatat =
        buktiTercatat.dokumen.some((d) => narasiLower.includes(d.toLowerCase())) ||
        POLA_BUKTI_UMUM_NARASI.test(narasiTrim);
      if (!narasiPunyaBuktiTercatat) {
        skorBukti -= 10;
        kesenjangan.push({
          id: `${rhk.code}-tanpa-sumber-data`,
          kode: "bukti_tersedia",
          tingkat: "peringatan",
          pesan: 'Narasi belum mencantumkan "Sumber data: ..." atau nama dokumen bukti hasil.',
          saran: "Tambahkan bagian Sumber data di akhir narasi sesuai bukti yang tercatat pada log.",
        });
      }
    }

    const buktiBelumDiLog = sumberDataNarasi.filter(
      (item) => !buktiTerverifikasiDiLog(item, buktiTercatat.dokumen),
    );
    if (buktiBelumDiLog.length > 0) {
      skorBukti -= 10;
      kesenjangan.push({
        id: `${rhk.code}-bukti-tidak-di-log`,
        kode: "bukti_tersedia",
        tingkat: "kritis",
        pesan: `Bukti yang disebut di narasi belum tercatat pada dokumen pendukung log: ${buktiBelumDiLog.join(", ")}.`,
        saran: "Tambahkan nama dokumen tersebut ke log terkait atau sesuaikan isi Sumber data.",
      });
    }

    if (buktiTercatat.jumlahLogKerja > 0 && buktiTercatat.jumlahLogTanpaBukti > 0) {
      skorBukti -= 10;
      kesenjangan.push({
        id: `${rhk.code}-log-tanpa-bukti`,
        kode: "bukti_tersedia",
        tingkat: "peringatan",
        pesan: `${buktiTercatat.jumlahLogTanpaBukti} dari ${buktiTercatat.jumlahLogKerja} log belum memiliki dokumen atau tautan bukti.`,
        saran: "Lengkapi dokumen pendukung atau tautan folder bukti RHK pada halaman Log.",
      });
    }

    const semuaJenisBukti = [
      ...new Set(
        terstruktur.flatMap((i) => i.jenisBukti ?? []).map((j) => j.trim()).filter(Boolean),
      ),
    ];
    if (semuaJenisBukti.length > 0) {
      const gabunganBukti = [...buktiTercatat.dokumen, ...sumberDataNarasi];
      const jenisBelumAda = semuaJenisBukti.filter(
        (jb) => !buktiTerverifikasiDiLog(jb, gabunganBukti),
      );
      if (jenisBelumAda.length > 0) {
        const tahunan = periode === "Tahunan";
        skorBukti -= tahunan ? 8 : 5;
        kesenjangan.push({
          id: `${rhk.code}-jenis-bukti-wajib`,
          kode: "bukti_tersedia",
          tingkat: tahunan ? "kritis" : "peringatan",
          pesan: `Jenis bukti yang diminta indikator belum tercatat: ${jenisBelumAda.join(", ")}.`,
          saran: tahunan
            ? "Pastikan seluruh jenis bukti wajib sudah tersedia sebelum tutup tahun."
            : "Lengkapi jika sudah terbit, atau siapkan sebelum periode evaluasi akhir tahun.",
        });
      }
    }

    const buktiLemahDiLog =
      buktiTercatat.dokumen.length > 0 && buktiTercatat.dokumen.every(adalahBuktiAktivitasLemah);
    const semuaBuktiTersedia = [...sumberDataNarasi, ...buktiTercatat.dokumen];
    const hanyaBuktiLemah =
      buktiLemahDiLog ||
      (semuaBuktiTersedia.length > 0 && semuaBuktiTersedia.every(adalahBuktiAktivitasLemah));
    if (hanyaBuktiLemah) {
      skorBukti -= 5;
      kesenjangan.push({
        id: `${rhk.code}-bukti-aktivitas-lemah`,
        kode: "bukti_tersedia",
        tingkat: "peringatan",
        pesan: "Bukti yang tercatat baru berupa dokumentasi aktivitas (foto/undangan/poster), belum ada bukti hasil otentik.",
        saran: "Sertakan bukti hasil seperti SK, BAP, laporan, notula keputusan, presensi, atau sertifikat.",
      });
    }

    skorBukti = clamp(skorBukti, 0, 30);
    statusBukti = skorBukti >= 30 ? "lulus" : skorBukti >= 15 ? "peringatan" : "gagal";
    ringkasanBukti =
      statusBukti === "lulus"
        ? `Bukti yang disebut konsisten dengan catatan log (${buktiTercatat.dokumen.length} dokumen).`
        : "Ada ketidaksesuaian atau kekurangan bukti dukung yang perlu dicek.";
  }

  // 4. Pemeriksa Umpan Balik Atasan (maks 15)
  const teksUmpan = (umpanBalik?.teks ?? "").trim();
  const ditindaklanjuti = Boolean(umpanBalik?.ditindaklanjuti);
  let skorUmpan = 15;
  let statusUmpan: StatusButirAudit = "lulus";
  let ringkasanUmpan = "Belum ada catatan umpan balik atasan.";

  if (teksUmpan && ditindaklanjuti) {
    skorUmpan = 15;
    statusUmpan = "lulus";
    ringkasanUmpan = "Umpan balik atasan sudah ditandai ditindaklanjuti.";
  } else if (teksUmpan && !ditindaklanjuti) {
    skorUmpan = 0;
    statusUmpan = "gagal";
    ringkasanUmpan = "Ada umpan balik atasan yang belum ditandai ditindaklanjuti.";
    const cuplikan = teksUmpan.length > 100 ? `${teksUmpan.slice(0, 97)}…` : teksUmpan;
    kesenjangan.push({
      id: `${rhk.code}-umpan-balik-tertunda`,
      kode: "umpan_balik_atasan",
      tingkat: "kritis",
      pesan: `Umpan balik atasan belum ditandai ditindaklanjuti: "${cuplikan}"`,
      saran: 'Perbaiki narasi/bukti sesuai catatan atasan, lalu centang "Sudah ditindaklanjuti".',
    });
  }

  const skor = clamp(skorTarget + skorRealisasi + skorBukti + skorUmpan, 0, 100);
  const jumlahKritis = kesenjangan.filter((k) => k.tingkat === "kritis").length;
  const jumlahPeringatan = kesenjangan.filter((k) => k.tingkat === "peringatan").length;
  const tingkat: TingkatKonsistensi =
    skor >= 85 && jumlahKritis === 0
      ? "siap"
      : skor >= 60
        ? "perlu_tinjau"
        : "belum_konsisten";

  return {
    rhkId: rhk.id,
    rhkCode: rhk.code,
    skor,
    tingkat,
    nonaktif,
    butir: [
      {
        kode: "target_tertulis",
        label: "Target tertulis",
        status: statusTarget,
        skor: skorTarget,
        skorMaks: 20,
        ringkasan: ringkasanTarget,
      },
      {
        kode: "realisasi_menjawab_target",
        label: "Realisasi menjawab target",
        status: statusRealisasi,
        skor: skorRealisasi,
        skorMaks: 35,
        ringkasan: ringkasanRealisasi,
      },
      {
        kode: "bukti_tersedia",
        label: "Bukti tersedia & relevan",
        status: statusBukti,
        skor: skorBukti,
        skorMaks: 30,
        ringkasan: ringkasanBukti,
      },
      {
        kode: "umpan_balik_atasan",
        label: "Umpan balik atasan",
        status: statusUmpan,
        skor: skorUmpan,
        skorMaks: 15,
        ringkasan: ringkasanUmpan,
      },
    ],
    kesenjangan,
    jumlahKritis,
    jumlahPeringatan,
    sumberDataNarasi,
    buktiTercatat,
  };
}

/** Menghitung ringkasan skor dan kesenjangan audit konsistensi untuk seluruh RHK pada satu periode. */
export function hitungRingkasanAuditKonsistensi(opsi: {
  periode: Periode;
  rhk: RhkAuditKonsistensiMasukan[];
  logsByRhk: Record<string, LogAuditKonsistensiMasukan[]>;
  narasiByRhk: Record<string, string>;
  nonaktifIds?: Set<string>;
  folderUtama?: string | null;
  umpanBalikByRhk?: Record<string, UmpanBalikAtasanMasukan>;
}): RingkasanAuditKonsistensiPeriode {
  const hasilPerRhk: Record<string, HasilAuditKonsistensiRhk> = {};
  let totalSkor = 0;
  let jumlahSiapSalin = 0;
  let totalKesenjangan = 0;
  let jumlahUmpanBalikTertunda = 0;

  for (const r of opsi.rhk) {
    const umpan = opsi.umpanBalikByRhk?.[r.id] ?? null;
    const hasil = auditKonsistensiRhk({
      rhk: r,
      logs: opsi.logsByRhk[r.id] ?? [],
      narasi: opsi.narasiByRhk[r.id] ?? "",
      periode: opsi.periode,
      folderUtama: opsi.folderUtama ?? null,
      nonaktif: opsi.nonaktifIds?.has(r.id) ?? false,
      umpanBalik: umpan,
    });
    hasilPerRhk[r.id] = hasil;
    totalSkor += hasil.skor;
    if (hasil.tingkat === "siap") jumlahSiapSalin += 1;
    totalKesenjangan += hasil.kesenjangan.length;
    if (umpan?.teks?.trim() && !umpan.ditindaklanjuti) {
      jumlahUmpanBalikTertunda += 1;
    }
  }

  const totalRhk = opsi.rhk.length;
  const rataSkor = totalRhk === 0 ? 100 : Math.round(totalSkor / totalRhk);

  return {
    rataSkor,
    totalRhk,
    jumlahSiapSalin,
    totalKesenjangan,
    jumlahUmpanBalikTertunda,
    hasilPerRhk,
  };
}
