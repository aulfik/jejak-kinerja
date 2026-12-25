import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { asalPublik } from "@/lib/asal";
import {
  buatCookieNonceOAuthMcp,
  COOKIE_NONCE_OAUTH_MCP,
  HEADER_NONCE_OAUTH_MCP,
} from "@/lib/mcp-oauth-server";

// Rute yang tidak dialihkan ke /masuk. Endpoint /api memeriksa login sendiri dan menjawab 401.
const RUTE_PUBLIK = [
  "/masuk",
  "/auth",
  "/api",
  "/.well-known",
  "/llms.txt",
  "/robots.txt",
  "/sitemap.xml",
  "/opengraph-image",
  "/privasi",
  "/syarat",
  "/selamat-datang",
  "/tentang",
  "/kontak",
  "/bantuan",
  "/fitur",
  "/demo",
];

/** Rewrite internal Next.js di balik reverse proxy TLS (Caddy/Nginx) agar tidak memanggil localhost lewat HTTPS. */
function rewriteInternal(request: NextRequest, pathname: string) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  if (url.hostname === "localhost" || url.hostname === "127.0.0.1") {
    url.protocol = "http:";
  }
  return NextResponse.rewrite(url);
}

export async function updateSession(request: NextRequest) {
  // Jangan pernah mempercayai header nonce internal yang dikirim langsung oleh klien.
  request.headers.delete(HEADER_NONCE_OAUTH_MCP);
  const path = request.nextUrl.pathname;
  const publik = RUTE_PUBLIK.some((r) => path === r || path.startsWith(`${r}/`));

  // Pengunjung tanpa cookie sesi Supabase tidak perlu memanggil server Auth.
  const adaCookieSesi = request.cookies.getAll().some((c) => c.name.startsWith("sb-"));
  if (!adaCookieSesi) {
    if (path === "/") {
      return rewriteInternal(request, "/selamat-datang");
    }
    if (!publik) {
      const target = `${path}${request.nextUrl.search}`;
      const urlMasuk = new URL("/masuk", asalPublik(request));
      if (target && target !== "/") urlMasuk.searchParams.set("next", target);
      return NextResponse.redirect(urlMasuk);
    }
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          const secureBawaan = asalPublik(request).startsWith("https://");
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, {
              ...options,
              httpOnly: true,
              sameSite: options?.sameSite ?? "lax",
              secure: options?.secure ?? secureBawaan,
            }),
          );
          Object.entries(headers ?? {}).forEach(([key, value]) =>
            response.headers.set(key, value),
          );
        },
      },
    },
  );

  // getUser() memvalidasi token ke server Auth; jangan diganti getSession() di sini.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Pengunjung belum masuk yang membuka halaman utama (/) di-rewrite ke halaman selamat-datang.
  // Pengunjung pada rute terlindungi lainnya tetap dialihkan ke /masuk.
  if (!user) {
    if (path === "/") {
      return rewriteInternal(request, "/selamat-datang");
    }
    if (!publik) {
      const target = `${path}${request.nextUrl.search}`;
      const urlMasuk = new URL("/masuk", asalPublik(request));
      if (target && target !== "/") urlMasuk.searchParams.set("next", target);
      return NextResponse.redirect(urlMasuk);
    }
  }

  // Lindungi halaman /admin dengan status HTTP 404 sebelum streaming agar non-admin tidak mendapat 200.
  if (user && (path === "/admin" || path.startsWith("/admin/"))) {
    const allowlist = (process.env.ADMIN_EMAILS ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    const emailOk = !!user.email && (allowlist.length === 0 || allowlist.includes(user.email.toLowerCase()));
    const { data: admin } = emailOk ? await supabase.rpc("adalah_admin") : { data: false };
    if (admin !== true) {
      return rewriteInternal(request, "/__tidak_ditemukan__");
    }
  }

  // Pengguna yang sudah masuk dialihkan dari halaman masuk dan selamat-datang ke beranda (/).
  if (user && (path === "/masuk" || path === "/selamat-datang")) {
    return NextResponse.redirect(new URL("/", asalPublik(request)));
  }

  // Ikat alur persetujuan OAuth MCP (/mcp/oauth/authorize -> POST /api/mcp/oauth/approve) dengan cookie nonce HMAC HttpOnly.
  if (user && request.method === "GET" && path === "/mcp/oauth/authorize") {
    const clientId = request.nextUrl.searchParams.get("client_id")?.trim() ?? "";
    const redirectUri = request.nextUrl.searchParams.get("redirect_uri")?.trim() ?? "";
    const codeChallenge = request.nextUrl.searchParams.get("code_challenge")?.trim() ?? "";
    if (clientId && redirectUri && codeChallenge) {
      const asal = asalPublik(request);
      const { nonce, cookieValue } = buatCookieNonceOAuthMcp({
        uid: user.id,
        clientId,
        redirectUri,
        codeChallenge,
      });
      const reqHeaders = new Headers(request.headers);
      reqHeaders.set(HEADER_NONCE_OAUTH_MCP, nonce);
      const resNonce = NextResponse.next({ request: { headers: reqHeaders } });
      response.headers.forEach((value, key) => {
        if (key.toLowerCase() !== "set-cookie") {
          resNonce.headers.set(key, value);
        }
      });
      response.cookies.getAll().forEach((c) => {
        resNonce.cookies.set(c);
      });
      resNonce.cookies.set(COOKIE_NONCE_OAUTH_MCP, cookieValue, {
        httpOnly: true,
        sameSite: "lax",
        path: "/api/mcp/oauth/approve",
        maxAge: 600,
        secure: asal.startsWith("https://"),
      });
      return resNonce;
    }
  }

  return response;
}
