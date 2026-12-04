import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

function wajibCookieSecure(): boolean {
  if (process.env.VERCEL) return true;
  if (process.env.NODE_ENV !== "production") return false;
  const appUrl = (process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || "").trim();
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(appUrl)) return false;
  return true;
}

export async function createClient() {
  const cookieStore = await cookies();
  const secureBawaan = wajibCookieSecure();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, {
                ...options,
                httpOnly: true,
                sameSite: options?.sameSite ?? "lax",
                secure: options?.secure ?? secureBawaan,
              }),
            );
          } catch {
            // Dipanggil dari Server Component: cookie tidak bisa ditulis di sana.
            // Middleware sudah menyegarkan sesi, jadi aman diabaikan.
          }
        },
      },
    },
  );
}
