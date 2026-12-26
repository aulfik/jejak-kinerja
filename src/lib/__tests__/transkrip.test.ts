import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  ekstensiAudioDariMime,
  MAKS_UKURAN_AUDIO_BYTES,
  validasiBerkasAudio,
} from "@/lib/transkrip";

const {
  ambilKunciAiAktifMock,
  siapkanKreditAtauTolakMock,
  lepasKreditTahanMock,
  insertUsageMock,
  transcribeCreateMock,
} = vi.hoisted(() => ({
  ambilKunciAiAktifMock: vi.fn(),
  siapkanKreditAtauTolakMock: vi.fn(),
  lepasKreditTahanMock: vi.fn(),
  insertUsageMock: vi.fn(),
  transcribeCreateMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/kunci-ai-server", () => ({
  ambilKunciAiAktif: (...args: unknown[]) => ambilKunciAiAktifMock(...args),
}));
vi.mock("@/lib/kredit-server", () => ({
  siapkanKreditAtauTolak: (...args: unknown[]) => siapkanKreditAtauTolakMock(...args),
  lepasKreditTahan: (...args: unknown[]) => lepasKreditTahanMock(...args),
}));
vi.mock("@/lib/supabase/service", () => ({
  serviceSupabase: () => ({
    from: () => ({ insert: insertUsageMock }),
  }),
}));
vi.mock("openai", () => {
  class MockOpenAI {
    audio = {
      transcriptions: {
        create: transcribeCreateMock,
      },
    };
  }
  return {
    default: MockOpenAI,
    toFile: async (buf: Buffer, name: string) => ({ buf, name }),
  };
});

const { transkripAudioServer } = await import("@/lib/transkrip-server");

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

  it("memvalidasi magic bytes audio ketika bytes disediakan", () => {
    expect(
      validasiBerkasAudio({
        ukuran: 16,
        mimeType: "audio/ogg",
        namaBerkas: "palsu.ogg",
        bytes: Buffer.from("%PDF-1.7 dokumen palsu"),
      }).ok,
    ).toBe(false);
    expect(
      validasiBerkasAudio({
        ukuran: 16,
        mimeType: "audio/ogg",
        namaBerkas: "asli.ogg",
        bytes: Buffer.from("OggS-audio-dummy"),
      }).ok,
    ).toBe(true);
    expect(
      validasiBerkasAudio({
        ukuran: 16,
        mimeType: "audio/mpeg",
        bytes: Buffer.from([0x49, 0x44, 0x33, 0x04, 0x00, 0x00]),
      }).ok,
    ).toBe(true);
    expect(
      validasiBerkasAudio({
        ukuran: 16,
        mimeType: "audio/wav",
        bytes: Buffer.from("RIFF\x24\x00\x00\x00WAVEfmt "),
      }).ok,
    ).toBe(true);
    expect(
      validasiBerkasAudio({
        ukuran: 16,
        mimeType: "audio/mp4",
        bytes: Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x4d, 0x34, 0x41, 0x20]),
      }).ok,
    ).toBe(true);
    expect(
      validasiBerkasAudio({
        ukuran: 16,
        mimeType: "audio/webm",
        bytes: Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42]),
      }).ok,
    ).toBe(true);
  });
});

describe("transkripAudioServer", () => {
  beforeEach(() => {
    ambilKunciAiAktifMock.mockReset();
    siapkanKreditAtauTolakMock.mockReset();
    insertUsageMock.mockReset();
    transcribeCreateMock.mockReset();
    vi.stubEnv("STT_API_KEY", "sk-stt-platform-test");
    vi.stubEnv("STT_BASE_URL", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("memaksa cek kredit abaikanByok=true saat pengguna memakai BYOK non-OpenAI dan mengembalikan 402 jika kredit habis", async () => {
    ambilKunciAiAktifMock.mockResolvedValue({
      penyedia: "anthropic",
      apiKey: "sk-ant-api03-test1234567890",
      model: null,
    });
    siapkanKreditAtauTolakMock.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ galat: "Kredit habis." }, { status: 402 }),
    });

    const supabase = { auth: {} } as unknown as SupabaseClient;
    const hasil = await transkripAudioServer({
      buffer: Buffer.from("OggS-audio-dummy"),
      namaBerkas: "voice.ogg",
      mimeType: "audio/ogg",
      supabase,
      userId: "u-byok-anthropic",
    });

    expect(hasil).toEqual({ ok: false, status: 402, galat: "Kredit habis." });
    expect(siapkanKreditAtauTolakMock).toHaveBeenCalledWith(
      supabase,
      "log",
      expect.any(String),
      undefined,
      expect.objectContaining({ abaikanByok: true }),
    );
  });

  it("bersikap fail-closed bila pencatatan ai_usage STT gagal pada mode ditagih", async () => {
    lepasKreditTahanMock.mockReset();
    ambilKunciAiAktifMock.mockResolvedValue(null);
    siapkanKreditAtauTolakMock.mockResolvedValue({ ok: true, kunciAktif: null });
    transcribeCreateMock.mockReturnValue({
      withResponse: async () => ({
        data: { text: "Hari ini rapat koordinasi tim." },
        response: new Response(null, { headers: { "x-request-id": "req-stt-1" } }),
        request_id: "req-stt-1",
      }),
    });
    insertUsageMock.mockResolvedValue({ error: { message: "db error" } });

    const supabase = { auth: {} } as unknown as SupabaseClient;
    const hasil = await transkripAudioServer({
      buffer: Buffer.from("OggS-audio-dummy"),
      namaBerkas: "voice.ogg",
      mimeType: "audio/ogg",
      supabase,
      userId: "u-platform",
    });

    expect(hasil.ok).toBe(false);
    if (!hasil.ok) {
      expect(hasil.status).toBe(500);
    }
    expect(lepasKreditTahanMock).toHaveBeenCalledTimes(1);
  });

  it("melepas kredit_tahan bila transkripsi STT gagal pada mode platform", async () => {
    lepasKreditTahanMock.mockReset();
    ambilKunciAiAktifMock.mockResolvedValue(null);
    siapkanKreditAtauTolakMock.mockResolvedValue({ ok: true, kunciAktif: null });
    transcribeCreateMock.mockReturnValue({
      withResponse: async () => {
        throw new Error("upstream 500");
      },
    });
    insertUsageMock.mockResolvedValue({ error: null });

    const supabase = { auth: {} } as unknown as SupabaseClient;
    const hasil = await transkripAudioServer({
      buffer: Buffer.from("OggS-audio-dummy"),
      namaBerkas: "voice.ogg",
      mimeType: "audio/ogg",
      supabase,
      userId: "u-platform",
    });

    expect(hasil.ok).toBe(false);
    expect(lepasKreditTahanMock).toHaveBeenCalledTimes(1);
  });
});
