import { describe, expect, it } from "vitest";
import type { DrafLog } from "@/lib/ai/log";
import {
  buatKodeTautanTelegram,
  formatBalasanCatatTelegram,
  SkemaWebhookTelegram,
  uraiCallbackTelegram,
  uraiPerintahTelegram,
  verifikasiRahasiaWebhook,
} from "@/lib/telegram";

describe("bot telegram (T3)", () => {
  it("membuat kode tautan 8 karakter bebas ambiguitas", () => {
    const kode = buatKodeTautanTelegram();
    expect(kode).toHaveLength(8);
    expect(kode).not.toMatch(/[0O1I]/);
  });

  it("mengurai perintah /start, /status, /bantuan, /kosong, /pengingat, dan cerita biasa", () => {
    expect(uraiPerintahTelegram("/start abcd2345")).toEqual({ jenis: "start", kode: "ABCD2345" });
    expect(uraiPerintahTelegram("/start@JejakBot")).toEqual({ jenis: "start", kode: null });
    expect(uraiPerintahTelegram("/status")).toEqual({ jenis: "status" });
    expect(uraiPerintahTelegram("/bantuan")).toEqual({ jenis: "bantuan" });
    expect(uraiPerintahTelegram("/kosong")).toEqual({ jenis: "kosong" });
    expect(uraiPerintahTelegram("/cek@JejakBot")).toEqual({ jenis: "kosong" });
    expect(uraiPerintahTelegram("/pengingat")).toEqual({ jenis: "pengingat", mode: "status" });
    expect(uraiPerintahTelegram("/pengingat on")).toEqual({ jenis: "pengingat", mode: "on" });
    expect(uraiPerintahTelegram("/pengingat off")).toEqual({ jenis: "pengingat", mode: "off" });
    expect(uraiPerintahTelegram("/pengingat nonaktif")).toEqual({ jenis: "pengingat", mode: "off" });
    expect(uraiPerintahTelegram("Mengajar kelas B tadi pagi")).toEqual({
      jenis: "cerita",
      teks: "Mengajar kelas B tadi pagi",
    });
  });

  it("memverifikasi secret token webhook secara aman", () => {
    expect(verifikasiRahasiaWebhook("rahasia-123", "rahasia-123")).toBe(true);
    expect(verifikasiRahasiaWebhook("rahasia-124", "rahasia-123")).toBe(false);
    expect(verifikasiRahasiaWebhook(null, "rahasia-123")).toBe(false);
  });

  it("mengurai callback tombol Setujui dan Buang dengan validasi ketat", () => {
    const id = "11111111-2222-4333-8444-555555555555";
    expect(uraiCallbackTelegram(`setujui:${id}:0`)).toEqual({
      aksi: "setujui",
      pesanId: id,
      indeks: 0,
    });
    expect(uraiCallbackTelegram(`buang:${id}:2`)).toEqual({
      aksi: "buang",
      pesanId: id,
      indeks: 2,
    });
    expect(uraiCallbackTelegram("hapus:bukan-uuid:0")).toBeNull();
    expect(uraiCallbackTelegram(null)).toBeNull();
  });

  it("memformat balasan draf dan menyertakan tombol Setujui/Buang + tautan web", () => {
    const draf: DrafLog = {
      balasan: "Baik, saya siapkan 1 draf log.",
      entri: [
        {
          tanggal: "2026-11-30",
          hari: "Senin",
          rhkCode: "U-1",
          namaAktivitas: "Mengajar Statistika",
          deskripsi: "Mengajar kelas B pertemuan ke-5 beserta presensi.",
          kuantitas: 1,
          satuan: "Pertemuan",
          dokumenPendukung: ["Presensi"],
          isHoliday: false,
          peringatan: [],
          pilihanRhkLain: [],
          alasanRhk: "Sesuai RHK pengajaran utama.",
        },
      ],
      duplikat: [],
      pertanyaan: [],
      diLuarRhk: [],
      jejak: [],
      usulanIngatan: [],
    };
    const msgId = "11111111-2222-4333-8444-555555555555";
    const { teks, keyboard } = formatBalasanCatatTelegram({
      draf,
      pesanId: msgId,
      asalUrl: "https://jejakkinerja.id",
    });

    expect(teks).toContain("[U-1] 2026-11-30 — Mengajar Statistika (1 Pertemuan)");
    expect(teks).toContain("Bukti: Presensi");
    expect(keyboard[0]?.[0]?.callback_data).toBe(`setujui:${msgId}:0`);
    expect(keyboard[0]?.[1]?.callback_data).toBe(`buang:${msgId}:0`);
    expect(keyboard[1]?.[0]?.url).toBe("https://jejakkinerja.id/catat");

    const parsedCb = SkemaWebhookTelegram.safeParse({
      update_id: 99,
      callback_query: {
        id: "cb-1",
        from: { id: 12345 },
        message: { message_id: 55, chat: { id: 12345 } },
        data: `setujui:${msgId}:0`,
      },
    });
    expect(parsedCb.success).toBe(true);
  });

  it("menerima payload webhook telegram berisi voice note dan audio", () => {
    const parsedVoice = SkemaWebhookTelegram.safeParse({
      update_id: 100,
      message: {
        message_id: 77,
        chat: { id: 12345, type: "private" },
        voice: {
          file_id: "AwACAgIAAxkBAAIB",
          duration: 12,
          mime_type: "audio/ogg",
          file_size: 24500,
        },
      },
    });
    expect(parsedVoice.success).toBe(true);

    const parsedAudio = SkemaWebhookTelegram.safeParse({
      update_id: 101,
      message: {
        message_id: 78,
        chat: { id: 12345 },
        caption: "Catatan rapat pagi",
        audio: {
          file_id: "CQACAgIAAxkBAAIC",
          file_name: "rapat.m4a",
          mime_type: "audio/mp4",
          file_size: 40000,
        },
      },
    });
    expect(parsedAudio.success).toBe(true);
  });
});
