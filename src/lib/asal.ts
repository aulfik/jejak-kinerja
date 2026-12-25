function normalisasiHost(nilai: string | null | undefined): string | null {
  const bersih = nilai?.split(",")[0]?.trim().toLowerCase();
  if (!bersih || !/^[a-z0-9.-]+(?::\d+)?$/i.test(bersih)) return null;
  return bersih;
}

function hostDiizinkan(host: string): boolean {
  const hostTanpaPort = host.replace(/:\d+$/, "");
  const dariEnv = (process.env.ALLOWED_HOSTS ?? "")
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);

  for (const h of [
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_URL,
    ...dariEnv,
  ]) {
    const bersih = h?.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    if (!bersih) continue;
    if (host === bersih || hostTanpaPort === bersih.replace(/:\d+$/, "")) {
      return true;
    }
  }
  return false;
}

/**
 * Menentukan origin publik permintaan secara aman di balik reverse proxy (VPS Caddy/Nginx),
 * Vercel, maupun localhost.
 *
 * Di produksi, header proxy (`x-forwarded-host` / `host`) hanya dipercaya bila cocok dengan
 * `ALLOWED_HOSTS`, domain Vercel, atau `APP_URL`.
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
  const xfHost = normalisasiHost(request.headers.get("x-forwarded-host"));
  const hostHeader = normalisasiHost(request.headers.get("host"));
  const kandidatHost = xfHost || hostHeader;
  const produksi = Boolean(process.env.VERCEL) || process.env.NODE_ENV === "production";
  const adaAllowlist = Boolean(
    process.env.ALLOWED_HOSTS?.trim() ||
      process.env.VERCEL_URL?.trim() ||
      process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim(),
  );

  if (kandidatHost && ((!produksi && !adaAllowlist) || hostDiizinkan(kandidatHost))) {
    const xfProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
    const proto = xfProto === "https" || xfProto === "http" ? xfProto : url.protocol.replace(":", "");
    return `${proto}://${kandidatHost}`;
  }

  return url.origin;
}

/**
 * Memeriksa kesamaan origin untuk proteksi CSRF pada endpoint berbasis cookie sesi.
 */
export function periksaCsrfOrigin(request: Request): boolean {
  const secFetchSite = request.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (secFetchSite === "cross-site" || secFetchSite === "same-site") {
    return false;
  }

  const expectedOrigin = asalPublik(request);
  const punyaAppUrl = Boolean(process.env.APP_URL?.trim());
  const urlOrigin = (() => {
    if (punyaAppUrl) return null;
    try {
      return new URL(request.url).origin;
    } catch {
      return expectedOrigin;
    }
  })();

  const originHeader = request.headers.get("origin")?.trim();
  if (originHeader !== undefined) {
    if (!originHeader || originHeader === "null") return false;
    try {
      const origin = new URL(originHeader).origin;
      return origin === expectedOrigin || (urlOrigin !== null && origin === urlOrigin);
    } catch {
      return false;
    }
  }

  const refererHeader = request.headers.get("referer")?.trim();
  if (refererHeader) {
    try {
      const refererOrigin = new URL(refererHeader).origin;
      return refererOrigin === expectedOrigin || (urlOrigin !== null && refererOrigin === urlOrigin);
    } catch {
      return false;
    }
  }

  return secFetchSite === "same-origin";
}

/**
 * Mengambil IP klien terbaik dari header proxy sesuai lingkungan deployment.
 * Header khusus platform (Vercel/Cloudflare) hanya dipercaya bila lingkungan terkait aktif.
 */
export function klienIpDariRequest(request: Request): string {
  if (process.env.VERCEL) {
    const vercelIp = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
    if (vercelIp) return vercelIp;
  }
  if (process.env.TRUST_CLOUDFLARE === "1") {
    const cfIp = request.headers.get("cf-connecting-ip")?.trim();
    if (cfIp) return cfIp;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const xffList = (request.headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((bagian) => bagian.trim())
    .filter(Boolean);
  if (xffList.length > 0) return xffList[xffList.length - 1];
  return "anonim";
}
