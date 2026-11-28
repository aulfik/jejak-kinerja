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

export const serverSupabase = cache(createClient);

export const ambilUserCached = cache(async () => {
  const supabase = await serverSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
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
