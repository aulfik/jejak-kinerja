import "server-only";
import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { pesanKreditKurang, type FiturKredit, type RingkasKredit } from "@/lib/kredit";
import type { KunciAiAktif } from "@/lib/kunci-ai";
import { ambilKunciAiAktif } from "@/lib/kunci-ai-server";

export async function ambilKredit(supabase: SupabaseClient): Promise<RingkasKredit | null> {
  const { data, error } = await supabase.rpc("saldo_kredit");
  if (error || !data) {
    if (error) console.error("Gagal membaca saldo kredit:", error.message);
    return null;
  }
  return { saldo: Number(data.saldo) || 0, ditahan: Number(data.ditahan) || 0, pernahBeli: !!data.pernahBeli };
}

export type HasilKreditAtauByok =
  | { ok: true; kunciAktif: KunciAiAktif | null }
  | { ok: false; response: NextResponse };

export interface OpsiKredit {
  /** Paksa penahanan & penagihan kredit platform meski pengguna menyalakan BYOK (mis. STT platform). */
  abaikanByok?: boolean;
  /** ID pengguna terverifikasi untuk scoping lookup BYOK saat klien tidak menyimpan sesi cookie. */
  userId?: string;
  /** Access token Bearer terverifikasi (mis. ekstensi stateless) agar tidak memanggil getSession/refreshSession. */
  bearerToken?: string;
}

function ekstrakExpJwt(token: string): number | null {
  const bagian = token.split(".");
  if (bagian.length !== 3 || !bagian[1]) return null;
  try {
    const payload = JSON.parse(Buffer.from(bagian[1], "base64url").toString("utf8")) as { exp?: unknown };
    return typeof payload.exp === "number" && Number.isFinite(payload.exp) ? payload.exp : null;
  } catch {
    return null;
  }
}

/**
 * Tahan perkiraan kredit sekaligus ikat keputusan BYOK (`kunciAktif`) dalam satu langkah
 * agar perubahan pengaturan kunci pribadi di tengah eksekusi tidak menyebabkan ketidaksinkronan tagihan.
 */
export async function siapkanKreditAtauTolak(
  supabase: SupabaseClient,
  fitur: FiturKredit,
  permintaanId: string,
  userIdService?: string,
  opsi?: OpsiKredit,
): Promise<HasilKreditAtauByok> {
  // Pastikan JWT belum mendekati kedaluwarsa sebelum panggilan AI (hingga 300 detik) supaya pencatatan
  // ai_usage setelah AI selesai tidak ditolak 401 (KRITIS-01).
  if (!userIdService) {
    const batasSegar = Math.floor(Date.now() / 1000) + 600;
    if (opsi?.bearerToken) {
      const exp = ekstrakExpJwt(opsi.bearerToken);
      if (!exp || exp < batasSegar) {
        return {
          ok: false,
          response: NextResponse.json(
            { galat: "Sesi Anda hampir berakhir. Silakan masuk kembali di ekstensi." },
            { status: 401 },
          ),
        };
      }
    } else if (supabase.auth?.getSession) {
      const { data: sesiAwal } = await supabase.auth.getSession();
      let exp = sesiAwal.session?.expires_at ?? 0;
      if (!sesiAwal.session || exp < batasSegar) {
        const { data: segar, error: eSegar } = await supabase.auth.refreshSession();
        exp = segar.session?.expires_at ?? 0;
        if (eSegar || !segar.session || exp < batasSegar) {
          return {
            ok: false,
            response: NextResponse.json(
              { galat: "Sesi Anda hampir berakhir. Silakan muat ulang halaman atau masuk kembali." },
              { status: 401 },
            ),
          };
        }
      }
    }
  }

  // Pengguna yang mengaktifkan kunci API pribadi (BYOK) tidak ditahan atau dipotong kredit platform,
  // kecuali jalur tersebut tetap memakai kunci platform (mis. STT Whisper untuk BYOK non-OpenAI).
  if (!opsi?.abaikanByok) {
    const kunciPribadi = await ambilKunciAiAktif(supabase, userIdService ?? opsi?.userId);
    if (kunciPribadi) return { ok: true, kunciAktif: kunciPribadi };
  }

  const { data, error } = userIdService
    ? await supabase.rpc("telegram_tahan_kredit", {
        p_user: userIdService,
        p_fitur: fitur,
        p_permintaan_id: permintaanId,
      })
    : await supabase.rpc("tahan_kredit", { p_fitur: fitur, p_permintaan_id: permintaanId });
  if (error) {
    console.error("Gagal menahan kredit:", error.message);
    return {
      ok: false,
      response: NextResponse.json({ galat: "Saldo kredit tidak bisa diperiksa. Coba lagi sebentar." }, { status: 503 }),
    };
  }
  if (data?.ok) return { ok: true, kunciAktif: null };
  const tersedia = Number(data?.tersedia) || 0;
  const perkiraan = Number(data?.perkiraan) || 0;
  return {
    ok: false,
    response: NextResponse.json(
      { galat: pesanKreditKurang(tersedia, perkiraan), kreditHabis: true, saldo: Number(data?.saldo) || 0, perkiraan },
      { status: 402 },
    ),
  };
}

/**
 * Tahan perkiraan kredit sebelum memanggil AI. Mengembalikan respons 402 bila kredit tidak cukup, atau null bila
 * boleh lanjut. Pemakaian sebenarnya dipotong database saat baris ai_usage permintaan ini tercatat.
 */
export async function tahanKreditAtauTolak(
  supabase: SupabaseClient,
  fitur: FiturKredit,
  permintaanId: string,
  userIdService?: string,
): Promise<NextResponse | null> {
  const hasil = await siapkanKreditAtauTolak(supabase, fitur, permintaanId, userIdService);
  return hasil.ok ? null : hasil.response;
}

/**
 * Lepas hold `kredit_tahan` pada kegagalan atau pembatalan terminal agar saldo pengguna
 * tidak tertahan 10 menit. Tidak pernah melempar galat.
 */
export async function lepasKreditTahan(
  supabase: SupabaseClient,
  permintaanId: string,
  userIdService?: string,
): Promise<void> {
  try {
    await supabase.rpc("lepas_kredit_tahan", {
      p_permintaan_id: permintaanId,
      p_user_id: userIdService ?? null,
    });
  } catch (e) {
    console.error("Gagal melepas hold kredit_tahan:", e instanceof Error ? e.message : e);
  }
}
