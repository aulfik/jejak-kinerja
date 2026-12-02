import { NextResponse } from "next/server";
import { buatTokenMcpBaru } from "@/lib/mcp-auth";
import { SkemaTukarTokenOAuth } from "@/lib/mcp-oauth";
import { hashKodeOAuth, verifikasiPkceS256 } from "@/lib/mcp-oauth-server";
import { ambilSlotRateLimit, BATAS_OAUTH_MCP } from "@/lib/rate-limit";
import { serviceSupabase } from "@/lib/supabase/service";

const HEADER_TOKEN = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store",
  Pragma: "no-cache",
};

const MASA_BERLAKU_DETIK = 90 * 86_400;

function ipKlien(request: Request): string {
  const xff = request.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0]?.trim() || "anon";
  return request.headers.get("x-real-ip")?.trim() || "anon";
}

async function bacaPayloadToken(request: Request): Promise<Record<string, unknown> | null> {
  const ct = (request.headers.get("content-type") ?? "").toLowerCase();
  if (ct.includes("application/x-www-form-urlencoded")) {
    const teks = await request.text().catch(() => "");
    if (!teks) return null;
    const params = new URLSearchParams(teks);
    return Object.fromEntries(params.entries());
  }
  return (await request.json().catch(() => null)) as Record<string, unknown> | null;
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: HEADER_TOKEN });
}

export async function POST(request: Request) {
  const slot = ambilSlotRateLimit(BATAS_OAUTH_MCP, `tok:${ipKlien(request)}`);
  if (!slot.ok) {
    return NextResponse.json(
      { error: "invalid_request", error_description: slot.pesan },
      { status: 429, headers: { ...HEADER_TOKEN, "Retry-After": String(slot.retryAfterDetik) } },
    );
  }

  try {
    const raw = await bacaPayloadToken(request);
    const parsed = SkemaTukarTokenOAuth.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "invalid_request",
          error_description: parsed.error.issues[0]?.message ?? "Permintaan tukar token OAuth tidak valid.",
        },
        { status: 400, headers: HEADER_TOKEN },
      );
    }

    const service = serviceSupabase();
    if (!service) {
      return NextResponse.json(
        { error: "server_error", error_description: "SUPABASE_SERVICE_ROLE_KEY belum diatur." },
        { status: 503, headers: HEADER_TOKEN },
      );
    }

    const { code, redirect_uri, client_id, code_verifier } = parsed.data;
    const hash = hashKodeOAuth(code);

    const { data: kodeRow } = await service
      .from("mcp_oauth_code")
      .select("code_hash, client_id, user_id, redirect_uri, scope, code_challenge, expires_at, used_at")
      .eq("code_hash", hash)
      .maybeSingle();

    if (!kodeRow) {
      return NextResponse.json(
        { error: "invalid_grant", error_description: "Kode otorisasi tidak dikenal." },
        { status: 400, headers: HEADER_TOKEN },
      );
    }

    if (
      kodeRow.used_at ||
      kodeRow.client_id !== client_id ||
      kodeRow.redirect_uri !== redirect_uri ||
      new Date(kodeRow.expires_at as string).getTime() <= Date.now()
    ) {
      return NextResponse.json(
        { error: "invalid_grant", error_description: "Kode otorisasi sudah terpakai, kedaluwarsa, atau tidak cocok." },
        { status: 400, headers: HEADER_TOKEN },
      );
    }

    if (!verifikasiPkceS256(code_verifier, kodeRow.code_challenge as string)) {
      return NextResponse.json(
        { error: "invalid_grant", error_description: "Verifikasi PKCE code_verifier gagal." },
        { status: 400, headers: HEADER_TOKEN },
      );
    }

    const { data: ditandai } = await service
      .from("mcp_oauth_code")
      .update({ used_at: new Date().toISOString() })
      .eq("code_hash", hash)
      .is("used_at", null)
      .select("code_hash")
      .maybeSingle();

    if (!ditandai) {
      return NextResponse.json(
        { error: "invalid_grant", error_description: "Kode otorisasi sudah digunakan." },
        { status: 400, headers: HEADER_TOKEN },
      );
    }

    const { data: klien } = await service
      .from("mcp_oauth_client")
      .select("client_name")
      .eq("client_id", client_id)
      .maybeSingle();

    const namaKlien = ((klien?.client_name as string | undefined) ?? "Klien MCP").trim();
    const namaToken = `OAuth: ${namaKlien}`.slice(0, 80);
    const scope = kodeRow.scope === "baca" ? "baca" : "tulis";
    const { tokenMentah, tokenHash, prefix } = buatTokenMcpBaru();
    const berlakuSampai = new Date(Date.now() + MASA_BERLAKU_DETIK * 1000).toISOString();

    const { error: errInsert } = await service.from("mcp_token").insert({
      user_id: kodeRow.user_id,
      nama: namaToken,
      token_hash: tokenHash,
      prefix,
      scope,
      berlaku_sampai: berlakuSampai,
    });

    if (errInsert) {
      return NextResponse.json(
        { error: "server_error", error_description: "Gagal menerbitkan token akses MCP." },
        { status: 500, headers: HEADER_TOKEN },
      );
    }

    return NextResponse.json(
      {
        access_token: tokenMentah,
        token_type: "Bearer",
        expires_in: MASA_BERLAKU_DETIK,
        scope,
      },
      { status: 200, headers: HEADER_TOKEN },
    );
  } finally {
    slot.lepas();
  }
}
