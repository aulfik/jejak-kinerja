import { NextResponse, type NextRequest } from "next/server";
import { periksaCsrfOrigin } from "@/lib/asal";
import { updateSession } from "@/lib/supabase/middleware";

const METODE_MUTASI = new Set(["POST", "PUT", "PATCH", "DELETE"]);

// Rute yang mengelola sesinya sendiri: updateSession tidak boleh menyegarkan token di sini,
// karena Set-Cookie hasil refresh bisa menimpa penghapusan cookie sesi oleh /auth/keluar.
const RUTE_TANPA_SEGER = ["/auth/keluar"];

const RUTE_EXACT_TANPA_CSRF_COOKIE = new Set([
  "/api/mcp",
  "/api/mcp/oauth/register",
  "/api/mcp/oauth/token",
]);

const AWALAN_TANPA_CSRF_COOKIE = [
  "/api/telegram/webhook",
  "/api/pembayaran/webhook",
  "/api/sentry/webhook",
  "/api/cron/pemeliharaan",
];

function perluProteksiCsrf(request: NextRequest): boolean {
  if (!METODE_MUTASI.has(request.method)) return false;
  const path = request.nextUrl.pathname;
  if (!path.startsWith("/api/") && !path.startsWith("/auth/")) return false;
  if (RUTE_EXACT_TANPA_CSRF_COOKIE.has(path)) {
    return false;
  }
  if (AWALAN_TANPA_CSRF_COOKIE.some((p) => path === p || path.startsWith(`${p}/`))) {
    return false;
  }
  // Permintaan Bearer token eksplisit (mis. ekstensi Chrome dari origin portal) tidak memakai auth cookie.
  const auth = request.headers.get("authorization");
  if (path.startsWith("/api/ekstensi/") && auth && /^bearer\s+\S+/i.test(auth)) {
    return false;
  }
  return true;
}

export async function proxy(request: NextRequest) {
  if (perluProteksiCsrf(request) && !periksaCsrfOrigin(request)) {
    return NextResponse.json(
      { galat: "Permintaan lintas asal (CSRF) ditolak." },
      { status: 403 },
    );
  }

  const path = request.nextUrl.pathname;
  if (path.startsWith("/api/") || RUTE_TANPA_SEGER.includes(path)) {
    return NextResponse.next({ request });
  }

  return updateSession(request);
}

export const config = {
  matcher: [
    // Semua rute termasuk /api/* & /auth/* (kecuali aset statis & metadata publik).
    "/((?!_next/static|_next/image|favicon.ico|manifest\\.webmanifest|robots\\.txt|sitemap\\.xml|opengraph-image|tema\\.js|\\.well-known(?:/|$)|llms\\.txt|selamat-datang/opengraph-image|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
