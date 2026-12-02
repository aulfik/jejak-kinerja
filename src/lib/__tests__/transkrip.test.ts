import { describe, expect, it } from "vitest";
import {
  ekstensiAudioDariMime,
  MAKS_UKURAN_AUDIO_BYTES,
  validasiBerkasAudio,
} from "@/lib/transkrip";

describe("validasi berkas audio voice-to-log", () => {
  it("menerima MIME audio sah dan mengonversi ke ekstensi aman", () => {
    expect(validasiBerkasAudio({ ukuran: 1024, mimeType: "audio/webm;codecs=opus", namaBerkas: "rekam.webm" })).toEqual({
      ok: true,
      ekstensi: "webm",
      mimeBersih: "audio/webm",
    });
    expect(validasiBerkasAudio({ ukuran: 2048, mimeType: "audio/ogg", namaBerkas: "voice.oga" })).toEqual({
      ok: true,
      ekstensi: "ogg",
      mimeBersih: "audio/ogg",
    });
    expect(validasiBerkasAudio({ ukuran: 2048, mimeType: "", namaBerkas: "rekaman.m4a" })).toEqual({
      ok: true,
      ekstensi: "m4a",
      mimeBersih: "audio/mp4",
    });
    expect(ekstensiAudioDariMime("audio/mpeg", null)).toBe("mp3");
  });

  it("menolak berkas kosong, melebihi 10 MB, atau bukan format audio", () => {
    expect(validasiBerkasAudio({ ukuran: 0, mimeType: "audio/webm" }).ok).toBe(false);
    expect(
      validasiBerkasAudio({ ukuran: MAKS_UKURAN_AUDIO_BYTES + 1, mimeType: "audio/webm" }).ok,
    ).toBe(false);
    expect(
      validasiBerkasAudio({ ukuran: 1000, mimeType: "application/pdf", namaBerkas: "dok.pdf" }).ok,
    ).toBe(false);
  });
});
