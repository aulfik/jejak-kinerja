/**
 * Menentukan origin publik permintaan secara aman di balik reverse proxy (VPS Caddy/Nginx),
 * Vercel, maupun localhost.
 *
 * Prioritas:
 * 1. `process.env.APP_URL` bila valid (sumber paling tepercaya; kebal Host header spoofing).
 * 2. Header `x-forwarded-host` + `x-forwarded-proto`.
 * 3. Header `host` + `x-forwarded-proto`.
 * 4. Fallback `new URL(request.url).origin`.
 */
export function asalPublik(request: Request): string {
  const dariEnv = process.env.APP_URL?.trim();
  if (dariEnv) {
    try {
      return new URL(dariEnv).origin;
    } catch {
      // abaikan APP_URL tidak valid
    }
  }

  const url = new URL(request.url);
  const xfHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = xfHost || request.headers.get("host")?.split(",")[0]?.trim();
  const xfProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const proto = xfProto === "https" || xfProto === "http" ? xfProto : url.protocol.replace(":", "");

  if (host && /^[a-z0-9.-]+(?::\d+)?$/i.test(host)) {
    return `${proto}://${host}`;
  }
  return url.origin;
}
