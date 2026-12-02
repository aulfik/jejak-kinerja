import { z } from "zod";

export const SCOPE_MCP = ["baca", "tulis"] as const;
export type ScopeMcp = (typeof SCOPE_MCP)[number];

export const AWALAN_TOKEN_MCP = "jk_mcp_";

export const LABEL_SCOPE_MCP: Record<ScopeMcp, string> = {
  baca: "Hanya baca (RHK, log, kalender, saldo)",
  tulis: "Baca & tulis (draf AI, simpan terverifikasi, ingatan)",
};

export interface BarisTokenMcp {
  id: string;
  nama: string;
  prefix: string;
  scope: ScopeMcp;
  berlakuSampai: string | null;
  terakhirDipakaiAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export type StatusAuditMcp = "sukses" | "galat" | "ditolak_scope" | "duplikat";

export interface BarisAuditMcp {
  id: string;
  tokenId: string | null;
  tokenNama: string | null;
  tool: string;
  status: StatusAuditMcp;
  durasiMs: number | null;
  ringkasan: string | null;
  createdAt: string;
}

export const SkemaBuatTokenMcp = z.object({
  nama: z.string().trim().min(1, "Nama token wajib diisi.").max(80, "Nama token maksimal 80 karakter."),
  scope: z.enum(SCOPE_MCP).default("tulis"),
  hariBerlaku: z.coerce.number().int().min(1).max(3650).nullable().optional(),
});

export function cekFormatTokenMcp(headerAuth?: string | null): string | null {
  if (!headerAuth) return null;
  const match = headerAuth.trim().match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  const token = match[1].trim();
  if (!token.startsWith(AWALAN_TOKEN_MCP) || token.length < 24 || token.length > 160 || /\s/.test(token)) {
    return null;
  }
  return token;
}
