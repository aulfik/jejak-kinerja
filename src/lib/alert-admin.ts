import "server-only";
import { kirimPesanTelegram } from "@/lib/telegram-server";

const terakhirTerkirim = new Map<string, number>();

export async function kirimAlertAdmin(params: {
  kunci: string;
  judul: string;
  detail: string;
  cooldownMs?: number;
}): Promise<void> {
  const sekarang = Date.now();
  const cooldown = params.cooldownMs ?? 15 * 60_000;
  const sebelumnya = terakhirTerkirim.get(params.kunci) ?? 0;

  console.warn(`[ALERT ADMIN] ${params.judul}: ${params.detail}`);

  if (sekarang - sebelumnya < cooldown) {
    return;
  }

  const chatIdRaw = process.env.ADMIN_TELEGRAM_CHAT_ID?.trim();
  if (!chatIdRaw || !/^-?\d+$/.test(chatIdRaw)) {
    return;
  }

  terakhirTerkirim.set(params.kunci, sekarang);
  const pesan = `[Jejak Kinerja] ${params.judul}\n${params.detail.slice(0, 800)}`;

  try {
    await kirimPesanTelegram({
      chatId: Number(chatIdRaw),
      text: pesan,
    });
  } catch {
    // Peringatan admin bersifat best-effort, tidak boleh mengganggu layanan utama.
  }
}
