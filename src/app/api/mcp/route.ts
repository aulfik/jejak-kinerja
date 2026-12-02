import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { NextResponse } from "next/server";
import { verifikasiTokenMcp } from "@/lib/mcp-auth";
import { buatServerMcp } from "@/lib/mcp-server";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

async function tanganiMcp(request: Request): Promise<Response> {
  const auth = await verifikasiTokenMcp(request.headers.get("authorization"));
  if (!auth.ok) {
    return NextResponse.json(
      {
        jsonrpc: "2.0",
        error: { code: -32001, message: auth.galat },
        id: null,
      },
      {
        status: auth.status,
        headers: {
          "WWW-Authenticate": 'Bearer realm="jejak-kinerja-mcp"',
        },
      },
    );
  }

  const server = buatServerMcp({
    supabase: auth.supabase,
    userId: auth.userId,
    scope: auth.scope,
  });

  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  await server.connect(transport);

  try {
    return await transport.handleRequest(request);
  } catch (e) {
    console.error("MCP transport gagal:", e);
    return NextResponse.json(
      {
        jsonrpc: "2.0",
        error: { code: -32603, message: "Terjadi galat internal pada server MCP." },
        id: null,
      },
      { status: 500 },
    );
  } finally {
    await transport.close().catch(() => null);
    await server.close().catch(() => null);
  }
}

export async function POST(request: Request) {
  return tanganiMcp(request);
}

export async function GET(request: Request) {
  return tanganiMcp(request);
}

export async function DELETE(request: Request) {
  return tanganiMcp(request);
}
