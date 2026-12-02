export const MAKS_BODY_MCP_BYTES = 512 * 1024;

function normalisasiOrigin(raw: string): string | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

export function daftarOriginDiizinkan(): Set<string> {
  const kandidat = [
    "https://jejakkinerja.id",
    process.env.APP_URL,
    process.env.NEXT_PUBLIC_APP_URL,
    ...(process.env.MCP_ALLOWED_ORIGINS ? process.env.MCP_ALLOWED_ORIGINS.split(",") : []),
  ];

  const hasil = new Set<string>();
  for (const item of kandidat) {
    if (!item) continue;
    const origin = normalisasiOrigin(item);
    if (origin) hasil.add(origin);
  }
  return hasil;
}

export function cekOriginMcp(
  originHeader: string | null,
): { ok: true; originDiizinkan: string | null } | { ok: false; galat: string } {
  if (!originHeader || !originHeader.trim()) {
    return { ok: true, originDiizinkan: null };
  }

  const origin = normalisasiOrigin(originHeader);
  if (!origin) {
    return { ok: false, galat: "Header Origin tidak valid." };
  }

  if (process.env.NODE_ENV !== "production") {
    try {
      const host = new URL(origin).hostname;
      if (host === "localhost" || host === "127.0.0.1") {
        return { ok: true, originDiizinkan: origin };
      }
    } catch {
      return { ok: false, galat: "Header Origin tidak valid." };
    }
  }

  const allowlist = daftarOriginDiizinkan();
  if (!allowlist.has(origin)) {
    return { ok: false, galat: "Origin tidak diizinkan mengakses server MCP." };
  }

  return { ok: true, originDiizinkan: origin };
}

export function headerCorsMcp(originDiizinkan: string | null): Record<string, string> {
  if (!originDiizinkan) return {};
  return {
    "Access-Control-Allow-Origin": originDiizinkan,
    Vary: "Origin",
    "Access-Control-Allow-Methods": "POST, GET, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version",
    "Access-Control-Expose-Headers": "Mcp-Session-Id",
    "Access-Control-Max-Age": "600",
  };
}
