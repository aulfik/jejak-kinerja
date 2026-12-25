import crypto from "node:crypto";

const AWALAN_V1 = "v1";
const AWALAN_V2 = "v2";
const AWALAN_V3 = "v3";
const KUNCI_LOKAL_FALLBACK = "jejak-kinerja-local-dev-byok-secret-only";
const HKDF_SALT = Buffer.from("jejak-kinerja-kripto-v1", "utf8");
const HKDF_INFO_AES = Buffer.from("aes-256-gcm-byok", "utf8");
const HKDF_INFO_HMAC_OAUTH = Buffer.from("hmac-sha256-oauth-cookie", "utf8");

function apakahOriginLokalUntukFallback(): boolean {
  const appUrl = (process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || "").trim();
  if (!appUrl) return true;
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(appUrl);
}

function ambilRahasiaMaster(): string {
  const rahasia = process.env.BYOK_ENCRYPTION_KEY?.trim();
  if (rahasia) return rahasia;

  const fallbackDiizinkan =
    !process.env.VERCEL &&
    process.env.BYOK_ALLOW_DEV_FALLBACK === "1" &&
    apakahOriginLokalUntukFallback();
  if (!fallbackDiizinkan) {
    throw new Error("Kunci enkripsi BYOK belum diatur di lingkungan produksi.");
  }
  return KUNCI_LOKAL_FALLBACK;
}

function kunciLegacySha256(): Buffer {
  return crypto.createHash("sha256").update(ambilRahasiaMaster()).digest();
}

function turunkanSubKunci(info: Buffer): Buffer {
  const ikm = Buffer.from(ambilRahasiaMaster(), "utf8");
  return Buffer.from(crypto.hkdfSync("sha256", ikm, HKDF_SALT, info, 32));
}

function kunciAesHkdf(): Buffer {
  return turunkanSubKunci(HKDF_INFO_AES);
}

function kunciHmacOauthHkdf(): Buffer {
  return turunkanSubKunci(HKDF_INFO_HMAC_OAUTH);
}

/**
 * Mengenkripsi plaintext menggunakan AES-256-GCM terautentikasi (IV 12-byte, tag 16-byte)
 * dengan format baru `v3` berbasis sub-kunci HKDF dan AAD wajib (string kosong bila tak diberikan).
 */
export function enkripsiKunci(plaintext: string, aad?: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", kunciAesHkdf(), iv, { authTagLength: 16 });
  cipher.setAAD(Buffer.from(aad ?? "", "utf8"));
  const ct = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${AWALAN_V3}.${iv.toString("base64url")}.${tag.toString("base64url")}.${ct.toString("base64url")}`;
}

/**
 * Mendekripsi ciphertext AES-256-GCM (`v3` HKDF, serta kompatibilitas mundur `v1`/`v2` legacy).
 * Ciphertext `v2` dan `v3` terikat pada konteks `aad`.
 */
export function dekripsiKunci(ciphertext: string, aad?: string): string {
  const bagian = ciphertext.split(".");
  const versi = bagian[0];
  if (
    bagian.length !== 4 ||
    (versi !== AWALAN_V1 && versi !== AWALAN_V2 && versi !== AWALAN_V3)
  ) {
    throw new Error("Format ciphertext kunci API tidak valid.");
  }
  const iv = Buffer.from(bagian[1], "base64url");
  const tag = Buffer.from(bagian[2], "base64url");
  const ct = Buffer.from(bagian[3], "base64url");
  if (iv.length !== 12 || tag.length !== 16) {
    throw new Error("Format ciphertext kunci API tidak valid.");
  }
  if (versi === AWALAN_V2 && (!aad || aad.length === 0)) {
    throw new Error("Konteks AAD wajib untuk ciphertext v2.");
  }

  const kunci = versi === AWALAN_V3 ? kunciAesHkdf() : kunciLegacySha256();
  const decipher = crypto.createDecipheriv("aes-256-gcm", kunci, iv, { authTagLength: 16 });
  if (versi === AWALAN_V3) {
    decipher.setAAD(Buffer.from(aad ?? "", "utf8"));
  } else if (versi === AWALAN_V2 && aad) {
    decipher.setAAD(Buffer.from(aad, "utf8"));
  }
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]).toString("utf8");
}

/** Menandatangani payload cookie sementara OAuth menggunakan sub-kunci HMAC-SHA256 terpisah (HKDF). */
export function tandaTanganiCookieOauth(payloadJson: string): string {
  const body = Buffer.from(payloadJson, "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", kunciHmacOauthHkdf()).update(body).digest("base64url");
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
    kunci = kunciHmacOauthHkdf();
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
