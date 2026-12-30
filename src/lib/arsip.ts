// Utilitas murni untuk merangkum dan menyiapkan arsip & laporan tahunan SKP (PDF/JSON).
import { hariIniJakarta, PERIODE_BULANAN, triwulanDari, type Periode, type PeriodeSemua } from "@/lib/periode";

export type ArsipProfil = {
  nama: string | null;
  nip: string | null;
  jabatan: string | null;
  unit_kerja: string | null;
  instansi: string | null;
  folder_drive_utama?: string | null;
};

export type ArsipRencana = {
  tahun: number;
  versi: number;
  periode_evaluasi: string | null;
  periode?: string | null;
  pejabat_penilai?: string | null;
};

export type ArsipRhk = {
  id: string;
  code: string;
  jenis: "Utama" | "Tambahan";
  short_title: string;
  title: string;
  indikator?: string[];
  target_deskripsi?: string | null;
  default_satuan?: string | null;
  link_bukti?: string | null;
};

export type ArsipLog = {
  id: string;
  tanggal: string;
  rhk_id: string | null;
  indikator_teks?: string | null;
  nama_aktivitas: string;
  deskripsi: string | null;
  kuantitas: number | null;
  satuan: string | null;
  link_bukti?: string | null;
  dokumen_pendukung?: string[] | null;
  is_holiday?: boolean;
  menunggu_rhk?: boolean;
};

export type ArsipRealisasi = {
  rhk_id: string;
  indikator_kunci?: string;
  periode: PeriodeSemua;
  teks: string;
  sumber_data?: string | null;
  updated_at?: string | null;
};

export type DataArsipTahunan = {
  tahun: number;
  tanggalCetak: string;
  profil: ArsipProfil | null;
  rencana: ArsipRencana | null;
  rhk: ArsipRhk[];
  logs: ArsipLog[];
  realisasi: ArsipRealisasi[];
};

export type TwBreakdownRhk = Record<Exclude<Periode, "Tahunan">, { jumlahLog: number; kuantitas: number }>;

export type RingkasanRhkArsip = {
  rhk: ArsipRhk;
  jumlahLog: number;
  totalKuantitas: number;
  perTw: TwBreakdownRhk;
  realisasiTerakhir: { periode: PeriodeSemua; teks: string } | null;
};

export type RingkasanArsipTahunan = {
  totalRhk: number;
  totalUtama: number;
  totalTambahan: number;
  totalLogKerja: number;
  totalHariLibur: number;
  totalMenungguRhk: number;
  totalRealisasi: number;
  perRhk: RingkasanRhkArsip[];
};

const URUTAN_PERIODE_TERAKHIR: PeriodeSemua[] = [
  "Final",
  "Tahunan",
  "TW4",
  "TW3",
  "TW2",
  "TW1",
  ...[...PERIODE_BULANAN].reverse(),
];

/** Ubah karakter Unicode umum menjadi padanan ASCII agar aman untuk font standar PDF (WinAnsi). */
export function bersihkanTeksPdf(teks: string): string {
  const diganti = teks
    .replace(/[\u2013\u2014\u2212]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u00b7\u2022]/g, "*")
    .replace(/\u2026/g, "...")
    .replace(/\u00a0/g, " ")
    .replace(/\u2192/g, "->")
    .replace(/\u2265/g, ">=")
    .replace(/\u2264/g, "<=")
    .replace(/\u00d7/g, "x")
    .replace(/[\r\t]+/g, " ");
  return diganti.replace(/[^\x20-\x7e\xa0-\xff]/g, "?");
}

function twKosong(): TwBreakdownRhk {
  return {
    TW1: { jumlahLog: 0, kuantitas: 0 },
    TW2: { jumlahLog: 0, kuantitas: 0 },
    TW3: { jumlahLog: 0, kuantitas: 0 },
    TW4: { jumlahLog: 0, kuantitas: 0 },
  };
}

export function susunRingkasanArsip(
  data: DataArsipTahunan,
  hariIni: string = hariIniJakarta(),
): RingkasanArsipTahunan {
  const idRhkAktif = new Set(data.rhk.map((r) => r.id));
  const logsTerealisasi = data.logs.filter((l) => l.is_holiday || l.tanggal <= hariIni);
  const realisasiIsi = data.realisasi.filter(
    (r) => idRhkAktif.has(r.rhk_id) && r.teks.trim().length > 0,
  );
  const perRhk: RingkasanRhkArsip[] = data.rhk.map((r) => {
    const perTw = twKosong();
    let jumlahLog = 0;
    let totalKuantitas = 0;

    for (const l of logsTerealisasi) {
      if (l.is_holiday || l.rhk_id !== r.id) continue;
      jumlahLog += 1;
      const q = l.kuantitas ?? 1;
      totalKuantitas += q;
      try {
        const tw = triwulanDari(l.tanggal);
        perTw[tw].jumlahLog += 1;
        perTw[tw].kuantitas += q;
      } catch {
        // Abaikan bila format tanggal tidak valid.
      }
    }

    const rReal = realisasiIsi.filter((x) => x.rhk_id === r.id);
    let realisasiTerakhir: { periode: PeriodeSemua; teks: string } | null = null;
    for (const p of URUTAN_PERIODE_TERAKHIR) {
      const cocok = rReal.find((x) => x.periode === p);
      if (cocok) {
        realisasiTerakhir = { periode: cocok.periode, teks: cocok.teks.trim() };
        break;
      }
    }

    return { rhk: r, jumlahLog, totalKuantitas, perTw, realisasiTerakhir };
  });

  const totalLogKerja = logsTerealisasi.filter((l) => !l.is_holiday).length;
  const totalHariLibur = logsTerealisasi.filter((l) => l.is_holiday).length;
  const totalMenungguRhk = logsTerealisasi.filter((l) => !l.is_holiday && l.menunggu_rhk).length;

  return {
    totalRhk: data.rhk.length,
    totalUtama: data.rhk.filter((r) => r.jenis === "Utama").length,
    totalTambahan: data.rhk.filter((r) => r.jenis === "Tambahan").length,
    totalLogKerja,
    totalHariLibur,
    totalMenungguRhk,
    totalRealisasi: realisasiIsi.length,
    perRhk,
  };
}

/** Susun dokumen Markdown narasi realisasi SKP per RHK dan periode untuk bundel arsip. */
export function susunMarkdownRealisasi(data: DataArsipTahunan): string {
  const bagian: string[] = [
    `# Narasi Realisasi SKP Tahun ${data.tahun}`,
    "",
    `- **Nama:** ${data.profil?.nama || "-"}`,
    `- **NIP:** ${data.profil?.nip || "-"}`,
    `- **Jabatan:** ${data.profil?.jabatan || "-"}`,
    `- **Unit Kerja:** ${data.profil?.unit_kerja || data.profil?.instansi || "-"}`,
    `- **Dicetak pada:** ${data.tanggalCetak}`,
    "",
  ];

  const urutanPeriode: PeriodeSemua[] = [
    ...PERIODE_BULANAN,
    "TW1",
    "TW2",
    "TW3",
    "TW4",
    "Tahunan",
    "Final",
  ];
  for (const r of data.rhk) {
    const daftar = data.realisasi
      .filter((x) => x.rhk_id === r.id && x.teks.trim().length > 0)
      .sort((a, b) => urutanPeriode.indexOf(a.periode) - urutanPeriode.indexOf(b.periode));
    bagian.push(`## [${r.code}] ${r.short_title || r.title}`);
    if (r.title && r.short_title && r.title !== r.short_title) {
      bagian.push(`> ${r.title}`);
    }
    bagian.push("");
    if (daftar.length === 0) {
      bagian.push("_Belum ada narasi realisasi tersimpan._", "");
      continue;
    }
    for (const item of daftar) {
      bagian.push(`### ${item.periode}`, "", item.teks.trim(), "");
    }
  }

  return bagian.join("\n");
}
