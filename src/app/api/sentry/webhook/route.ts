import { NextResponse } from "next/server";
import { formatPesanSentry, verifikasiTandaTanganSentry } from "@/lib/sentry-webhook";
import { kirimPesanTelegram } from "@/lib/telegram-server";

/**
 * Webhook Internal Integration Sentry → notifikasi Telegram admin.
 *
 * Konfigurasi: Sentry → Settings → Integrations → Internal Integration,
 * isi Webhook URL ke https://<domain>/api/sentry/webhook dan simpan Client
 * Secret di SENTRY_WEBHOOK_SECRET. Alert admin dikirim ke
 * ADMIN_TELEGRAM_CHAT_ID.
 */
export async function POST(request: Request) {
  const rahasia = process.env.SENTRY_WEBHOOK_SECRET?.trim();
  if (!rahasia) {
    return NextResponse.json(
      { galat: "Webhook Sentry belum diaktifkan di server ini." },
      { status: 503 },
    );
  }

  const rawBody = await request.text();
  const signature = request.headers.get("sentry-hook-signature");
  if (!verifikasiTandaTanganSentry(rawBody, signature, rahasia)) {
    return NextResponse.json({ galat: "Tanda tangan webhook tidak valid." }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ galat: "Payload webhook Sentry bukan JSON valid." }, { status: 400 });
  }

  const resource = request.headers.get("sentry-hook-resource");
  const pesan = formatPesanSentry(payload, resource);
  if (!pesan) {
    console.info(`[webhook sentry] resource=${resource ?? "-"} diabaikan`);
    return NextResponse.json({ ok: true, aksi: "abaikan" });
  }

  const chatIdRaw = process.env.ADMIN_TELEGRAM_CHAT_ID?.trim();
  if (!chatIdRaw || !/^-?\d+$/.test(chatIdRaw)) {
    console.warn("[webhook sentry] ADMIN_TELEGRAM_CHAT_ID belum diatur; notifikasi tidak dikirim.");
    return NextResponse.json({ ok: true, aksi: "tanpa_tujuan" });
  }

  const terkirim = await kirimPesanTelegram({ chatId: Number(chatIdRaw), text: pesan });
  console.info(`[webhook sentry] resource=${resource ?? "-"} notifikasi Telegram terkirim=${terkirim}`);
  return NextResponse.json({ ok: true, aksi: "notifikasi", terkirim });
}
