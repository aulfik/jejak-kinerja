import "server-only";
import { cache } from "react";
import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { ambilUserCached, serverSupabase } from "@/lib/sesi-server";
import type {
  BarisPembayaranAdmin,
  BarisPembayaranTertundaAdmin,
  BarisPenggunaAdmin,
  RingkasanAdmin,
} from "@/lib/admin";

function cocokAllowlistEnv(email: string): boolean {
  const daftar = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return daftar.length === 0 || daftar.includes(email.toLowerCase());
}

/**
 * Cek apakah pengguna masuk terdaftar sebagai admin.
 * `public.admin_users` adalah sumber kebenaran tunggal pencabutan akses admin di lapisan database/PostgREST.
 * Env `ADMIN_EMAILS` hanya menjadi lapis allowlist tambahan di Next.js; untuk mencabut akses penuh, hapus baris di `public.admin_users`.
 */
export const adalahAdminCached = cache(async (): Promise<boolean> => {
  const user = await ambilUserCached();
  if (!user?.email || !cocokAllowlistEnv(user.email)) return false;
  const supabase = await serverSupabase();
  const { data, error } = await supabase.rpc("adalah_admin");
  return !error && data === true;
});

export async function wajibAdminApi(): Promise<
  | { ok: true; supabase: Awaited<ReturnType<typeof serverSupabase>>; user: User }
  | { ok: false; response: NextResponse }
> {
  const supabase = await serverSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, response: NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 }) };
  }
  if (!user.email || !cocokAllowlistEnv(user.email)) {
    return { ok: false, response: NextResponse.json({ galat: "Akses ditolak." }, { status: 403 }) };
  }
  const { data, error } = await supabase.rpc("adalah_admin");
  if (error || data !== true) {
    return { ok: false, response: NextResponse.json({ galat: "Akses ditolak." }, { status: 403 }) };
  }
  return { ok: true, supabase, user };
}

export async function ambilRingkasanAdmin(): Promise<RingkasanAdmin> {
  const supabase = await serverSupabase();
  const { data, error } = await supabase.rpc("panel_admin_ringkasan");
  if (error || !data) throw new Error(error?.message || "Gagal memuat ringkasan admin.");
  return data as RingkasanAdmin;
}

export async function ambilDaftarPenggunaAdmin(cari = "", batas = 50, geser = 0): Promise<BarisPenggunaAdmin[]> {
  const supabase = await serverSupabase();
  const { data, error } = await supabase.rpc("panel_admin_pengguna", {
    p_cari: cari || null,
    p_batas: batas,
    p_geser: geser,
  });
  if (error || !Array.isArray(data)) throw new Error(error?.message || "Gagal memuat daftar pengguna.");
  return data as BarisPenggunaAdmin[];
}

export async function ambilDaftarPembayaranAdmin(batas = 50): Promise<BarisPembayaranAdmin[]> {
  const supabase = await serverSupabase();
  const { data, error } = await supabase.rpc("panel_admin_pembayaran", { p_batas: batas });
  if (error || !Array.isArray(data)) throw new Error(error?.message || "Gagal memuat riwayat pembayaran.");
  return data as BarisPembayaranAdmin[];
}

export async function ambilDaftarPembayaranTertundaAdmin(batas = 50): Promise<BarisPembayaranTertundaAdmin[]> {
  const supabase = await serverSupabase();
  const { data, error } = await supabase.rpc("panel_admin_pembayaran_tertunda", { p_batas: batas });
  if (error || !Array.isArray(data)) return [];
  return data as BarisPembayaranTertundaAdmin[];
}
