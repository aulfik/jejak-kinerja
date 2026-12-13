import "server-only";
import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { bacaKontakAdmin, bersihkanHandleTelegram, bersihkanNomorWa } from "@/lib/kontak";

async function bacaKontakDariDb(): Promise<{ telegram: string | null; wa: string | null }> {
  const fallback = bacaKontakAdmin();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !key) return fallback;

  try {
    const klien = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    const { data, error } = await klien
      .from("kontak_dukungan")
      .select("telegram_admin, wa_admin")
      .eq("id", "utama")
      .maybeSingle();

    if (error || !data) return fallback;

    const telegramDb = bersihkanHandleTelegram((data.telegram_admin as string | null) ?? null);
    const waDb = bersihkanNomorWa((data.wa_admin as string | null) ?? null);

    return {
      telegram: telegramDb ?? fallback.telegram,
      wa: waDb ?? fallback.wa,
    };
  } catch {
    return fallback;
  }
}

const ambilKontakAdminCached = unstable_cache(bacaKontakDariDb, ["kontak-cs"], {
  tags: ["kontak-cs"],
  revalidate: 300,
});

/** Mengambil kontak CS dari tabel kontak_dukungan dengan fallback ke env dan cache 60 detik. */
export async function ambilKontakAdmin(): Promise<{ telegram: string | null; wa: string | null }> {
  try {
    return await ambilKontakAdminCached();
  } catch {
    // Di lingkungan uji unit (Vitest), incrementalCache Next.js tidak aktif.
    return bacaKontakDariDb();
  }
}
