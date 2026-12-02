import "server-only";
import crypto from "node:crypto";

export function hashKodeOAuth(kode: string): string {
  return crypto.createHash("sha256").update(kode).digest("hex");
}

export function buatKodeOAuth(): { kode: string; hash: string } {
  const kode = `jk_code_${crypto.randomBytes(24).toString("base64url")}`;
  return { kode, hash: hashKodeOAuth(kode) };
}

export function buatClientIdOAuth(): string {
  return `jk_cid_${crypto.randomBytes(16).toString("hex")}`;
}

export function verifikasiPkceS256(codeVerifier: string, codeChallenge: string): boolean {
  if (
    !codeVerifier ||
    !codeChallenge ||
    codeVerifier.length < 43 ||
    codeVerifier.length > 128 ||
    !/^[A-Za-z0-9._~-]+$/.test(codeVerifier)
  ) {
    return false;
  }
  const dihitung = crypto.createHash("sha256").update(codeVerifier, "utf8").digest("base64url");
  const a = Buffer.from(dihitung, "utf8");
  const b = Buffer.from(codeChallenge, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
