import { NextResponse } from "next/server";
import {
  SkemaWebhookTelegram,
  uraiPerintahTelegram,
  verifikasiRahasiaWebhook,
} from "@/lib/telegram";

export async function POST(request: Request) {
  const secretDiharapkan = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (!secretDiharapkan) {
    return NextResponse.json(
      { galat: "Webhook Bot Telegram belum diaktifkan di server ini." },
      { status: 503 },
    );
  }

  const headerSecret = request.headers.get("x-telegram-bot-api-secret-token");
  if (!verifikasiRahasiaWebhook(headerSecret, secretDiharapkan)) {
    return NextResponse.json({ galat: "Token webhook tidak valid." }, { status: 401 });
  }

  const parsed = SkemaWebhookTelegram.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ galat: "Payload webhook Telegram tidak valid." }, { status: 400 });
  }

  const teks = parsed.data.message?.text;
  if (!teks) return NextResponse.json({ ok: true, aksi: "abaikan" });

  const perintah = uraiPerintahTelegram(teks);
  return NextResponse.json({ ok: true, aksi: perintah.jenis });
}
