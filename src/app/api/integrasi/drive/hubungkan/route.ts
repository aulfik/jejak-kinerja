import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { rapikanTujuanOauthDrive } from "@/lib/drive";
import { asalAplikasiDrive, bangunUrlOauthDrive, konfigurasiDriveOauth } from "@/lib/drive-server";
import { tandaTanganiCookieOauth } from "@/lib/kunci-ai-kripto";

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const url = new URL(request.url);
  const dari = rapikanTujuanOauthDrive(url.searchParams.get("dari"));
  const asal = asalAplikasiDrive(request);
  const konfig = konfigurasiDriveOauth();

  if (!konfig.tersedia) {
    return NextResponse.redirect(
      `${asal}${dari}?drive_galat=${encodeURIComponent("OAuth Google Drive belum dikonfigurasi di server ini.")}`,
    );
  }

  const state = crypto.randomBytes(24).toString("base64url");
  const redirectUri = `${asal}/api/integrasi/drive/callback`;
  const authUrl = bangunUrlOauthDrive({
    clientId: konfig.clientId,
    redirectUri,
    state,
  });

  let payload: string;
  try {
    const exp = Math.floor(Date.now() / 1000) + 600;
    payload = tandaTanganiCookieOauth(JSON.stringify({ state, dari, uid: user.id, exp }));
  } catch (err) {
    console.error("Gagal menandatangani cookie OAuth Drive:", err instanceof Error ? err.message : err);
    return NextResponse.redirect(
      `${asal}${dari}?drive_galat=${encodeURIComponent("Layanan tautan Google Drive belum siap di server ini.")}`,
    );
  }
  const res = NextResponse.redirect(authUrl);
  res.cookies.set("jk_drive_oauth", payload, {
    httpOnly: true,
    sameSite: "lax",
    path: "/api/integrasi/drive",
    maxAge: 600,
    secure: asal.startsWith("https://"),
  });
  return res;
}
