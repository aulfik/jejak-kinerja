import "server-only";
import crypto from "node:crypto";
import { tandaTanganiCookieOauth, verifikasiCookieOauth } from "@/lib/kunci-ai-kripto";

export const COOKIE_NONCE_OAUTH_MCP = "jk_mcp_oauth_nonce";
export const HEADER_NONCE_OAUTH_MCP = "x-jk-mcp-oauth-nonce";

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

interface KonteksNonceOAuthMcp {
  uid: string;
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  sekarangMs?: number;
}

export function buatCookieNonceOAuthMcp(konteks: KonteksNonceOAuthMcp): {
  nonce: string;
  cookieValue: string;
} {
  const nonce = crypto.randomBytes(24).toString("base64url");
  const exp = (konteks.sekarangMs ?? Date.now()) + 10 * 60_000;
  const cookieValue = tandaTanganiCookieOauth(
    JSON.stringify({
      nonce,
      uid: konteks.uid,
      clientId: konteks.clientId,
      redirectUri: konteks.redirectUri,
      codeChallenge: konteks.codeChallenge,
      exp,
    }),
  );
  return { nonce, cookieValue };
}

export function verifikasiCookieNonceOAuthMcp(
  cookieValue: string | null | undefined,
  harapan: KonteksNonceOAuthMcp & { nonce: string },
): boolean {
  if (!cookieValue || !harapan.nonce) return false;
  const jsonMentah = verifikasiCookieOauth(cookieValue);
  if (!jsonMentah) return false;

  let payload: {
    nonce?: unknown;
    uid?: unknown;
    clientId?: unknown;
    redirectUri?: unknown;
    codeChallenge?: unknown;
    exp?: unknown;
  };
  try {
    payload = JSON.parse(jsonMentah) as typeof payload;
  } catch {
    return false;
  }

  const sekarang = harapan.sekarangMs ?? Date.now();
  if (
    typeof payload.nonce !== "string" ||
    typeof payload.uid !== "string" ||
    typeof payload.clientId !== "string" ||
    typeof payload.redirectUri !== "string" ||
    typeof payload.codeChallenge !== "string" ||
    typeof payload.exp !== "number" ||
    !Number.isFinite(payload.exp) ||
    payload.exp <= sekarang
  ) {
    return false;
  }

  if (
    payload.uid !== harapan.uid ||
    payload.clientId !== harapan.clientId ||
    payload.redirectUri !== harapan.redirectUri ||
    payload.codeChallenge !== harapan.codeChallenge
  ) {
    return false;
  }

  const a = Buffer.from(payload.nonce, "utf8");
  const b = Buffer.from(harapan.nonce, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
