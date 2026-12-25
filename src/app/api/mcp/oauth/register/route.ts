import { NextResponse } from "next/server";
import { klienIpDariRequest } from "@/lib/asal";
import { SkemaDaftarKlienOAuth } from "@/lib/mcp-oauth";
import { buatClientIdOAuth } from "@/lib/mcp-oauth-server";
import { ambilSlotRateLimit, BATAS_OAUTH_MCP } from "@/lib/rate-limit";
import { serviceSupabase } from "@/lib/supabase/service";

const CORS_OAUTH = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_OAUTH });
}

export async function POST(request: Request) {
  const slot = ambilSlotRateLimit(BATAS_OAUTH_MCP, `reg:${klienIpDariRequest(request)}`);
  if (!slot.ok) {
    return NextResponse.json(
      { error: "invalid_request", error_description: slot.pesan },
      { status: 429, headers: { ...CORS_OAUTH, "Retry-After": String(slot.retryAfterDetik) } },
    );
  }

  try {
    const body = await request.json().catch(() => null);
    const parsed = SkemaDaftarKlienOAuth.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "invalid_client_metadata",
          error_description: parsed.error.issues[0]?.message ?? "Metadata klien OAuth tidak valid.",
        },
        { status: 400, headers: CORS_OAUTH },
      );
    }

    const supabase = serviceSupabase();
    if (!supabase) {
      console.error("[mcp/oauth/register] SUPABASE_SERVICE_ROLE_KEY belum diatur.");
      return NextResponse.json(
        { error: "server_error", error_description: "Layanan belum diaktifkan di server ini." },
        { status: 503, headers: CORS_OAUTH },
      );
    }

    const clientId = buatClientIdOAuth();
    const { client_name, redirect_uris } = parsed.data;

    const { error } = await supabase.from("mcp_oauth_client").insert({
      client_id: clientId,
      client_name,
      redirect_uris,
      grant_types: ["authorization_code"],
      token_endpoint_auth_method: "none",
    });

    if (error) {
      return NextResponse.json(
        { error: "server_error", error_description: "Gagal mendaftarkan klien OAuth MCP." },
        { status: 500, headers: CORS_OAUTH },
      );
    }

    return NextResponse.json(
      {
        client_id: clientId,
        client_name,
        redirect_uris,
        grant_types: ["authorization_code"],
        response_types: ["code"],
        token_endpoint_auth_method: "none",
        client_id_issued_at: Math.floor(Date.now() / 1000),
      },
      { status: 201, headers: CORS_OAUTH },
    );
  } finally {
    slot.lepas();
  }
}
