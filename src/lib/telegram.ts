import crypto from "node:crypto";
import { z } from "zod";
import type { DrafLog } from "@/lib/ai/log";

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
  | { jenis: "kosong" }
  | { jenis: "pengingat"; mode: "status" | "on" | "off" }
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
  if (/^\/(?:kosong|cek)(?:@[A-Za-z0-9_]+)?$/i.test(bersih)) {
    return { jenis: "kosong" };
  }
  const pengingatMatch = /^\/pengingat(?:@[A-Za-z0-9_]+)?(?:\s+(on|aktif|off|mati|nonaktif))?$/i.exec(bersih);
  if (pengingatMatch) {
    const arg = pengingatMatch[1]?.toLowerCase();
    const mode = arg === "on" || arg === "aktif" ? "on" : arg ? "off" : "status";
    return { jenis: "pengingat", mode };
  }
  return { jenis: "cerita", teks: bersih };
}

export function verifikasiRahasiaWebhook(diterima: string | null, diharapkan: string | undefined): boolean {
  if (!diterima || !diharapkan) return false;
  const ha = crypto.createHash("sha256").update(diterima, "utf8").digest();
  const hb = crypto.createHash("sha256").update(diharapkan, "utf8").digest();
  return crypto.timingSafeEqual(ha, hb);
}

const POLA_CALLBACK = /^(setujui|buang):([0-9a-f-]{36}):(\d+)$/i;

export type AksiCallbackTelegram = {
  aksi: "setujui" | "buang";
  pesanId: string;
  indeks: number;
};

export function uraiCallbackTelegram(data: string | undefined | null): AksiCallbackTelegram | null {
  if (!data) return null;
  const m = POLA_CALLBACK.exec(data.trim());
  if (!m) return null;
  const indeks = Number(m[3]);
  if (!Number.isInteger(indeks) || indeks < 0 || indeks > 20) return null;
  return {
    aksi: m[1].toLowerCase() as "setujui" | "buang",
    pesanId: m[2],
    indeks,
  };
}

export type TombolInlineTelegram = {
  text: string;
  callback_data?: string;
  url?: string;
};

/** Menyusun balasan teks ringkas + tombol persetujuan inline untuk dikirim ke Telegram. */
export function formatBalasanCatatTelegram(p: {
  draf: DrafLog;
  pesanId?: string;
  asalUrl: string;
}): {
  teks: string;
  keyboard: TombolInlineTelegram[][];
} {
  const bagian: string[] = [p.draf.balasan.trim()];

  p.draf.entri.forEach((e, i) => {
    const labelRhk = e.isHoliday ? "Hari Libur" : (e.rhkCode ?? "Menunggu RHK");
    const vol = !e.isHoliday && e.kuantitas ? ` (${e.kuantitas} ${e.satuan || "Kegiatan"})` : "";
    const bukti = e.dokumenPendukung?.length ? `\n   Bukti: ${e.dokumenPendukung.join("; ")}` : "";
    bagian.push(
      `\n${i + 1}. [${labelRhk}] ${e.tanggal} — ${e.namaAktivitas}${vol}\n   ${e.deskripsi}${bukti}`,
    );
  });

  if (p.draf.duplikat.length > 0) {
    bagian.push("\nℹ️ Sudah tercatat sebelumnya:");
    p.draf.duplikat.forEach((d) => bagian.push(`• ${d.keterangan}`));
  }

  if (p.draf.diLuarRhk.length > 0) {
    bagian.push("\n⚠️ Belum ada di Rencana SKP:");
    p.draf.diLuarRhk.forEach((x) => bagian.push(`• ${x.kegiatan}`));
  }

  if (p.draf.pertanyaan.length > 0) {
    bagian.push("\n❓ Pertanyaan lanjutan:");
    p.draf.pertanyaan.forEach((q, idx) => bagian.push(`${idx + 1}. ${q.teks}`));
  }

  const keyboard: TombolInlineTelegram[][] = [];
  if (p.pesanId && p.draf.entri.length > 0) {
    p.draf.entri.forEach((e, i) => {
      const labelPendek = p.draf.entri.length > 1 ? `#${i + 1} ` : "";
      if (e.isHoliday || e.rhkCode) {
        keyboard.push([
          { text: `✅ Setujui ${labelPendek}`, callback_data: `setujui:${p.pesanId}:${i}` },
          { text: `🗑 Buang ${labelPendek}`, callback_data: `buang:${p.pesanId}:${i}` },
        ]);
      }
    });
  }
  keyboard.push([{ text: "Buka di Web (Catat)", url: `${p.asalUrl}/catat` }]);

  // Telegram membatasi teks pesan hingga 4.096 karakter.
  const mentah = bagian.join("\n").trim();
  const teks = mentah.length > 3950 ? `${mentah.slice(0, 3940)}\n…(selengkapnya lihat di web)` : mentah;
  return { teks, keyboard };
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
      caption: z.string().max(4000).optional(),
      voice: z
        .object({
          file_id: z.string().min(1),
          duration: z.number().optional(),
          mime_type: z.string().optional(),
          file_size: z.number().optional(),
        })
        .optional(),
      audio: z
        .object({
          file_id: z.string().min(1),
          duration: z.number().optional(),
          mime_type: z.string().optional(),
          file_name: z.string().optional(),
          file_size: z.number().optional(),
        })
        .optional(),
    })
    .optional(),
  callback_query: z
    .object({
      id: z.string().min(1),
      from: z.object({
        id: z.number().int(),
        username: z.string().optional(),
        first_name: z.string().optional(),
      }),
      message: z
        .object({
          message_id: z.number().int(),
          chat: z.object({ id: z.number().int(), type: z.string().optional() }),
        })
        .optional(),
      data: z.string().max(200).optional(),
    })
    .optional(),
});
