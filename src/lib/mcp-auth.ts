import "server-only";
import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { serviceSupabase } from "@/lib/supabase/service";
import { AWALAN_TOKEN_MCP, cekFormatTokenMcp, type ScopeMcp } from "@/lib/mcp-token";

export function hashTokenMcp(tokenMentah: string): string {
  return crypto.createHash("sha256").update(tokenMentah).digest("hex");
}

export function buatTokenMcpBaru(): { tokenMentah: string; tokenHash: string; prefix: string } {
  const acak = crypto.randomBytes(24).toString("base64url");
  const tokenMentah = `${AWALAN_TOKEN_MCP}${acak}`;
  return {
    tokenMentah,
    tokenHash: hashTokenMcp(tokenMentah),
    prefix: tokenMentah.slice(0, 14),
  };
}

export type HasilAuthMcp =
  | {
      ok: true;
      supabase: SupabaseClient;
      userId: string;
      tokenId: string;
      scope: ScopeMcp;
      nama: string;
    }
  | {
      ok: false;
      status: number;
      galat: string;
    };

export async function verifikasiTokenMcp(headerAuth: string | null): Promise<HasilAuthMcp> {
  const tokenMentah = cekFormatTokenMcp(headerAuth);
  if (!tokenMentah) {
    return { ok: false, status: 401, galat: "Header Authorization Bearer jk_mcp_... tidak valid atau kosong." };
  }

  const supabase = serviceSupabase();
  if (!supabase) {
    console.error("[mcp-auth] SUPABASE_SERVICE_ROLE_KEY belum diatur.");
    return {
      ok: false,
      status: 503,
      galat: "Layanan MCP belum diaktifkan di server ini.",
    };
  }

  const hash = hashTokenMcp(tokenMentah);
  const { data, error } = await supabase
    .from("mcp_token")
    .select("id, user_id, nama, scope, berlaku_sampai, revoked_at, terakhir_dipakai_at")
    .eq("token_hash", hash)
    .maybeSingle();

  if (error || !data) {
    return { ok: false, status: 401, galat: "Token MCP tidak dikenal." };
  }

  if (data.revoked_at) {
    return { ok: false, status: 401, galat: "Token MCP sudah dicabut." };
  }

  if (data.berlaku_sampai && new Date(data.berlaku_sampai as string).getTime() <= Date.now()) {
    return { ok: false, status: 401, galat: "Token MCP sudah kedaluwarsa. Buat token baru di /integrasi." };
  }

  const terakhirMs = data.terakhir_dipakai_at ? new Date(data.terakhir_dipakai_at as string).getTime() : 0;
  if (Date.now() - terakhirMs > 60_000) {
    void supabase
      .from("mcp_token")
      .update({ terakhir_dipakai_at: new Date().toISOString() })
      .eq("id", data.id);
  }

  return {
    ok: true,
    supabase,
    userId: data.user_id as string,
    tokenId: data.id as string,
    scope: (data.scope as ScopeMcp) === "baca" ? "baca" : "tulis",
    nama: data.nama as string,
  };
}
