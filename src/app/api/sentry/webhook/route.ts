import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  cekDanCatatReplaySentry,
  formatPesanSentry,
  verifikasiTandaTanganSentry,
  verifikasiTimestampSentry,
} from "@/lib/sentry-webhook";
import { kirimPesanTelegram } from "@/lib/telegram-server";

/**
 * Webhook Internal Integration Sentry → notifikasi Telegram admin.
 *
 * Konfigurasi: Sentry → Settings → Integrations → Internal Integration,
 * isi Webhook URL ke https://<domain>/api/sentry/webhook dan simpan Client
 * Secret di SENTRY_WEBHOOK_SECRET. Alert admin dikirim ke
 * ADMIN_TELEGRAM_CHAT_ID.
 */
const MAKS_BODY_SENTRY_BYTES = 512 * 1024;

export async function POST(request: Request) {
  const rahasia = process.env.SENTRY_WEBHOOK_SECRET?.trim();
  if (!rahasia) {
    return NextResponse.json(
      { galat: "Webhook Sentry belum diaktifkan di server ini." },
      { status: 503 },
    );
  }

  const clRaw = request.headers.get("content-length");
  if (clRaw) {
    const cl = Number(clRaw);
    if (Number.isFinite(cl) && cl > MAKS_BODY_SENTRY_BYTES) {
      return NextResponse.json({ galat: "Payload webhook terlalu besar." }, { status: 413 });
    }
  }

  const rawBody = await request.text().catch(() => null);
  if (rawBody === null) {
    return NextResponse.json({ galat: "Gagal membaca body webhook." }, { status: 400 });
  }
  if (Buffer.byteLength(rawBody, "utf8") > MAKS_BODY_SENTRY_BYTES) {
    return NextResponse.json({ galat: "Payload webhook terlalu besar." }, { status: 413 });
  }
  const signature = request.headers.get("sentry-hook-signature");
  if (!verifikasiTandaTanganSentry(rawBody, signature, rahasia)) {
    return NextResponse.json({ galat: "Tanda tangan webhook tidak valid." }, { status: 401 });
  }

  const tsHeader = request.headers.get("sentry-hook-timestamp");
  const hasilTs = verifikasiTimestampSentry(tsHeader);
  if (!hasilTs.ok) {
    return NextResponse.json({ galat: hasilTs.alasan }, { status: 401 });
  }

  const requestId = request.headers.get("request-id")?.trim();
  const kunciReplay =
    requestId ||
    crypto
      .createHash("sha256")
      .update(`${hasilTs.epochDetik}:${signature ?? ""}:${rawBody}`, "utf8")
      .digest("hex");
  if (cekDanCatatReplaySentry(kunciReplay)) {
    return NextResponse.json({ ok: true, status: "duplikat" });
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
