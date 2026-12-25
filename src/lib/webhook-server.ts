import "server-only";
import crypto from "node:crypto";
import dns from "node:dns/promises";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adalahIpPrivat, sedangProduksi } from "@/lib/ai-penyedia";
import { dekripsiKunci } from "@/lib/kunci-ai-kripto";
import { serviceSupabase } from "@/lib/supabase/service";
import { buatFetchAmanTersemat } from "@/lib/ssrf-fetch";
import {
  validasiUrlWebhookAman,
  type EventWebhook,
  type EventWebhookAtauUji,
} from "@/lib/webhook";
import { tandaTanganiPayloadWebhook } from "@/lib/webhook-kripto";

const MAKS_GAGAL_BERUNTUN = 10;

interface BarisEndpointDb {
  id: string;
  user_id: string;
  url: string;
  secret_ciphertext: string;
  gagal_beruntun: number;
}

/** Verifikasi URL webhook sekaligus resolusi DNS-nya terhadap IP privat/metadata. */
export async function verifikasiUrlWebhookDanDnsAman(
  raw: string,
): Promise<{ ok: true; url: string } | { ok: false; galat: string }> {
  const cek = validasiUrlWebhookAman(raw);
  if (!cek.ok) return cek;

  const produksi = sedangProduksi();
  const hostname = new URL(cek.url).hostname.replace(/^\[|\]$/g, "");
  if (/^\d+\.\d+\.\d+\.\d+$/.test(hostname) || hostname.includes(":")) {
    return cek;
  }

  try {
    const hasil = await dns.lookup(hostname, { all: true });
    for (const item of hasil) {
      if (adalahIpPrivat(item.address, !produksi)) {
        return {
          ok: false,
          galat: "Hostname URL webhook mengarah ke alamat jaringan privat atau metadata.",
        };
      }
    }
  } catch {
    return { ok: false, galat: "Hostname URL webhook tidak dapat diresolusi DNS." };
  }

  return cek;
}

function jeda(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function kirimSatuWebhook(params: {
  supabase: SupabaseClient;
  endpoint: BarisEndpointDb;
  event: EventWebhookAtauUji;
  payload: Record<string, unknown>;
  ringkasan: string;
  maxPercobaan?: number;
}): Promise<{
  ok: boolean;
  deliveryId: string;
  statusHttp: number | null;
  durasiMs: number;
  percobaan: number;
  galat: string | null;
}> {
  const { supabase, endpoint, event, payload, ringkasan } = params;
  const maxPercobaan = Math.max(1, Math.min(params.maxPercobaan ?? 2, 3));
  const deliveryId = crypto.randomUUID();
  const mulai = Date.now();

  let statusHttp: number | null = null;
  let berhasil = false;
  let galatAkhir: string | null = null;
  let percobaan = 0;

  const cekUrl = await verifikasiUrlWebhookDanDnsAman(endpoint.url);
  if (!cekUrl.ok) {
    galatAkhir = cekUrl.galat;
  } else {
    let secret = "";
    try {
      secret = dekripsiKunci(endpoint.secret_ciphertext, `webhook_endpoint:${endpoint.user_id}`);
    } catch {
      galatAkhir = "Gagal mendekripsi rahasia penandatanganan webhook.";
    }

    if (secret) {
      const fetchAman = buatFetchAmanTersemat({
        timeoutMs: 8_000,
        maksByteRespons: 256 * 1024,
        izinQuery: true,
      });
      for (let i = 1; i <= maxPercobaan; i++) {
        percobaan = i;
        const timestampDetik = Math.floor(Date.now() / 1000);
        const bodyMentah = JSON.stringify({
          id: deliveryId,
          event,
          timestamp: new Date(timestampDetik * 1000).toISOString(),
          data: payload,
        });
        const signature = tandaTanganiPayloadWebhook(secret, timestampDetik, bodyMentah);

        try {
          const res = await fetchAman(cekUrl.url, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "User-Agent": "JejakKinerja-Webhook/1.0",
              "X-Jejak-Event": event,
              "X-Jejak-Delivery": deliveryId,
              "X-Jejak-Timestamp": String(timestampDetik),
              "X-Jejak-Signature": signature,
            },
            body: bodyMentah,
            redirect: "error",
            signal: AbortSignal.timeout(8_000),
          });
          statusHttp = res.status;
          const ok = res.ok;
          await res.body?.cancel().catch(() => undefined);
          if (ok) {
            berhasil = true;
            galatAkhir = null;
            break;
          }
          galatAkhir = `Endpoint membalas HTTP ${res.status}.`;
          const bolehRetry = res.status === 429 || res.status >= 500;
          if (!bolehRetry || i >= maxPercobaan) break;
        } catch (e) {
          statusHttp = null;
          galatAkhir = e instanceof Error ? e.message.slice(0, 220) : "Gagal terhubung ke endpoint webhook.";
          if (i >= maxPercobaan) break;
        }

        await jeda(400);
      }
    }
  }

  const durasiMs = Date.now() - mulai;
  const gagalBaru = berhasil ? 0 : (endpoint.gagal_beruntun ?? 0) + 1;
  const nonaktifOtomatis = !berhasil && gagalBaru >= MAKS_GAGAL_BERUNTUN;
  const pesanEndpoint = nonaktifOtomatis
    ? `Dinonaktifkan otomatis setelah ${MAKS_GAGAL_BERUNTUN} kegagalan beruntun. Periksa endpoint lalu aktifkan kembali.`
    : galatAkhir;

  await Promise.allSettled([
    supabase.from("webhook_delivery").insert({
      user_id: endpoint.user_id,
      endpoint_id: endpoint.id,
      event,
      delivery_id: deliveryId,
      status_http: statusHttp,
      berhasil,
      percobaan: Math.max(percobaan, 1),
      durasi_ms: durasiMs,
      galat: galatAkhir,
      ringkasan: ringkasan.slice(0, 180),
    }),
    supabase
      .from("webhook_endpoint")
      .update({
        terakhir_kirim_at: new Date().toISOString(),
        status_terakhir: statusHttp,
        galat_terakhir: berhasil ? null : pesanEndpoint,
        gagal_beruntun: gagalBaru,
        ...(nonaktifOtomatis ? { aktif: false } : {}),
      })
      .eq("id", endpoint.id),
  ]);

  return {
    ok: berhasil,
    deliveryId,
    statusHttp,
    durasiMs,
    percobaan: Math.max(percobaan, 1),
    galat: galatAkhir,
  };
}

/**
 * Memicu seluruh webhook aktif milik pengguna yang berlangganan event tertentu.
 * Bersifat best-effort: tidak pernah melempar galat ke alur penyimpanan log/realisasi utama.
 */
export async function picuWebhookPengguna(params: {
  userId: string;
  event: EventWebhook;
  payload: Record<string, unknown>;
  ringkasan: string;
}): Promise<void> {
  try {
    const supabase = serviceSupabase();
    if (!supabase) return;

    const { data, error } = await supabase
      .from("webhook_endpoint")
      .select("id, user_id, url, secret_ciphertext, gagal_beruntun")
      .eq("user_id", params.userId)
      .eq("aktif", true)
      .contains("events", [params.event])
      .limit(5);

    if (error || !data || data.length === 0) return;

    await Promise.allSettled(
      data.map((ep) =>
        kirimSatuWebhook({
          supabase,
          endpoint: ep as BarisEndpointDb,
          event: params.event,
          payload: params.payload,
          ringkasan: params.ringkasan,
        }),
      ),
    );
  } catch {
    // Pengiriman webhook tidak boleh memblokir operasi utama pengguna.
  }
}
