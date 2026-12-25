import "server-only";
import { asalPublik } from "@/lib/asal";
import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { serviceSupabase } from "@/lib/supabase/service";
import {
  bangunUrlBerkasDrive,
  buatMultipartDrive,
  escapeKueriDrive,
  rapikanNamaFolderDrive,
  SCOPE_DRIVE_EMAIL,
  SCOPE_DRIVE_FILE,
  susunRencanaFolderDrive,
  type HasilUnggahDrive,
  type StatusDrive,
} from "@/lib/drive";
import { dekripsiKunci } from "@/lib/kunci-ai-kripto";

const URL_OAUTH_GOOGLE = "https://accounts.google.com/o/oauth2/v2/auth";
const URL_TOKEN_GOOGLE = "https://oauth2.googleapis.com/token";
const URL_REVOKE_GOOGLE = "https://oauth2.googleapis.com/revoke";
const URL_USERINFO_GOOGLE = "https://www.googleapis.com/oauth2/v2/userinfo";
const URL_DRIVE_FILES = "https://www.googleapis.com/drive/v3/files";
const URL_DRIVE_UPLOAD = "https://www.googleapis.com/upload/drive/v3/files";

export class GalatDrive extends Error {
  status: number;
  constructor(pesan: string, status = 400) {
    super(pesan);
    this.status = status;
  }
}

export interface KonfigOauthDrive {
  clientId: string;
  clientSecret: string;
  pickerApiKey: string | null;
  appId: string | null;
  tersedia: boolean;
  pickerTersedia: boolean;
}

export function konfigurasiDriveOauth(): KonfigOauthDrive {
  const clientId = process.env.GOOGLE_DRIVE_CLIENT_ID?.trim() ?? "";
  const clientSecret = process.env.GOOGLE_DRIVE_CLIENT_SECRET?.trim() ?? "";
  const pickerApiKey = process.env.NEXT_PUBLIC_GOOGLE_PICKER_API_KEY?.trim() || null;
  const tersedia = Boolean(clientId && clientSecret);
  const appId = clientId.includes("-") ? clientId.split("-")[0] : null;
  return {
    clientId,
    clientSecret,
    pickerApiKey,
    appId,
    tersedia,
    pickerTersedia: tersedia && Boolean(pickerApiKey),
  };
}

export function asalAplikasiDrive(request: Request): string {
  const dariEnvPublik = !process.env.APP_URL?.trim() ? process.env.NEXT_PUBLIC_APP_URL?.trim() : "";
  if (dariEnvPublik) {
    try {
      return new URL(dariEnvPublik).origin;
    } catch {
      // Lanjut ke asalPublik(request) bila NEXT_PUBLIC_APP_URL tidak valid.
    }
  }
  return asalPublik(request);
}

export function bangunUrlOauthDrive(p: {
  clientId: string;
  redirectUri: string;
  state: string;
}): string {
  const url = new URL(URL_OAUTH_GOOGLE);
  url.searchParams.set("client_id", p.clientId);
  url.searchParams.set("redirect_uri", p.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", `${SCOPE_DRIVE_FILE} ${SCOPE_DRIVE_EMAIL}`);
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("include_granted_scopes", "true");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("state", p.state);
  return url.toString();
}

export async function tukarCodeDrive(p: {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  code: string;
}): Promise<{ accessToken: string; refreshToken: string | null }> {
  const body = new URLSearchParams({
    code: p.code,
    client_id: p.clientId,
    client_secret: p.clientSecret,
    redirect_uri: p.redirectUri,
    grant_type: "authorization_code",
  });
  const res = await fetch(URL_TOKEN_GOOGLE, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    signal: AbortSignal.timeout(15_000),
  });
  const json = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    refresh_token?: string;
    error_description?: string;
  };
  if (!res.ok || !json.access_token) {
    throw new GalatDrive(json.error_description || "Gagal menukar kode otorisasi Google Drive.", 502);
  }
  return {
    accessToken: json.access_token,
    refreshToken: json.refresh_token ?? null,
  };
}

export async function segarkanAccessTokenDrive(p: {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
}): Promise<string> {
  const body = new URLSearchParams({
    client_id: p.clientId,
    client_secret: p.clientSecret,
    refresh_token: p.refreshToken,
    grant_type: "refresh_token",
  });
  const res = await fetch(URL_TOKEN_GOOGLE, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    signal: AbortSignal.timeout(15_000),
  });
  const json = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    error?: string;
  };
  if (!res.ok || !json.access_token) {
    if (json.error === "invalid_grant") {
      throw new GalatDrive("Akses Google Drive telah dicabut atau kedaluwarsa. Hubungkan ulang di halaman Integrasi.", 401);
    }
    throw new GalatDrive("Gagal menyegarkan sesi Google Drive. Coba hubungkan ulang di Integrasi.", 502);
  }
  return json.access_token;
}

export async function ambilEmailAkunDrive(accessToken: string): Promise<string | null> {
  try {
    const res = await fetch(URL_USERINFO_GOOGLE, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return null;
    const json = (await res.json().catch(() => ({}))) as { email?: string };
    return typeof json.email === "string" && json.email.includes("@") ? json.email.trim() : null;
  } catch {
    return null;
  }
}

export async function cabutTokenDrive(token: string): Promise<void> {
  try {
    await fetch(URL_REVOKE_GOOGLE, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token }).toString(),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    // Abaikan kegagalan jaringan saat revoke; token lokal tetap dihapus.
  }
}

export async function ambilStatusDrive(supabase: SupabaseClient, userId: string): Promise<StatusDrive> {
  const konfig = konfigurasiDriveOauth();
  const { data, error } = await supabase
    .from("drive_tautan")
    .select("email_drive, folder_utama_id, folder_utama_url, folder_utama_nama")
    .eq("user_id", userId)
    .maybeSingle();

  if (error || !data) {
    return {
      tersedia: konfig.tersedia,
      pickerTersedia: konfig.pickerTersedia,
      terhubung: false,
      email: null,
      folderUtamaId: null,
      folderUtamaUrl: null,
      folderUtamaNama: null,
    };
  }

  return {
    tersedia: konfig.tersedia,
    pickerTersedia: konfig.pickerTersedia,
    terhubung: true,
    email: (data.email_drive as string | null) ?? null,
    folderUtamaId: (data.folder_utama_id as string | null) ?? null,
    folderUtamaUrl: (data.folder_utama_url as string | null) ?? null,
    folderUtamaNama: (data.folder_utama_nama as string | null) ?? null,
  };
}

export async function ambilAksesDrivePengguna(
  supabase: SupabaseClient,
  userId: string,
): Promise<{
  accessToken: string;
  folderUtamaId: string | null;
  folderUtamaUrl: string | null;
  email: string | null;
}> {
  const konfig = konfigurasiDriveOauth();
  if (!konfig.tersedia) {
    throw new GalatDrive("Integrasi OAuth Google Drive belum dikonfigurasi di server ini.", 503);
  }

  const klienService = serviceSupabase() ?? supabase;
  const { data, error } = await klienService
    .from("drive_tautan")
    .select("refresh_token_ciphertext, folder_utama_id, folder_utama_url, email_drive")
    .eq("user_id", userId)
    .maybeSingle();

  if (error || !data?.refresh_token_ciphertext) {
    throw new GalatDrive("Google Drive belum terhubung. Hubungkan dulu melalui halaman Integrasi.", 400);
  }

  let refreshToken: string;
  try {
    refreshToken = dekripsiKunci(data.refresh_token_ciphertext as string, `drive_tautan:${userId}`);
  } catch {
    throw new GalatDrive("Token Google Drive tidak dapat dibaca. Silakan hubungkan ulang di Integrasi.", 401);
  }

  const accessToken = await segarkanAccessTokenDrive({
    clientId: konfig.clientId,
    clientSecret: konfig.clientSecret,
    refreshToken,
  });

  return {
    accessToken,
    folderUtamaId: (data.folder_utama_id as string | null) ?? null,
    folderUtamaUrl: (data.folder_utama_url as string | null) ?? null,
    email: (data.email_drive as string | null) ?? null,
  };
}

export async function cariAtauBuatFolderDrive(
  accessToken: string,
  nama: string,
  parentId?: string | null,
): Promise<string> {
  const namaBersih = rapikanNamaFolderDrive(nama) || "Jejak Kinerja";
  const syaratParent = parentId ? ` and '${escapeKueriDrive(parentId)}' in parents` : "";
  const q = `mimeType = 'application/vnd.google-apps.folder' and trashed = false and name = '${escapeKueriDrive(namaBersih)}'${syaratParent}`;

  const urlCari = new URL(URL_DRIVE_FILES);
  urlCari.searchParams.set("q", q);
  urlCari.searchParams.set("fields", "files(id,name)");
  urlCari.searchParams.set("pageSize", "1");

  const resCari = await fetch(urlCari.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(15_000),
  });
  if (resCari.ok) {
    const jsonCari = (await resCari.json().catch(() => ({}))) as { files?: { id?: string }[] };
    const idAda = jsonCari.files?.[0]?.id;
    if (idAda) return idAda;
  }

  const metadata: Record<string, unknown> = {
    name: namaBersih,
    mimeType: "application/vnd.google-apps.folder",
  };
  if (parentId) metadata.parents = [parentId];

  const resBuat = await fetch(`${URL_DRIVE_FILES}?fields=id`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(metadata),
    signal: AbortSignal.timeout(15_000),
  });
  const jsonBuat = (await resBuat.json().catch(() => ({}))) as { id?: string };
  if (!resBuat.ok || !jsonBuat.id) {
    throw new GalatDrive("Gagal menyiapkan folder tujuan di Google Drive.", 502);
  }
  return jsonBuat.id;
}

export async function pastikanFolderRhkDrive(p: {
  accessToken: string;
  folderUtamaId: string | null;
  tahun: number;
  kodeRhk?: string | null;
}): Promise<string> {
  const { namaInduk, namaSub } = susunRencanaFolderDrive(p.tahun, p.kodeRhk);
  const akarId = p.folderUtamaId || (await cariAtauBuatFolderDrive(p.accessToken, namaInduk));
  if (!namaSub) return akarId;
  return cariAtauBuatFolderDrive(p.accessToken, namaSub, akarId);
}

export async function unggahBerkasKeDrive(p: {
  accessToken: string;
  nama: string;
  mimeType: string;
  bytes: Uint8Array;
  parentId?: string | null;
}): Promise<HasilUnggahDrive> {
  const boundary = `jk-${crypto.randomBytes(12).toString("hex")}`;
  const metadata: Record<string, unknown> = {
    name: p.nama.slice(0, 180) || "lampiran-jejak-kinerja",
  };
  if (p.parentId) metadata.parents = [p.parentId];

  const body = buatMultipartDrive(metadata, p.mimeType, p.bytes, boundary);
  const res = await fetch(`${URL_DRIVE_UPLOAD}?uploadType=multipart&fields=id,name,webViewLink`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${p.accessToken}`,
      "Content-Type": `multipart/related; boundary=${boundary}`,
    },
    body: new Uint8Array(body),
    signal: AbortSignal.timeout(30_000),
  });

  const json = (await res.json().catch(() => ({}))) as {
    id?: string;
    name?: string;
    webViewLink?: string;
    error?: { message?: string };
  };
  if (!res.ok || !json.id) {
    throw new GalatDrive(json.error?.message || `Gagal mengunggah ${p.nama} ke Google Drive.`, 502);
  }
  return {
    id: json.id,
    nama: json.name || p.nama,
    url: json.webViewLink || bangunUrlBerkasDrive(json.id),
  };
}
