import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { SUPPORTED_PROTOCOL_VERSIONS } from "@modelcontextprotocol/sdk/types.js";
import { NextResponse } from "next/server";
import { asalPublik } from "@/lib/asal";
import { verifikasiTokenMcp } from "@/lib/mcp-auth";
import { cekOriginMcp, headerCorsMcp, MAKS_BODY_MCP_BYTES } from "@/lib/mcp-http";
import { buatServerMcp } from "@/lib/mcp-server";
import { ambilSlotRateLimit, BATAS_MCP_UMUM } from "@/lib/rate-limit";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

function responsJsonRpc(
  payload: Record<string, unknown>,
  status: number,
  extraHeaders?: Record<string, string>,
) {
  return NextResponse.json(payload, {
    status,
    headers: extraHeaders,
  });
}

function tempelHeaderCors(res: Response, cors: Record<string, string>): Response {
  const entri = Object.entries(cors);
  if (entri.length === 0) return res;
  const headers = new Headers(res.headers);
  for (const [k, v] of entri) {
    headers.set(k, v);
  }
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}

export async function OPTIONS(request: Request) {
  const cekOrigin = cekOriginMcp(request.headers.get("origin"));
  if (!cekOrigin.ok) {
    return NextResponse.json({ galat: cekOrigin.galat }, { status: 403 });
  }
  return new Response(null, {
    status: 204,
    headers: headerCorsMcp(cekOrigin.originDiizinkan),
  });
}

async function tanganiMcp(request: Request): Promise<Response> {
  const cekOrigin = cekOriginMcp(request.headers.get("origin"));
  if (!cekOrigin.ok) {
    return responsJsonRpc(
      { jsonrpc: "2.0", error: { code: -32003, message: cekOrigin.galat }, id: null },
      403,
    );
  }
  const corsHeaders = headerCorsMcp(cekOrigin.originDiizinkan);

  const clRaw = request.headers.get("content-length");
  if (clRaw) {
    const cl = Number(clRaw);
    if (Number.isFinite(cl) && cl > MAKS_BODY_MCP_BYTES) {
      return responsJsonRpc(
        {
          jsonrpc: "2.0",
          error: {
            code: -32013,
            message: `Ukuran payload melebihi batas maksimal ${Math.round(MAKS_BODY_MCP_BYTES / 1024)} KB.`,
          },
          id: null,
        },
        413,
        corsHeaders,
      );
    }
  }

  let requestDipakai = request;
  if (request.method === "POST") {
    const teksBody = await request.text().catch(() => null);
    if (teksBody === null) {
      return responsJsonRpc(
        {
          jsonrpc: "2.0",
          error: { code: -32700, message: "Gagal membaca body permintaan." },
          id: null,
        },
        400,
        corsHeaders,
      );
    }
    if (Buffer.byteLength(teksBody, "utf8") > MAKS_BODY_MCP_BYTES) {
      return responsJsonRpc(
        {
          jsonrpc: "2.0",
          error: {
            code: -32013,
            message: `Ukuran payload melebihi batas maksimal ${Math.round(MAKS_BODY_MCP_BYTES / 1024)} KB.`,
          },
          id: null,
        },
        413,
        corsHeaders,
      );
    }
    requestDipakai = new Request(request.url, {
      method: request.method,
      headers: request.headers,
      body: teksBody,
    });
  }

  const auth = await verifikasiTokenMcp(request.headers.get("authorization"));
  if (!auth.ok) {
    const resourceMeta = `${asalPublik(request)}/.well-known/oauth-protected-resource`;
    return responsJsonRpc(
      {
        jsonrpc: "2.0",
        error: { code: -32001, message: auth.galat },
        id: null,
      },
      auth.status,
      {
        ...corsHeaders,
        "WWW-Authenticate": `Bearer realm="jejak-kinerja-mcp", resource_metadata="${resourceMeta}"`,
      },
    );
  }

  // Tolak versi protokol MCP yang tidak didukung dengan 400 JSON-RPC yang rapi.
  // Tanpa ini, SDK melempar error di dalam transport sehingga tercatat sebagai
  // isu "unhandled" oleh auto-instrumentasi MCP di Sentry.
  const versiProtokol = request.headers.get("mcp-protocol-version");
  if (versiProtokol && !(SUPPORTED_PROTOCOL_VERSIONS as readonly string[]).includes(versiProtokol)) {
    return responsJsonRpc(
      {
        jsonrpc: "2.0",
        error: {
          code: -32000,
          message: `Versi protokol MCP tidak didukung: ${versiProtokol} (didukung: ${SUPPORTED_PROTOCOL_VERSIONS.join(", ")}).`,
        },
        id: null,
      },
      400,
      corsHeaders,
    );
  }

  const slot = ambilSlotRateLimit(BATAS_MCP_UMUM, `${auth.userId}:${auth.tokenId}`);
  if (!slot.ok) {
    return responsJsonRpc(
      {
        jsonrpc: "2.0",
        error: { code: -32029, message: slot.pesan },
        id: null,
      },
      429,
      {
        ...corsHeaders,
        "Retry-After": String(slot.retryAfterDetik),
      },
    );
  }

  const server = buatServerMcp({
    supabase: auth.supabase,
    userId: auth.userId,
    scope: auth.scope,
    tokenId: auth.tokenId,
    tokenNama: auth.nama,
  });

  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  await server.connect(transport);

  try {
    const res = await transport.handleRequest(requestDipakai);
    return tempelHeaderCors(res, corsHeaders);
  } catch (e) {
    console.error("MCP transport gagal:", e);
    return responsJsonRpc(
      {
        jsonrpc: "2.0",
        error: { code: -32603, message: "Terjadi galat internal pada server MCP." },
        id: null,
      },
      500,
      corsHeaders,
    );
  } finally {
    slot.lepas();
    await transport.close().catch(() => null);
    await server.close().catch(() => null);
  }
}

function metodeTidakDidukung(request: Request, pesan: string): Response {
  const cekOrigin = cekOriginMcp(request.headers.get("origin"));
  if (!cekOrigin.ok) {
    return responsJsonRpc(
      { jsonrpc: "2.0", error: { code: -32003, message: cekOrigin.galat }, id: null },
      403,
    );
  }
  return responsJsonRpc(
    { jsonrpc: "2.0", error: { code: -32000, message: pesan }, id: null },
    405,
    {
      ...headerCorsMcp(cekOrigin.originDiizinkan),
      Allow: "POST, OPTIONS",
    },
  );
}

export async function POST(request: Request) {
  return tanganiMcp(request);
}

export async function GET(request: Request) {
  return metodeTidakDidukung(
    request,
    "Server MCP stateless tidak menyediakan stream SSE mandiri pada GET; gunakan POST.",
  );
}

export async function DELETE(request: Request) {
  return metodeTidakDidukung(
    request,
    "Server MCP stateless tidak menyimpan sesi persisten; DELETE tidak didukung.",
  );
}
