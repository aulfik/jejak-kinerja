/** Pembantu murni untuk tautan, folder, dan unggahan Google Drive (scope drive.file). */

export const SCOPE_DRIVE_FILE = "https://www.googleapis.com/auth/drive.file";
export const SCOPE_DRIVE_EMAIL = "https://www.googleapis.com/auth/userinfo.email";

export interface StatusDrive {
  tersedia: boolean;
  pickerTersedia: boolean;
  terhubung: boolean;
  email: string | null;
  folderUtamaId: string | null;
  folderUtamaUrl: string | null;
  folderUtamaNama: string | null;
}

export interface PilihanDrive {
  id: string;
  nama: string;
  url: string;
  mimeType: string;
}

export interface HasilUnggahDrive {
  id: string;
  nama: string;
  url: string;
}

const POLA_ID_DRIVE = /^[a-zA-Z0-9_-]{10,128}$/;

/** Mengekstrak ID folder/berkas Google Drive dari URL drive.google.com, atau null jika tidak cocok. */
export function ekstrakIdDrive(url: string | null | undefined): string | null {
  if (!url) return null;
  const bersih = url.trim();
  if (!bersih) return null;
  try {
    const parsed = new URL(bersih);
    const host = parsed.hostname.toLowerCase();
    if (host !== "drive.google.com" && host !== "docs.google.com") return null;

    // Pola /drive/folders/<id> atau /drive/u/0/folders/<id>
    const mFolder = parsed.pathname.match(/\/folders\/([a-zA-Z0-9_-]{10,128})/);
    if (mFolder?.[1] && POLA_ID_DRIVE.test(mFolder[1])) return mFolder[1];

    // Pola /file/d/<id> atau /document/d/<id>
    const mFile = parsed.pathname.match(/\/d\/([a-zA-Z0-9_-]{10,128})/);
    if (mFile?.[1] && POLA_ID_DRIVE.test(mFile[1])) return mFile[1];

    // Pola ?id=<id>
    const qId = parsed.searchParams.get("id");
    if (qId && POLA_ID_DRIVE.test(qId)) return qId;
  } catch {
    return null;
  }
  return null;
}

export function bangunUrlFolderDrive(folderId: string): string {
  return `https://drive.google.com/drive/folders/${encodeURIComponent(folderId)}`;
}

export function bangunUrlBerkasDrive(fileId: string): string {
  return `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view`;
}

/** Merapikan nama folder agar aman dari karakter kontrol dan slash. */
export function rapikanNamaFolderDrive(nama: string): string {
  return nama
    .replace(/[\\/\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}

/** Menyusun pasangan nama folder bawaan: "Jejak Kinerja <Tahun>" dan subfolder kode RHK jika ada. */
export function susunRencanaFolderDrive(tahun: number, kodeRhk?: string | null): {
  namaInduk: string;
  namaSub: string | null;
} {
  const tahunAman = Number.isInteger(tahun) && tahun >= 2000 && tahun <= 2100 ? tahun : new Date().getFullYear();
  const kodeBersih = kodeRhk ? rapikanNamaFolderDrive(kodeRhk) : "";
  return {
    namaInduk: `Jejak Kinerja ${tahunAman}`,
    namaSub: kodeBersih || null,
  };
}

/** Escaping nilai literal string untuk parameter kueri `q` Google Drive API v3. */
export function escapeKueriDrive(teks: string): string {
  return teks.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

/** Daftar jalur aplikasi yang diizinkan sebagai tujuan balik setelah OAuth Drive. */
const JALUR_OAUTH_SAH = new Set(["/integrasi", "/pengaturan", "/rencana", "/catat", "/log"]);

export function rapikanTujuanOauthDrive(masukan: string | null | undefined): string {
  if (!masukan) return "/integrasi";
  const bersih = masukan.trim();
  return JALUR_OAUTH_SAH.has(bersih) ? bersih : "/integrasi";
}

/** Membentuk body multipart/related untuk unggahan berkas ke Google Drive API v3. */
export function buatMultipartDrive(
  metadata: Record<string, unknown>,
  mimeType: string,
  bytes: Uint8Array,
  boundary: string,
): Buffer {
  const awal = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n` +
      `--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`,
    "utf8",
  );
  const akhir = Buffer.from(`\r\n--${boundary}--`, "utf8");
  return Buffer.concat([awal, Buffer.from(bytes), akhir]);
}
