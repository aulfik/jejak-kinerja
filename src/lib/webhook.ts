import { z } from "zod";
import { adalahIpPrivat, sedangProduksi } from "@/lib/ai-penyedia";

export const EVENT_WEBHOOK = ["log.tersimpan", "log.diperbarui", "realisasi.tersimpan"] as const;
export type EventWebhook = (typeof EVENT_WEBHOOK)[number];

export const EVENT_WEBHOOK_SEMUA = [...EVENT_WEBHOOK, "webhook.uji"] as const;
export type EventWebhookAtauUji = (typeof EVENT_WEBHOOK_SEMUA)[number];

export const LABEL_EVENT_WEBHOOK: Record<EventWebhookAtauUji, string> = {
  "log.tersimpan": "Log baru tersimpan",
  "log.diperbarui": "Log diperbarui",
  "realisasi.tersimpan": "Realisasi RHK tersimpan",
  "webhook.uji": "Uji koneksi webhook",
};

export interface BarisWebhookEndpoint {
  id: string;
  nama: string;
  url: string;
  events: EventWebhook[];
  secretHint: string;
  aktif: boolean;
  terakhirKirimAt: string | null;
  statusTerakhir: number | null;
  galatTerakhir: string | null;
  gagalBeruntun: number;
  createdAt: string;
  updatedAt: string;
}

export interface BarisWebhookDelivery {
  id: string;
  endpointId: string;
  event: EventWebhookAtauUji;
  deliveryId: string;
  statusHttp: number | null;
  berhasil: boolean;
  percobaan: number;
  durasiMs: number | null;
  galat: string | null;
  ringkasan: string | null;
  createdAt: string;
}

function adalahAlamatIp(host: string): boolean {
  const h = host.replace(/^\[|\]$/g, "");
  return /^\d{1,3}(?:\.\d{1,3}){3}$/.test(h) || h.includes(":");
}

/**
 * Validasi URL tujuan outbound webhook terhadap SSRF.
 * Mengizinkan query string (misal webhook token pada URL), namun menolak kredensial URL,
 * fragmen, protokol non-HTTPS di produksi, serta alamat loopback/privat/metadata.
 */
export function validasiUrlWebhookAman(
  raw: string,
  opsi?: { produksi?: boolean },
): { ok: true; url: string } | { ok: false; galat: string } {
  const bersih = raw.trim();
  if (bersih.length < 8 || bersih.length > 500) {
    return { ok: false, galat: "URL webhook harus antara 8 hingga 500 karakter." };
  }

  let parsed: URL;
  try {
    parsed = new URL(bersih);
  } catch {
    return { ok: false, galat: "Format URL webhook tidak valid." };
  }

  if (parsed.username || parsed.password || parsed.hash) {
    return { ok: false, galat: "URL webhook tidak boleh memuat kredensial atau fragmen (#)." };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { ok: false, galat: "URL webhook hanya mendukung protokol HTTPS (atau HTTP localhost di lokal)." };
  }

  const produksi = opsi?.produksi ?? sedangProduksi();
  const hostTanpaKurung = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.+$/, "");
  const adalahLoopbackNama =
    hostTanpaKurung === "localhost" || hostTanpaKurung === "127.0.0.1" || hostTanpaKurung === "::1";

  if (parsed.protocol === "http:" && (produksi || !adalahLoopbackNama)) {
    return {
      ok: false,
      galat: "URL webhook wajib menggunakan HTTPS di produksi (HTTP hanya untuk localhost lokal).",
    };
  }

  if (produksi && adalahLoopbackNama) {
    return { ok: false, galat: "Host lokal (localhost/127.0.0.1) tidak diizinkan di produksi." };
  }

  if (
    hostTanpaKurung === "metadata" ||
    hostTanpaKurung === "metadata.google.internal" ||
    hostTanpaKurung.endsWith(".internal") ||
    hostTanpaKurung.endsWith(".local")
  ) {
    return { ok: false, galat: "Host internal atau metadata tidak diizinkan." };
  }

  if (adalahAlamatIp(hostTanpaKurung)) {
    if (adalahIpPrivat(hostTanpaKurung, !produksi)) {
      return { ok: false, galat: "Alamat IP privat, link-local, atau metadata tidak diizinkan." };
    }
  } else if (!hostTanpaKurung.includes(".") && !adalahLoopbackNama) {
    return { ok: false, galat: "Nama host URL webhook tidak valid." };
  }

  return { ok: true, url: parsed.toString() };
}

export const SkemaBuatWebhook = z.object({
  nama: z.string().trim().min(1, "Nama webhook wajib diisi.").max(80, "Nama maksimal 80 karakter."),
  url: z.string().trim().min(8, "URL webhook minimal 8 karakter.").max(500, "URL maksimal 500 karakter."),
  events: z
    .array(z.enum(EVENT_WEBHOOK))
    .min(1, "Pilih minimal satu event pemicu.")
    .max(3)
    .transform((arr) => Array.from(new Set(arr))),
});

export const SkemaUbahWebhook = z.object({
  id: z.string().uuid("ID webhook tidak valid."),
  nama: z.string().trim().min(1).max(80).optional(),
  url: z.string().trim().min(8).max(500).optional(),
  events: z
    .array(z.enum(EVENT_WEBHOOK))
    .min(1)
    .max(3)
    .transform((arr) => Array.from(new Set(arr)))
    .optional(),
  aktif: z.boolean().optional(),
  putarRahasia: z.boolean().optional(),
});
