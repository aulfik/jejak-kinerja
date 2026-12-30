// Aturan deterministik untuk draf Rencana SKP, berlaku sama untuk semua penyedia AI.

import { bersihkanNipDraf } from "@/lib/privasi";
import type { JenisPortal } from "@/lib/portal";

export type IndikatorTerstrukturKontrak = {
  teks: string;
  aspek?: ("kuantitas" | "kualitas" | "waktu" | "biaya")[];
  target?: {
    operator: "=" | ">=" | "<=";
    nilai: number;
    satuan: string;
    per: string | null;
    catatan: string | null;
  } | null;
  jenisBukti?: string[];
  catatan?: string;
  eksternalId?: string | null;
  indikatorKunci?: string | null;
  targetTeks?: string | null;
  perspektif?: string | null;
};

/** Normalisasi label status SKP portal (mis. "Draft", "Pengajuan", "Persetujuan") ke huruf kecil. */
export function normalisasiStatusPortal(raw: string | null | undefined): string | null {
  const bersih = (raw ?? "").trim().toLowerCase();
  if (!bersih) return null;
  return bersih.slice(0, 40);
}

type RhkDraf = { code: string; jenis: "Utama" | "Tambahan" };
type DrafDenganKode<R extends RhkDraf> = {
  rhk: R[];
  peringatan: { rhkCode: string | null; pesan: string }[];
};

/**
 * Kode RHK selalu U-<n> untuk Utama dan T-<n> untuk Tambahan, bernomor urut sesuai dokumen.
 * Model kadang memakai penomoran bagian dokumen ("A.1", "B.2"); kode itu diganti dan rujukan di
 * peringatan ikut dipetakan.
 */
export function normalisasiKode<R extends RhkDraf, D extends DrafDenganKode<R>>(draf: D): D {
  const peta = new Map<string, string>();
  let u = 0;
  let t = 0;
  const rhk = draf.rhk.map((r) => {
    const baru = r.jenis === "Utama" ? `U-${++u}` : `T-${++t}`;
    if (!peta.has(r.code)) peta.set(r.code, baru);
    return { ...r, code: baru };
  });
  const peringatan = draf.peringatan.map((p) => ({
    ...p,
    rhkCode: p.rhkCode ? (peta.get(p.rhkCode) ?? p.rhkCode) : null,
  }));
  return { ...draf, rhk, peringatan };
}

/** Nomor RHK dari kode buatan model ("U-5", "UTAMA5", "A.5", "5"); null bila tidak ada angka. */
export function nomorKode(code: string): number | null {
  const m = code.match(/(\d+)\s*$/);
  return m ? Number(m[1]) : null;
}

type RhkGabung = {
  code: string;
  jenis: "Utama" | "Tambahan";
  eksternalId?: string | null;
  rhkPimpinan?: string | null;
  indikator?: IndikatorTerstrukturKontrak[];
};
type Peringatan = { rhkCode: string | null; pesan: string };
type Orang = Record<string, string | null>;

export type DrafGabung<R extends RhkGabung> = {
  tahun: number | null;
  periode: string | null;
  instansi: string | null;
  periodeEvaluasi: "bulanan" | "triwulanan" | null;
  portal?: JenisPortal | null;
  eksternalId?: string | null;
  periodeMulai?: string | null;
  periodeAkhir?: string | null;
  labelPeriode?: string | null;
  statusPortal?: string | null;
  pendekatan?: string | null;
  pegawai: Orang;
  pejabatPenilai: Orang;
  rhk: R[];
  hitungan: { rhkUtamaDiDokumen: number; rhkTambahanDiDokumen: number };
  peringatan: Peringatan[];
};

export type RevisiGabung<R extends RhkGabung> = {
  rhkBaru: R[];
  hapusRhk: string[];
  identitas: {
    tahun: number | null;
    periode: string | null;
    instansi: string | null;
    periodeEvaluasi: "bulanan" | "triwulanan" | null;
    portal?: JenisPortal | null;
    eksternalId?: string | null;
    periodeMulai?: string | null;
    periodeAkhir?: string | null;
    labelPeriode?: string | null;
    statusPortal?: string | null;
    pendekatan?: string | null;
    pegawai: Orang;
    pejabatPenilai: Orang;
  };
  hitungan: { rhkUtamaDiDokumen: number | null; rhkTambahanDiDokumen: number | null };
  peringatan: Peringatan[];
};

const awalan = (jenis: RhkGabung["jenis"]) => (jenis === "Utama" ? "U" : "T");

/** Isi field yang tidak null dari `ubah`; null berarti tetap. */
function timpaOrang(lama: Orang, ubah: Orang): Orang {
  const hasil = { ...lama };
  for (const [k, v] of Object.entries(ubah)) if (v !== null && v !== undefined) hasil[k] = v;
  return hasil;
}

/**
 * Terapkan perubahan dari chat ke draf Rencana SKP. Nomor RHK mengikuti dokumen, jadi kode tidak
 * dinomori ulang: RHK baru bernomor sama menggantikan yang lama, nomor baru disisipkan di urutannya.
 * RHK baru tanpa nomor ditaruh di akhir kelompoknya.
 */
export function gabungRevisiRencana<R extends RhkGabung, D extends DrafGabung<R>>(
  draf: D,
  revisi: RevisiGabung<R>,
): { draf: D; ditambah: string[]; diganti: string[]; dihapus: string[] } {
  const kodeAsal = new Map<string, string>(); // kode buatan model → kode baku
  const hapus = new Set(
    revisi.hapusRhk.map((c) => {
      const n = nomorKode(c);
      const lama = draf.rhk.find((r) => r.code === c || (n !== null && nomorKode(r.code) === n && c.toUpperCase().startsWith(awalan(r.jenis))));
      return lama?.code ?? c;
    }),
  );
  let rhk = draf.rhk.filter((r) => !hapus.has(r.code));
  const dihapus = draf.rhk.filter((r) => hapus.has(r.code)).map((r) => r.code);
  const ditambah: string[] = [];
  const diganti: string[] = [];

  for (const baru of revisi.rhkBaru) {
    const a = awalan(baru.jenis);
    const nomor =
      nomorKode(baru.code) ??
      Math.max(0, ...rhk.filter((r) => r.jenis === baru.jenis).map((r) => nomorKode(r.code) ?? 0)) + 1;
    const kode = `${a}-${nomor}`;
    kodeAsal.set(baru.code, kode);
    const rapi = { ...baru, code: kode };
    const i = rhk.findIndex((r) => r.code === kode);
    if (i >= 0) {
      rhk = rhk.map((r, j) => (j === i ? rapi : r));
      diganti.push(kode);
    } else {
      rhk = [...rhk, rapi];
      ditambah.push(kode);
    }
  }

  rhk = [...rhk].sort((x, y) => {
    if (x.jenis !== y.jenis) return x.jenis === "Utama" ? -1 : 1;
    return (nomorKode(x.code) ?? 0) - (nomorKode(y.code) ?? 0);
  });

  const berubah = new Set([...ditambah, ...diganti, ...dihapus]);
  const peringatan = [
    ...draf.peringatan.filter((p) => !p.rhkCode || !berubah.has(p.rhkCode)),
    ...revisi.peringatan.map((p) => ({
      ...p,
      rhkCode: p.rhkCode ? (kodeAsal.get(p.rhkCode) ?? p.rhkCode) : null,
    })),
  ];

  const id = revisi.identitas;
  const pegawai = timpaOrang(draf.pegawai, id.pegawai);
  const pejabatPenilai = timpaOrang(draf.pejabatPenilai, id.pejabatPenilai);
  const hasil: D = {
    ...draf,
    tahun: id.tahun ?? draf.tahun,
    periode: id.periode ?? draf.periode,
    instansi: id.instansi ?? draf.instansi,
    periodeEvaluasi: id.periodeEvaluasi ?? draf.periodeEvaluasi,
    pegawai: { ...pegawai, nip: bersihkanNipDraf(pegawai.nip) },
    pejabatPenilai: { ...pejabatPenilai, nip: bersihkanNipDraf(pejabatPenilai.nip) },
    rhk,
    hitungan: {
      rhkUtamaDiDokumen: revisi.hitungan.rhkUtamaDiDokumen ?? draf.hitungan.rhkUtamaDiDokumen,
      rhkTambahanDiDokumen: revisi.hitungan.rhkTambahanDiDokumen ?? draf.hitungan.rhkTambahanDiDokumen,
    },
    peringatan,
  };
  return { draf: hasil, ditambah, diganti, dihapus };
}

/** RHK yang masih kurang menurut penomoran dokumen; null bila sudah lengkap. */
export function kekuranganRhk(draf: {
  rhk: RhkGabung[];
  hitungan: { rhkUtamaDiDokumen: number; rhkTambahanDiDokumen: number };
}): { utama: number; tambahan: number } | null {
  const utama = draf.rhk.filter((r) => r.jenis === "Utama").length;
  const tambahan = draf.rhk.length - utama;
  const kurangU = draf.hitungan.rhkUtamaDiDokumen - utama;
  const kurangT = draf.hitungan.rhkTambahanDiDokumen - tambahan;
  return kurangU > 0 || kurangT > 0 ? { utama: Math.max(0, kurangU), tambahan: Math.max(0, kurangT) } : null;
}

export type FilterJenisRhk = "semua" | "Utama" | "Tambahan";

/** Saring RHK secara instan di klien menurut kata kunci dan jenis (Semua / Utama / Tambahan). */
export function saringRhk<
  R extends {
    code: string;
    jenis?: string | null;
    title?: string | null;
    short_title?: string | null;
    indikator?: string[] | null;
    target_deskripsi?: string | null;
    default_satuan?: string | null;
    penugasan_dari?: string[] | null;
  },
>(daftar: R[], cari: string, jenis: FilterJenisRhk): R[] {
  const q = cari.trim().toLowerCase();
  return daftar.filter((r) => {
    if (jenis !== "semua" && (r.jenis ?? "").toLowerCase() !== jenis.toLowerCase()) return false;
    if (!q) return true;
    const gabung = [
      r.code,
      r.title,
      r.short_title,
      ...(r.indikator ?? []),
      r.target_deskripsi,
      r.default_satuan,
      ...(r.penugasan_dari ?? []),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return gabung.includes(q);
  });
}

/**
 * Mengembalikan true bila `shortTitle` hanyalah duplikasi atau potongan awal mentah dari `title`
 * (misalnya hasil `.slice(0, 60)` saat impor dari ekstensi), bukan ringkasan singkat terpisah.
 */
export function adalahPotonganJudul(
  title: string | null | undefined,
  shortTitle: string | null | undefined,
): boolean {
  const t = (title ?? "").replace(/\s+/g, " ").trim();
  const s = (shortTitle ?? "").replace(/\s+/g, " ").trim();
  if (!t || !s) return true;
  const tBersih = t
    .replace(/\s*\(Penugasan\s+dari\s+[^)]*\)\s*/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  const tl = t.toLowerCase();
  const tBl = tBersih.toLowerCase();
  const sl = s.toLowerCase();
  if (sl === tl || sl === tBl) return true;

  const sTanpaElipsis = sl.replace(/[…]+$|\.{3}$/, "").trim();
  if (!sTanpaElipsis) return true;

  const dasar = tl.startsWith(sTanpaElipsis) ? tl : tBl.startsWith(sTanpaElipsis) ? tBl : null;
  if (!dasar) return false;

  const charBerikut = dasar.charAt(sTanpaElipsis.length);
  // Terpotong di tengah kata (mis. "sesu" dari "sesuai", "objekt" dari "objektif", "mah" dari "mahasiswa")
  if (charBerikut && /[\p{L}\p{N}]/u.test(charBerikut)) return true;
  // Potongan panjang mendekati batas 60 karakter meski jatuh di spasi (mis. 59 karakter)
  if (sTanpaElipsis.length >= 45) return true;
  return false;
}

/**
 * Mengembalikan `{ utama, subjudul }` untuk tampilan kartu RHK.
 * Jika `shortTitle` hanya potongan awal `title`, tampilkan `title` utuh sekali saja tanpa duplikasi.
 */
export function judulTampilRhk(
  title: string | null | undefined,
  shortTitle: string | null | undefined,
): { utama: string; subjudul: string | null } {
  const t = (title ?? "").trim();
  const s = (shortTitle ?? "").trim();
  if (!t) return { utama: s, subjudul: null };
  if (!s || adalahPotonganJudul(t, s)) {
    return { utama: t, subjudul: null };
  }
  return { utama: s, subjudul: t };
}
