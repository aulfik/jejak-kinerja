import { z } from "zod";
import { adalahIpPrivat } from "@/lib/ai-penyedia";
import type { ScopeMcp } from "@/lib/mcp-token";

const SKEMA_REDIRECT_DESKTOP_AMAN = new Set([
  "cursor:",
  "vscode:",
  "claude:",
  "antigravity:",
  "windsurf:",
]);

export function validasiRedirectUriOAuth(uri: string): boolean {
  const bersih = uri.trim();
  if (!bersih || bersih.length > 500) return false;

  let parsed: URL;
  try {
    parsed = new URL(bersih);
  } catch {
    return false;
  }

  if (parsed.hash) return false;

  if (parsed.protocol === "https:") {
    const host = parsed.hostname.replace(/^\[|\]$/g, "").toLowerCase();
    if (!host) return false;
    if ((/^\d+\.\d+\.\d+\.\d+$/.test(host) || host.includes(":")) && adalahIpPrivat(host, false)) {
      return false;
    }
    if (host === "localhost") return false;
    return true;
  }

  if (parsed.protocol === "http:") {
    const host = parsed.hostname.replace(/^\[|\]$/g, "").toLowerCase();
    return host === "localhost" || host === "127.0.0.1" || host === "::1";
  }

  return SKEMA_REDIRECT_DESKTOP_AMAN.has(parsed.protocol);
}

export function normalisasiScopeOAuth(raw?: string | null): ScopeMcp {
  if (!raw || !raw.trim()) return "baca";
  const bagian = raw.trim().toLowerCase().split(/\s+/);
  const mintaTulis = bagian.some((s) => s === "tulis" || s === "write" || s === "mcp:write");
  if (mintaTulis) return "tulis";
  return "baca";
}

export function tujuanNextAman(raw: string | null | undefined): string {
  if (!raw) return "/";
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || /[\x00-\x1f\x7f\\]/.test(trimmed) || trimmed.length > 2000) {
    return "/";
  }
  try {
    const parsed = new URL(trimmed, "https://app.invalid");
    if (
      parsed.origin !== "https://app.invalid" ||
      parsed.username ||
      parsed.password ||
      parsed.pathname.startsWith("//")
    ) {
      return "/";
    }
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return "/";
  }
}

export const SkemaDaftarKlienOAuth = z.object({
  client_name: z.string().trim().min(1).max(120).optional().default("Klien MCP"),
  redirect_uris: z
    .array(z.string().trim().min(1).max(500))
    .min(1, "Minimal satu redirect_uri wajib diisi.")
    .max(10)
    .refine((uris) => uris.every(validasiRedirectUriOAuth), {
      message: "Salah satu redirect_uri tidak diizinkan.",
    }),
  grant_types: z.array(z.string()).optional(),
  response_types: z.array(z.string()).optional(),
  token_endpoint_auth_method: z.string().optional(),
});

export const SkemaTukarTokenOAuth = z.object({
  grant_type: z.literal("authorization_code"),
  code: z.string().trim().min(10).max(200),
  redirect_uri: z.string().trim().min(1).max(500),
  client_id: z.string().trim().min(5).max(120),
  code_verifier: z.string().trim().min(43).max(128),
});
