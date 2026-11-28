import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { asalPublik } from "@/lib/asal";

// Rute yang tidak dialihkan ke /masuk. Endpoint /api memeriksa login sendiri dan menjawab 401.
const RUTE_PUBLIK = ["/masuk", "/auth", "/api", "/privasi", "/syarat", "/selamat-datang", "/tentang", "/kontak", "/bantuan", "/fitur"];

export async function updateSession(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const publik = RUTE_PUBLIK.some((r) => path === r || path.startsWith(`${r}/`));

  // Pengunjung tanpa cookie sesi Supabase tidak perlu memanggil server Auth.
  const adaCookieSesi = request.cookies.getAll().some((c) => c.name.startsWith("sb-"));
  if (!adaCookieSesi) {
    if (path === "/") {
      const url = request.nextUrl.clone();
      url.pathname = "/selamat-datang";
      return NextResponse.rewrite(url);
    }
    if (!publik) {
      return NextResponse.redirect(new URL("/masuk", asalPublik(request)));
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
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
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
      const url = request.nextUrl.clone();
      url.pathname = "/selamat-datang";
      return NextResponse.rewrite(url);
    }
    if (!publik) {
      return NextResponse.redirect(new URL("/masuk", asalPublik(request)));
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
      const url = request.nextUrl.clone();
      url.pathname = "/__tidak_ditemukan__";
      return NextResponse.rewrite(url);
    }
  }

  // Pengguna yang sudah masuk dialihkan dari halaman masuk dan selamat-datang ke beranda (/).
  if (user && (path === "/masuk" || path === "/selamat-datang")) {
    return NextResponse.redirect(new URL("/", asalPublik(request)));
  }

  return response;
}
