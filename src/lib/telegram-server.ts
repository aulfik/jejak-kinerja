import "server-only";
import { bacaBodyTerbatas } from "@/lib/stream-terbatas";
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
      signal: AbortSignal.timeout(10_000),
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
      signal: AbortSignal.timeout(10_000),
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
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    // Abaikan jika pesan terlalu lama atau tombol sudah dihapus.
  }
}

export async function unduhBerkasTelegram(fileId: string): Promise<
  | { ok: true; buffer: Buffer; namaBerkas: string }
  | { ok: false; galat: string }
> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) return { ok: false, galat: "Token Bot Telegram belum dikonfigurasi." };

  try {
    const MAKS_BYTES_TELEGRAM = 10 * 1024 * 1024;
    const infoRes = await fetch(
      `https://api.telegram.org/bot${token}/getFile?file_id=${encodeURIComponent(fileId)}`,
      { signal: AbortSignal.timeout(10_000) },
    );
    const infoJson = (await infoRes.json().catch(() => null)) as {
      ok?: boolean;
      result?: { file_path?: string; file_size?: number };
    } | null;

    const filePath = infoJson?.result?.file_path;
    if (!infoRes.ok || !infoJson?.ok || !filePath) {
      return { ok: false, galat: "Gagal mengambil info berkas suara dari Telegram." };
    }
    if (filePath.startsWith("/") || filePath.includes("..") || filePath.includes("\\")) {
      return { ok: false, galat: "Path berkas Telegram tidak valid." };
    }
    if ((infoJson.result?.file_size ?? 0) > MAKS_BYTES_TELEGRAM) {
      return { ok: false, galat: "Ukuran voice note terlalu besar (maksimal 10 MB)." };
    }

    const fileRes = await fetch(`https://api.telegram.org/file/bot${token}/${filePath}`, {
      signal: AbortSignal.timeout(20_000),
    });
    if (!fileRes.ok) {
      return { ok: false, galat: "Gagal mengunduh berkas suara dari Telegram." };
    }
    const cl = Number(fileRes.headers.get("content-length") ?? "0");
    if (Number.isFinite(cl) && cl > MAKS_BYTES_TELEGRAM) {
      await fileRes.body?.cancel().catch(() => undefined);
      return { ok: false, galat: "Ukuran voice note terlalu besar (maksimal 10 MB)." };
    }
    const hasilBody = await bacaBodyTerbatas(fileRes, MAKS_BYTES_TELEGRAM);
    if (!hasilBody.ok) {
      return { ok: false, galat: "Ukuran voice note tidak valid atau melebihi 10 MB." };
    }
    const namaBerkas = filePath.split("/").pop() || "voice.ogg";
    return { ok: true, buffer: hasilBody.buffer, namaBerkas };
  } catch {
    return { ok: false, galat: "Gangguan jaringan saat mengunduh voice note Telegram." };
  }
}
