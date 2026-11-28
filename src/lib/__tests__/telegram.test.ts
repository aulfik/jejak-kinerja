import { describe, expect, it } from "vitest";
import { buatKodeTautanTelegram, uraiPerintahTelegram, verifikasiRahasiaWebhook } from "@/lib/telegram";

describe("fondasi bot telegram (T3)", () => {
  it("membuat kode tautan 8 karakter bebas ambiguitas", () => {
    const kode = buatKodeTautanTelegram();
    expect(kode).toHaveLength(8);
    expect(kode).not.toMatch(/[0O1I]/);
  });

  it("mengurai perintah /start, /status, /bantuan, dan cerita biasa", () => {
    expect(uraiPerintahTelegram("/start abcd2345")).toEqual({ jenis: "start", kode: "ABCD2345" });
    expect(uraiPerintahTelegram("/start@JejakBot")).toEqual({ jenis: "start", kode: null });
    expect(uraiPerintahTelegram("/status")).toEqual({ jenis: "status" });
    expect(uraiPerintahTelegram("/bantuan")).toEqual({ jenis: "bantuan" });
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
});
