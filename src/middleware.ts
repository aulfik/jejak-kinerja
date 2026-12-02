import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    // Semua rute kecuali aset statis, gambar, API (memeriksa login sendiri), metadata OAuth/LLM, dan halaman publik statis.
    "/((?!_next/static|_next/image|favicon.ico|manifest\\.webmanifest|tema\\.js|\\.well-known(?:/|$)|llms\\.txt|api(?:/|$)|bantuan(?:/|$)|fitur(?:/|$)|privasi(?:/|$)|syarat(?:/|$)|tentang(?:/|$)|kontak(?:/|$)|selamat-datang/opengraph-image|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
