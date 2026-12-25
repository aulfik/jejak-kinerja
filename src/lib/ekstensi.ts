import "server-only";
import { createClient as buatKlien, type SupabaseClient, type User } from "@supabase/supabase-js";
import { ambilKredit } from "./kredit-server";

// API ekstensi (Fase 4 langkah 4): ekstensi mengirim access token Supabase lewat header
// Authorization. Setiap permintaan diperiksa login DAN pernah membeli paket kredit (keputusan 10 Nov 2026,
// menggantikan langganan bermasa Q25/Q28).

export type HasilAutentikasi =
  | { ok: true; supabase: SupabaseClient; user: User; saldo: number; token: string }
  | { ok: false; status: 401 | 402; galat: string; kode: "masuk" | "langganan" };

export async function autentikasiEkstensi(request: Request): Promise<HasilAutentikasi> {
  const token = /^Bearer\s+(.+)$/i.exec(request.headers.get("authorization") ?? "")?.[1]?.trim();
  if (!token) return { ok: false, status: 401, galat: "Silakan masuk dulu di ekstensi.", kode: "masuk" };

  const supabase = buatKlien(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const {
    data: { user },
  } = await supabase.auth.getUser(token);
  if (!user) return { ok: false, status: 401, galat: "Sesi berakhir. Silakan masuk lagi.", kode: "masuk" };

  const kredit = await ambilKredit(supabase);
  if (!kredit?.pernahBeli) {
    return {
      ok: false,
      status: 402,
      galat: "Ekstensi untuk akun yang sudah membeli paket kredit. Salin Berurutan di halaman Log tetap bisa dipakai.",
      kode: "langganan",
    };
  }
  return { ok: true, supabase, user, saldo: kredit.saldo, token };
}
