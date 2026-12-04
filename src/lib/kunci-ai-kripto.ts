import crypto from "node:crypto";

const AWALAN_V1 = "v1";
const AWALAN_V2 = "v2";
const KUNCI_LOKAL_FALLBACK = "jejak-kinerja-local-dev-byok-secret-only";

function apakahOriginLokalUntukFallback(): boolean {
  const appUrl = (process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || "").trim();
  if (!appUrl) return true;
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(appUrl);
}

function kunciEnkripsi(): Buffer {
  const rahasia = process.env.BYOK_ENCRYPTION_KEY?.trim();
  if (!rahasia) {
    const fallbackDiizinkan =
      !process.env.VERCEL &&
      process.env.BYOK_ALLOW_DEV_FALLBACK === "1" &&
      apakahOriginLokalUntukFallback();
    const produksi =
      Boolean(process.env.VERCEL) ||
      (process.env.NODE_ENV === "production" && !fallbackDiizinkan);
    if (produksi) {
      throw new Error("Kunci enkripsi BYOK belum diatur di lingkungan produksi.");
    }
    return crypto.createHash("sha256").update(KUNCI_LOKAL_FALLBACK).digest();
  }
  return crypto.createHash("sha256").update(rahasia).digest();
}

/**
 * Mengenkripsi plaintext menggunakan AES-256-GCM terautentikasi (IV 12-byte, tag 16-byte).
 * Bila `aad` diberikan, ciphertext berformat `v2` yang mengikat konteks (tabel/pemilik).
 */
export function enkripsiKunci(plaintext: string, aad?: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", kunciEnkripsi(), iv, { authTagLength: 16 });
  const pakaiV2 = Boolean(aad && aad.length > 0);
  if (pakaiV2 && aad) {
    cipher.setAAD(Buffer.from(aad, "utf8"));
  }
  const ct = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  const awalan = pakaiV2 ? AWALAN_V2 : AWALAN_V1;
  return `${awalan}.${iv.toString("base64url")}.${tag.toString("base64url")}.${ct.toString("base64url")}`;
}

/**
 * Mendekripsi ciphertext v1/v2 AES-256-GCM dengan validasi panjang IV (12B) & authTag (16B).
 * Ciphertext v2 wajib menyertakan `aad` yang cocok dengan konteks saat enkripsi.
 */
export function dekripsiKunci(ciphertext: string, aad?: string): string {
  const bagian = ciphertext.split(".");
  if (bagian.length !== 4 || (bagian[0] !== AWALAN_V1 && bagian[0] !== AWALAN_V2)) {
    throw new Error("Format ciphertext kunci API tidak valid.");
  }
  const iv = Buffer.from(bagian[1], "base64url");
  const tag = Buffer.from(bagian[2], "base64url");
  const ct = Buffer.from(bagian[3], "base64url");
  if (iv.length !== 12 || tag.length !== 16) {
    throw new Error("Format ciphertext kunci API tidak valid.");
  }
  if (bagian[0] === AWALAN_V2 && (!aad || aad.length === 0)) {
    throw new Error("Konteks AAD wajib untuk ciphertext v2.");
  }
  const decipher = crypto.createDecipheriv("aes-256-gcm", kunciEnkripsi(), iv, { authTagLength: 16 });
  if (bagian[0] === AWALAN_V2 && aad) {
    decipher.setAAD(Buffer.from(aad, "utf8"));
  }
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]).toString("utf8");
}

/** Menandatangani payload cookie sementara OAuth menggunakan HMAC-SHA256 terikat kunci server. */
export function tandaTanganiCookieOauth(payloadJson: string): string {
  const body = Buffer.from(payloadJson, "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", kunciEnkripsi()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

/** Memverifikasi cookie bertanda tangan HMAC-SHA256 dan mengembalikan JSON mentah bila sah. */
export function verifikasiCookieOauth(nilaiCookie: string): string | null {
  const titik = nilaiCookie.lastIndexOf(".");
  if (titik <= 0 || titik >= nilaiCookie.length - 1) return null;
  const body = nilaiCookie.slice(0, titik);
  const sig = nilaiCookie.slice(titik + 1);
  let kunci: Buffer;
  try {
    kunci = kunciEnkripsi();
  } catch {
    return null;
  }
  const diharapkan = crypto.createHmac("sha256", kunci).update(body).digest("base64url");
  const bufA = Buffer.from(sig, "utf8");
  const bufB = Buffer.from(diharapkan, "utf8");
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    return null;
  }
  try {
    return Buffer.from(body, "base64url").toString("utf8");
  } catch {
    return null;
  }
}
