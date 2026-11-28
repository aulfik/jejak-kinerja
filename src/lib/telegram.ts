import crypto from "node:crypto";
import { z } from "zod";

const HURUF_AMAN = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Menghasilkan kode acak 8 karakter aman untuk perintah `/start KODE`. */
export function buatKodeTautanTelegram(panjang = 8): string {
  const bytes = crypto.randomBytes(panjang);
  let hasil = "";
  for (let i = 0; i < panjang; i++) {
    hasil += HURUF_AMAN[bytes[i] % HURUF_AMAN.length];
  }
  return hasil;
}

export type PerintahTelegram =
  | { jenis: "start"; kode: string | null }
  | { jenis: "status" }
  | { jenis: "bantuan" }
  | { jenis: "cerita"; teks: string };

export function uraiPerintahTelegram(teks: string): PerintahTelegram {
  const bersih = teks.trim();
  const startMatch = /^\/start(?:@[A-Za-z0-9_]+)?(?:\s+([A-Za-z0-9_-]{4,24}))?$/i.exec(bersih);
  if (startMatch) {
    return { jenis: "start", kode: startMatch[1]?.toUpperCase() ?? null };
  }
  if (/^\/status(?:@[A-Za-z0-9_]+)?$/i.test(bersih)) {
    return { jenis: "status" };
  }
  if (/^\/(?:help|bantuan)(?:@[A-Za-z0-9_]+)?$/i.test(bersih)) {
    return { jenis: "bantuan" };
  }
  return { jenis: "cerita", teks: bersih };
}

export function verifikasiRahasiaWebhook(diterima: string | null, diharapkan: string | undefined): boolean {
  if (!diterima || !diharapkan) return false;
  const a = Buffer.from(diterima, "utf8");
  const b = Buffer.from(diharapkan, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export const SkemaWebhookTelegram = z.object({
  update_id: z.number().int(),
  message: z
    .object({
      message_id: z.number().int(),
      chat: z.object({ id: z.number().int(), type: z.string().optional() }),
      from: z
        .object({
          id: z.number().int(),
          username: z.string().optional(),
          first_name: z.string().optional(),
        })
        .optional(),
      text: z.string().max(4000).optional(),
    })
    .optional(),
});
