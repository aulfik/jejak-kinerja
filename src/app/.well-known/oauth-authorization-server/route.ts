import { NextResponse } from "next/server";
import { asalPublik } from "@/lib/asal";

const CORS_DISCOVERY = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Mcp-Protocol-Version",
  "Cache-Control": "public, max-age=300",
  Vary: "Host, X-Forwarded-Host, X-Forwarded-Proto",
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_DISCOVERY });
}

export async function GET(request: Request) {
  const origin = asalPublik(request);
  return NextResponse.json(
    {
      issuer: origin,
      authorization_endpoint: `${origin}/mcp/oauth/authorize`,
      token_endpoint: `${origin}/api/mcp/oauth/token`,
      registration_endpoint: `${origin}/api/mcp/oauth/register`,
      response_types_supported: ["code"],
      grant_types_supported: ["authorization_code"],
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: ["none"],
      scopes_supported: ["baca", "tulis"],
      service_documentation: `${origin}/llms.txt`,
    },
    { headers: CORS_DISCOVERY },
  );
}
