// Profil pegawai yang bisa diubah pengguna di Pengaturan → Profil.
// Kolom yang sama juga diisi ulang otomatis saat Rencana SKP diimpor.

export const KOLOM_PROFIL = ["nama", "nip", "jabatan", "unit_kerja", "instansi"] as const;
export type KolomProfil = (typeof KOLOM_PROFIL)[number];
export type IsianProfil = Record<KolomProfil, string | null>;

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

type Hasil = { ok: true; nilai: IsianProfil } | { ok: false; galat: string };

/** Rapikan isian profil dari body JSON. String kosong disimpan sebagai null. */
export function rapikanProfil(body: unknown): Hasil {
  if (!body || typeof body !== "object") return { ok: false, galat: "Isian profil tidak valid." };
  const sumber = body as Record<string, unknown>;
  const nilai = {} as IsianProfil;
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
  return { ok: true, nilai };
}

/** Label metode masuk dari provider identitas Supabase. */
export function labelMetodeMasuk(provider: string): string {
  if (provider === "google") return "Google";
  if (provider === "email") return "Kode lewat email";
  return provider;
}
