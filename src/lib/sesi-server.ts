import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { ambilKredit } from "@/lib/kredit-server";

export type ProfilPengguna = {
  nama: string | null;
  nip: string | null;
  jabatan: string | null;
  unit_kerja: string | null;
  instansi: string | null;
  onboarding: unknown;
  folder_drive_utama: string | null;
  persona: unknown;
};

export type IdentitasSesi = {
  id: string;
  email: string | null;
};

export const serverSupabase = cache(createClient);

/**
 * Ambil identitas ringkas pengguna pada Server Component.
 * Memakai getClaims() (verifikasi JWT lokal via JWKS di Supabase Cloud; jatuh ke getUser() pada HS256 lokal)
 * sehingga tidak mengulang round-trip ke server Auth setelah middleware.ts memvalidasi sesi.
 */
export const ambilUserCached = cache(async (): Promise<IdentitasSesi | null> => {
  const supabase = await serverSupabase();
  const { data, error } = await supabase.auth.getClaims();
  if (!error && data?.claims?.sub) {
    return {
      id: data.claims.sub,
      email: typeof data.claims.email === "string" ? data.claims.email : null,
    };
  }
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ? { id: user.id, email: user.email ?? null } : null;
});

export const ambilProfilCached = cache(async (): Promise<ProfilPengguna | null> => {
  const supabase = await serverSupabase();
  const { data, error } = await supabase
    .from("profiles")
    .select("nama, nip, jabatan, unit_kerja, instansi, onboarding, folder_drive_utama, persona")
    .maybeSingle();
  if (error) console.error("Gagal membaca profil:", error.message);
  return (data as ProfilPengguna | null) ?? null;
});

export const ambilKreditCached = cache(async () => ambilKredit(await serverSupabase()));
