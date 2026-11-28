import crypto from "node:crypto";

const AWALAN_VERSI = "v1";
const KUNCI_LOKAL_FALLBACK = "jejak-kinerja-local-dev-byok-secret-only";

function kunciEnkripsi(): Buffer {
  const rahasia = process.env.BYOK_ENCRYPTION_KEY?.trim();
  if (!rahasia) {
    const produksi =
      Boolean(process.env.VERCEL) ||
      (process.env.NODE_ENV === "production" && process.env.BYOK_ALLOW_DEV_FALLBACK !== "1");
    if (produksi) {
      throw new Error("Kunci enkripsi BYOK belum diatur di lingkungan produksi.");
    }
    return crypto.createHash("sha256").update(KUNCI_LOKAL_FALLBACK).digest();
  }
  return crypto.createHash("sha256").update(rahasia).digest();
}

/** Mengenkripsi plaintext kunci API menggunakan AES-256-GCM terautentikasi. */
export function enkripsiKunci(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", kunciEnkripsi(), iv);
  const ct = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${AWALAN_VERSI}.${iv.toString("base64url")}.${tag.toString("base64url")}.${ct.toString("base64url")}`;
}

/** Mendekripsi ciphertext v1 AES-256-GCM; melempar galat bila format atau authTag tidak sah. */
export function dekripsiKunci(ciphertext: string): string {
  const bagian = ciphertext.split(".");
  if (bagian.length !== 4 || bagian[0] !== AWALAN_VERSI) {
    throw new Error("Format ciphertext kunci API tidak valid.");
  }
  const iv = Buffer.from(bagian[1], "base64url");
  const tag = Buffer.from(bagian[2], "base64url");
  const ct = Buffer.from(bagian[3], "base64url");
  const decipher = crypto.createDecipheriv("aes-256-gcm", kunciEnkripsi(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]).toString("utf8");
}
