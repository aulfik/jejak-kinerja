import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { serviceSupabase } from "@/lib/supabase/service";
import { ekstrakIdDrive, rapikanTujuanOauthDrive } from "@/lib/drive";
import {
  ambilEmailAkunDrive,
  asalAplikasiDrive,
  GalatDrive,
  konfigurasiDriveOauth,
  tukarCodeDrive,
} from "@/lib/drive-server";
import { enkripsiKunci, verifikasiCookieOauth } from "@/lib/kunci-ai-kripto";

function cocokStateKonstan(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const asal = asalAplikasiDrive(request);
  const cookieStore = await cookies();
  const mentahCookie = cookieStore.get("jk_drive_oauth")?.value ?? "";

  let stateCookie = "";
  let dari = "/integrasi";
  if (mentahCookie) {
    try {
      const jsonMentah = verifikasiCookieOauth(mentahCookie);
      if (jsonMentah) {
        const parsed = JSON.parse(jsonMentah) as {
          state?: string;
          dari?: string;
          uid?: string;
          exp?: number;
        };
        const sekarangDetik = Math.floor(Date.now() / 1000);
        const expValid =
          typeof parsed.exp === "number" && Number.isFinite(parsed.exp) && parsed.exp >= sekarangDetik;
        if (parsed.uid && parsed.uid === user.id && expValid) {
          stateCookie = parsed.state ?? "";
          dari = rapikanTujuanOauthDrive(parsed.dari);
        }
      }
    } catch {
      // Cookie rusak atau milik akun lain akan gagal saat validasi state di bawah.
    }
  }

  const selesaiRedirect = (query: string) => {
    const res = NextResponse.redirect(`${asal}${dari}?${query}`);
    res.cookies.delete({ name: "jk_drive_oauth", path: "/api/integrasi/drive" });
    return res;
  };

  const url = new URL(request.url);
  const errorOauth = url.searchParams.get("error");
  if (errorOauth) {
    return selesaiRedirect(`drive_galat=${encodeURIComponent("Otorisasi Google Drive dibatalkan.")}`);
  }

  const stateQuery = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code") ?? "";
  if (!stateCookie || !stateQuery || !cocokStateKonstan(stateCookie, stateQuery) || !code) {
    return selesaiRedirect(`drive_galat=${encodeURIComponent("Sesi tautan Google Drive kedaluwarsa atau tidak sah.")}`);
  }

  const konfig = konfigurasiDriveOauth();
  if (!konfig.tersedia) {
    return selesaiRedirect(`drive_galat=${encodeURIComponent("OAuth Google Drive belum dikonfigurasi di server.")}`);
  }

  try {
    const redirectUri = `${asal}/api/integrasi/drive/callback`;
    const token = await tukarCodeDrive({
      clientId: konfig.clientId,
      clientSecret: konfig.clientSecret,
      redirectUri,
      code,
    });

    const klienService = serviceSupabase() ?? supabase;
    const [{ data: lama }, { data: profil }] = await Promise.all([
      klienService
        .from("drive_tautan")
        .select("refresh_token_ciphertext, folder_utama_id, folder_utama_url, folder_utama_nama")
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase.from("profiles").select("folder_drive_utama").eq("id", user.id).maybeSingle(),
    ]);

    const cipher = token.refreshToken
      ? enkripsiKunci(token.refreshToken, `drive_tautan:${user.id}`)
      : (lama?.refresh_token_ciphertext as string | null);

    if (!cipher) {
      return selesaiRedirect(
        `drive_galat=${encodeURIComponent("Token penyegar Google Drive tidak diterima. Silakan hubungkan ulang.")}`,
      );
    }

    const email = await ambilEmailAkunDrive(token.accessToken);
    const folderUrlProfil = (profil?.folder_drive_utama as string | null) ?? null;
    const folderIdProfil = ekstrakIdDrive(folderUrlProfil);

    const { error } = await klienService.from("drive_tautan").upsert(
      {
        user_id: user.id,
        email_drive: email,
        refresh_token_ciphertext: cipher,
        folder_utama_id: (lama?.folder_utama_id as string | null) ?? folderIdProfil,
        folder_utama_url: (lama?.folder_utama_url as string | null) ?? folderUrlProfil,
        folder_utama_nama: (lama?.folder_utama_nama as string | null) ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );

    if (error) {
      return selesaiRedirect(`drive_galat=${encodeURIComponent("Gagal menyimpan tautan Google Drive.")}`);
    }

    return selesaiRedirect("drive=terhubung");
  } catch (e) {
    const pesan = e instanceof GalatDrive ? e.message : "Gagal menyelesaikan otorisasi Google Drive.";
    return selesaiRedirect(`drive_galat=${encodeURIComponent(pesan)}`);
  }
}
