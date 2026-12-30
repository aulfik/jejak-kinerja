import type { JenisPortal } from "@/lib/portal";

// Profil pegawai yang bisa diubah pengguna di Pengaturan → Profil.
// Kolom yang sama juga diisi ulang otomatis saat Rencana SKP diimpor.

export const KOLOM_PROFIL = ["nama", "nip", "jabatan", "unit_kerja", "instansi"] as const;
export type KolomProfil = (typeof KOLOM_PROFIL)[number];
export type IsianProfil = Record<KolomProfil, string | null>;
export type IsianProfilLengkap = IsianProfil & { portal_bawaan?: JenisPortal | null };

export const PILIHAN_PORTAL_BAWAAN: readonly JenisPortal[] = ["osdm", "bkn"];
export const LABEL_PORTAL: Record<JenisPortal, string> = {
  osdm: "OSDM",
  bkn: "e-Kinerja BKN",
};

export const LABEL_PROFIL: Record<KolomProfil, string> = {
  nama: "Nama pegawai",
  nip: "NIP",
  jabatan: "Jabatan",
  unit_kerja: "Unit kerja",
  instansi: "Instansi",
};

export const BATAS_PROFIL: Record<KolomProfil, number> = {
  nama: 120,
  nip: 30,
  jabatan: 150,
  unit_kerja: 200,
  instansi: 200,
};

type Hasil = { ok: true; nilai: Partial<IsianProfilLengkap> } | { ok: false; galat: string };

/** Rapikan isian profil dari body JSON. String kosong disimpan sebagai null. */
export function rapikanProfil(body: unknown): Hasil {
  if (!body || typeof body !== "object") return { ok: false, galat: "Isian profil tidak valid." };
  const sumber = body as Record<string, unknown>;
  const adaPortal = "portal_bawaan" in sumber;
  const adaKolomDasar = KOLOM_PROFIL.some((k) => k in sumber);

  let portalBersih: JenisPortal | null | undefined;
  if (adaPortal) {
    const pv = sumber.portal_bawaan;
    if (pv === null || pv === "" || pv === undefined) {
      portalBersih = null;
    } else if (pv === "osdm" || pv === "bkn") {
      portalBersih = pv;
    } else {
      return { ok: false, galat: "Portal bawaan harus OSDM atau e-Kinerja BKN." };
    }
  }

  // Izinkan PATCH parsial hanya untuk portal_bawaan tanpa menghapus biodata pegawai.
  if (adaPortal && !adaKolomDasar) {
    return { ok: true, nilai: { portal_bawaan: portalBersih ?? null } };
  }

  const nilai = {} as Partial<IsianProfilLengkap>;
  for (const k of KOLOM_PROFIL) {
    const v = sumber[k];
    if (v !== undefined && v !== null && typeof v !== "string") {
      return { ok: false, galat: `${LABEL_PROFIL[k]} harus berupa teks.` };
    }
    const bersih = (v ?? "").replace(/\s+/g, " ").trim();
    if (bersih.length > BATAS_PROFIL[k]) {
      return { ok: false, galat: `${LABEL_PROFIL[k]} paling banyak ${BATAS_PROFIL[k]} karakter.` };
    }
    nilai[k] = bersih || null;
  }
  if (nilai.nip && !/^[0-9 ]+$/.test(nilai.nip)) {
    return { ok: false, galat: "NIP hanya boleh berisi angka dan spasi." };
  }
  if (adaPortal) {
    nilai.portal_bawaan = portalBersih ?? null;
  }
  return { ok: true, nilai };
}

/** Label metode masuk dari provider identitas Supabase. */
export function labelMetodeMasuk(provider: string): string {
  if (provider === "google") return "Google";
  if (provider === "email") return "Kode lewat email";
  return provider;
}
