import { PostHog } from "posthog-node";
import { bersihkanPropertiAnalitik, type PropertiBersih } from "./analitik";

/**
 * Analitik sisi server untuk event yang tidak punya titik aman di browser
 * (mis. webhook pembayaran). Tanpa `NEXT_PUBLIC_POSTHOG_KEY`, semua fungsi no-op.
 */

export const HOST_POSTHOG_BAWAAN = "https://us.i.posthog.com";

export function kunciPostHog(): string | null {
  const kunci = (
    process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN || process.env.NEXT_PUBLIC_POSTHOG_KEY
  )?.trim();
  return kunci ? kunci : null;
}

export function hostPostHog(): string {
  return process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() || HOST_POSTHOG_BAWAAN;
}

export interface PropertiPembayaranSukses {
  paket: string;
  kredit?: number;
  /** Referensi transaksi unik (mis. `MAYAR:<id>`) untuk dedupe webhook berulang; bukan data pribadi. */
  referensi?: string;
}

/**
 * Catat `pembayaran_sukses` saat webhook pembayaran berhasil menambah kredit.
 * Mengembalikan true bila event benar-benar dikirim.
 */
export async function catatPembayaranSukses(
  properti: PropertiPembayaranSukses,
): Promise<boolean> {
  const kunci = kunciPostHog();
  if (!kunci) return false;

  const klien = new PostHog(kunci, { host: hostPostHog() });
  try {
    const bersih: PropertiBersih & Record<string, unknown> = bersihkanPropertiAnalitik({
      paket: properti.paket,
      kredit: properti.kredit,
    });
    if (properti.referensi) bersih.$insert_id = `bayar:${properti.referensi}`;

    await klien.captureImmediate({
      // Id pseudonim tetap: tidak pernah memuat identitas pembeli.
      distinctId: "jejak-kinerja-server",
      event: "pembayaran_sukses",
      properties: {
        ...bersih,
        // Jangan bentuk profil orang untuk event server (setara identified_only di klien).
        $process_person_profile: false,
      },
    });
    return true;
  } catch {
    return false;
  } finally {
    await klien.shutdown().catch(() => {});
  }
}
