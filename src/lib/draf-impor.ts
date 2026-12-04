import type { DrafRencana } from "@/lib/ai/impor";

/** Kolom metadata hasil bacaan yang dapat disunting langsung pada kartu Periksa hasil bacaan. */
export interface IsianMetadataDraf {
  nama: string;
  nip: string;
  jabatan: string;
  unitKerja: string;
  pejabatPenilai: string;
  tahun: string;
  periode: string;
  periodeEvaluasi: "" | "bulanan" | "triwulanan";
}

export interface DrafImporTersimpan {
  versi: 1;
  disimpanPada: string;
  draf: DrafRencana;
  sumber: string | null;
}

export const AWALAN_KUNCI_DRAF_IMPOR = "jk_draf_impor_skp_";
const BATAS_KARAKTER_PENYIMPANAN = 200_000;
const MAKS_UMUR_DRAF_MS = 24 * 60 * 60 * 1000;

export function kunciDrafImpor(userId?: string | null): string {
  return `${AWALAN_KUNCI_DRAF_IMPOR}${userId?.trim() || "lokal"}`;
}

/** Ambil nilai awal formulir sunting dari objek DrafRencana. */
export function ambilIsianMetadata(draf: DrafRencana): IsianMetadataDraf {
  return {
    nama: draf.pegawai.nama ?? "",
    nip: draf.pegawai.nip ?? "",
    jabatan: draf.pegawai.jabatan ?? "",
    unitKerja: draf.pegawai.unitKerja ?? "",
    pejabatPenilai: draf.pejabatPenilai.nama ?? "",
    tahun: draf.tahun ? String(draf.tahun) : "",
    periode: draf.periode ?? "",
    periodeEvaluasi: draf.periodeEvaluasi ?? "",
  };
}

const bersihOpsional = (teks: string, maks: number): string | null => {
  const s = teks.trim();
  return s ? s.slice(0, maks) : null;
};

/** Validasi dan terapkan suntingan metadata ke DrafRencana tanpa mengubah daftar RHK. */
export function terapkanMetadataDraf(
  draf: DrafRencana,
  isian: IsianMetadataDraf,
): { ok: true; draf: DrafRencana } | { ok: false; galat: string } {
  const tahunTeks = isian.tahun.trim();
  let tahunBaru: number | null = null;
  if (tahunTeks) {
    if (!/^\d{4}$/.test(tahunTeks)) {
      return { ok: false, galat: "Tahun harus berupa 4 angka (antara 2020 hingga 2100)." };
    }
    const angka = Number(tahunTeks);
    if (angka < 2020 || angka > 2100) {
      return { ok: false, galat: "Tahun harus berada di antara 2020 hingga 2100." };
    }
    tahunBaru = angka;
  }

  const evaluasiBaru =
    isian.periodeEvaluasi === "bulanan" || isian.periodeEvaluasi === "triwulanan"
      ? isian.periodeEvaluasi
      : null;

  return {
    ok: true,
    draf: {
      ...draf,
      tahun: tahunBaru,
      periode: bersihOpsional(isian.periode, 150),
      periodeEvaluasi: evaluasiBaru,
      pegawai: {
        ...draf.pegawai,
        nama: bersihOpsional(isian.nama, 150),
        nip: bersihOpsional(isian.nip, 30),
        jabatan: bersihOpsional(isian.jabatan, 150),
        unitKerja: bersihOpsional(isian.unitKerja, 200),
      },
      pejabatPenilai: {
        ...draf.pejabatPenilai,
        nama: bersihOpsional(isian.pejabatPenilai, 150),
      },
    },
  };
}

function adalahDrafValid(x: unknown): x is DrafImporTersimpan {
  if (!x || typeof x !== "object") return false;
  const o = x as Partial<DrafImporTersimpan>;
  if (o.versi !== 1 || typeof o.disimpanPada !== "string" || !o.draf || typeof o.draf !== "object") {
    return false;
  }
  const d = o.draf as Partial<DrafRencana>;
  return Array.isArray(d.rhk) && !!d.pegawai && !!d.pejabatPenilai && !!d.hitungan;
}

export function bacaDrafImporLokal(userId?: string | null): DrafImporTersimpan | null {
  if (typeof window === "undefined") return null;
  const kunci = kunciDrafImpor(userId);
  try {
    const mentah = window.localStorage.getItem(kunci);
    if (!mentah) return null;
    const hasil = JSON.parse(mentah);
    if (!adalahDrafValid(hasil)) {
      window.localStorage.removeItem(kunci);
      return null;
    }
    const disimpanMs = Date.parse(hasil.disimpanPada);
    if (Number.isNaN(disimpanMs) || Date.now() - disimpanMs > MAKS_UMUR_DRAF_MS) {
      window.localStorage.removeItem(kunci);
      return null;
    }
    return hasil;
  } catch {
    return null;
  }
}

export function simpanDrafImporLokal(
  userId: string | null | undefined,
  draf: DrafRencana,
  sumber: string | null,
): { ok: true; tersimpan: DrafImporTersimpan } | { ok: false; galat: string } {
  if (typeof window === "undefined") {
    return { ok: false, galat: "Penyimpanan lokal tidak tersedia." };
  }
  const waktu = new Date().toISOString();
  let paket: DrafImporTersimpan = { versi: 1, disimpanPada: waktu, draf, sumber };
  let serial = JSON.stringify(paket);
  if (serial.length > BATAS_KARAKTER_PENYIMPANAN) {
    // Potong teks sumber mentah terlebih dahulu agar struktur RHK tetap utuh dan tidak melewati kuota.
    paket = { versi: 1, disimpanPada: waktu, draf, sumber: null };
    serial = JSON.stringify(paket);
  }
  try {
    window.localStorage.setItem(kunciDrafImpor(userId), serial);
    return { ok: true, tersimpan: paket };
  } catch {
    return { ok: false, galat: "Gagal menyimpan draf di penyimpanan peramban (kuota penuh atau mode privat)." };
  }
}

export function hapusDrafImporLokal(userId?: string | null): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(kunciDrafImpor(userId));
  } catch {
    // Abaikan bila penyimpanan lokal tidak tersedia.
  }
}

/** Hapus semua draf impor sementara milik seluruh akun di peramban (saat keluar/hapus akun). */
export function bersihkanSemuaDrafImporLokal(): void {
  if (typeof window === "undefined") return;
  try {
    const kunciUntukHapus: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(AWALAN_KUNCI_DRAF_IMPOR)) {
        kunciUntukHapus.push(k);
      }
    }
    for (const k of kunciUntukHapus) {
      window.localStorage.removeItem(k);
    }
  } catch {
    // Abaikan bila penyimpanan lokal tidak tersedia.
  }
}

/** Ringkas waktu penyimpanan draf agar mudah dibaca pengguna. */
export function ringkasWaktuDraf(iso: string): string {
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return "baru saja";
  return t.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}
