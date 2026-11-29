import "server-only";
import type { TombolInlineTelegram } from "@/lib/telegram";

function urlApiTelegram(metode: string): string | null {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) return null;
  return `https://api.telegram.org/bot${token}/${metode}`;
}

export async function kirimPesanTelegram(p: {
  chatId: number;
  text: string;
  keyboard?: TombolInlineTelegram[][];
}): Promise<boolean> {
  const url = urlApiTelegram("sendMessage");
  if (!url) return false;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: p.chatId,
        text: p.text,
        ...(p.keyboard?.length ? { reply_markup: { inline_keyboard: p.keyboard } } : {}),
      }),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      console.error("Gagal mengirim pesan Telegram:", res.status, detail.slice(0, 200));
    }
    return res.ok;
  } catch (e) {
    console.error("Kesalahan jaringan kirim pesan Telegram:", e);
    return false;
  }
}

export async function jawabCallbackTelegram(p: {
  callbackQueryId: string;
  text: string;
  showAlert?: boolean;
}): Promise<void> {
  const url = urlApiTelegram("answerCallbackQuery");
  if (!url) return;
  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        callback_query_id: p.callbackQueryId,
        text: p.text.slice(0, 190),
        show_alert: Boolean(p.showAlert),
      }),
    });
  } catch {
    // Abaikan kegagalan jaringan saat menjawab toast callback.
  }
}

export async function perbaruiTombolTelegram(p: {
  chatId: number;
  messageId: number;
  keyboard?: TombolInlineTelegram[][];
}): Promise<void> {
  const url = urlApiTelegram("editMessageReplyMarkup");
  if (!url) return;
  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: p.chatId,
        message_id: p.messageId,
        reply_markup: { inline_keyboard: p.keyboard ?? [] },
      }),
    });
  } catch {
    // Abaikan jika pesan terlalu lama atau tombol sudah dihapus.
  }
}
