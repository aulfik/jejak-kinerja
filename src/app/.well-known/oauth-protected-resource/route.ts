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
      resource: `${origin}/api/mcp`,
      authorization_servers: [origin],
      scopes_supported: ["baca", "tulis"],
      bearer_methods_supported: ["header"],
      resource_documentation: `${origin}/llms.txt`,
    },
    { headers: CORS_DISCOVERY },
  );
}
