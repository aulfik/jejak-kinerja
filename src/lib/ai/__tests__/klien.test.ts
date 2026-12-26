import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";

const {
  lepasKreditTahanMock,
  ambilKunciAiAktifMock,
  ambilResolusiPenyediaAdminMock,
  createCompletionMock,
} = vi.hoisted(() => ({
  lepasKreditTahanMock: vi.fn(),
  ambilKunciAiAktifMock: vi.fn(),
  ambilResolusiPenyediaAdminMock: vi.fn(),
  createCompletionMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/kredit-server", () => ({
  lepasKreditTahan: (...args: unknown[]) => lepasKreditTahanMock(...args),
}));
vi.mock("@/lib/kunci-ai-server", () => ({
  ambilKunciAiAktif: (...args: unknown[]) => ambilKunciAiAktifMock(...args),
}));
vi.mock("@/lib/supabase/service", () => ({
  serviceSupabase: () => null,
}));
vi.mock("@/lib/ai/jejak", () => ({
  rekamanBaru: (x: Record<string, unknown>) => ({ ...x }),
  simpanRekaman: vi.fn(),
}));
vi.mock("@/lib/privasi-gliner", () => ({
  redaksiDenganGlinerOpsional: async (teks: string) => ({ teks }),
}));
vi.mock("@/lib/alert-admin", () => ({
  kirimAlertAdmin: vi.fn(),
}));
vi.mock("@/lib/ai-penyedia-server", () => ({
  ambilDariCacheKlien: (_k: string, buat: () => unknown) => buat(),
  ambilResolusiPenyediaAdmin: (...args: unknown[]) => ambilResolusiPenyediaAdminMock(...args),
  catatStatusRuntimePenyedia: vi.fn(),
  verifikasiUrlDanDnsAman: vi.fn(),
}));
vi.mock("openai", () => {
  class RateLimitError extends Error {}
  class APIConnectionError extends Error {}
  class APIConnectionTimeoutError extends Error {}
  class APIError extends Error {
    status?: number;
  }
  class OpenAIMock {
    chat = {
      completions: {
        create: (...args: unknown[]) => ({
          withResponse: () => createCompletionMock(...args),
        }),
      },
    };
  }
  return {
    default: Object.assign(OpenAIMock, {
      RateLimitError,
      APIConnectionError,
      APIConnectionTimeoutError,
      APIError,
    }),
  };
});

import { GalatAI, GalatDibatalkan, panggilTerstruktur } from "@/lib/ai/klien";

const SkemaUji = z.object({ hasil: z.string() });

function buatSupabaseMock(insertHasil: { error: { message: string } | null } = { error: null }) {
  const insertMock = vi.fn().mockResolvedValue(insertHasil);
  const fromMock = vi.fn(() => ({ insert: insertMock }));
  return {
    supabase: {
      from: fromMock,
      auth: { refreshSession: vi.fn().mockResolvedValue({}) },
    } as unknown as SupabaseClient,
    insertMock,
  };
}

describe("panggilTerstruktur (klien AI)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    ambilKunciAiAktifMock.mockResolvedValue(null);
    ambilResolusiPenyediaAdminMock.mockResolvedValue({
      global: { penyediaAktif: "river", failoverAktif: false },
      daftar: [
        {
          id: "prov-1",
          sumber: "admin",
          peran: "utama",
          label: "River Test",
          penyedia: "river",
          baseUrl: "https://api.river.example/v1",
          apiKey: "rk-test",
          modelLog: "river-log",
          modelBerat: "river-berat",
          reasoningEffort: null,
        },
      ],
    });
  });

  it("memanggil lepasKreditTahan saat signal sudah aborted sebelum permintaan", async () => {
    const controller = new AbortController();
    controller.abort();
    const { supabase } = buatSupabaseMock();

    await expect(
      panggilTerstruktur({
        fitur: "log",
        system: "sys",
        konten: [{ type: "text", text: "uji" }],
        skema: SkemaUji,
        supabase,
        userId: "u-1",
        permintaanId: "perm-preabort",
        signal: controller.signal,
        kunciAktifTerikat: null,
      }),
    ).rejects.toBeInstanceOf(GalatDibatalkan);

    expect(lepasKreditTahanMock).toHaveBeenCalledWith(supabase, "perm-preabort", "u-1");
    expect(createCompletionMock).not.toHaveBeenCalled();
  });

  it("memanggil lepasKreditTahan saat panggilan pertama gagal", async () => {
    createCompletionMock.mockRejectedValueOnce(new Error("jaringan putus"));
    const { supabase } = buatSupabaseMock();

    await expect(
      panggilTerstruktur({
        fitur: "log",
        system: "sys",
        konten: [{ type: "text", text: "uji" }],
        skema: SkemaUji,
        supabase,
        userId: "u-1",
        permintaanId: "perm-gagal-1",
        kunciAktifTerikat: null,
      }),
    ).rejects.toThrow("jaringan putus");

    expect(lepasKreditTahanMock).toHaveBeenCalledWith(supabase, "perm-gagal-1", "u-1");
  });

  it("memanggil lepasKreditTahan saat signal dibatalkan tepat setelah panggilan pertama selesai", async () => {
    const controller = new AbortController();
    const streamSelesai = {
      controller: { abort: vi.fn() },
      async *[Symbol.asyncIterator]() {
        yield {
          id: "req-1",
          model: "river-log",
          choices: [{ delta: { content: '{"hasil":"ok"}' }, finish_reason: "stop" }],
          usage: { prompt_tokens: 10, completion_tokens: 5 },
        };
        controller.abort();
      },
    };
    createCompletionMock.mockResolvedValueOnce({
      data: streamSelesai,
      response: { headers: new Headers() },
      request_id: "req-1",
    });
    const { supabase } = buatSupabaseMock();

    await expect(
      panggilTerstruktur({
        fitur: "log",
        system: "sys",
        konten: [{ type: "text", text: "uji" }],
        skema: SkemaUji,
        supabase,
        userId: "u-1",
        permintaanId: "perm-postabort",
        signal: controller.signal,
        kunciAktifTerikat: null,
      }),
    ).rejects.toBeInstanceOf(GalatDibatalkan);

    expect(lepasKreditTahanMock).toHaveBeenCalledWith(supabase, "perm-postabort", "u-1");
  });

  it("memanggil lepasKreditTahan saat catatPemakaianAi gagal", async () => {
    const streamSukses = {
      controller: { abort: vi.fn() },
      async *[Symbol.asyncIterator]() {
        yield {
          id: "req-2",
          model: "river-log",
          choices: [{ delta: { content: '{"hasil":"ok"}' }, finish_reason: "stop" }],
          usage: { prompt_tokens: 10, completion_tokens: 5 },
        };
      },
    };
    createCompletionMock.mockResolvedValueOnce({
      data: streamSukses,
      response: { headers: new Headers() },
      request_id: "req-2",
    });
    const { supabase } = buatSupabaseMock({ error: { message: "db error" } });

    await expect(
      panggilTerstruktur({
        fitur: "log",
        system: "sys",
        konten: [{ type: "text", text: "uji" }],
        skema: SkemaUji,
        supabase,
        userId: "u-1",
        permintaanId: "perm-catat-gagal",
        kunciAktifTerikat: null,
      }),
    ).rejects.toBeInstanceOf(GalatAI);

    expect(lepasKreditTahanMock).toHaveBeenCalledWith(supabase, "perm-catat-gagal", "u-1");
  });

  it("mengestimasi token output dari panjang isi saat stream OpenAI dibatalkan sebelum usage tiba", async () => {
    const controller = new AbortController();
    const abortStream = {
      controller: { abort: vi.fn() },
      async *[Symbol.asyncIterator]() {
        yield {
          id: "req-abort-stream",
          model: "river-log",
          choices: [{ delta: { content: "12345678901234567890" }, finish_reason: null }],
        };
        controller.abort();
        yield {
          id: "req-abort-stream",
          model: "river-log",
          choices: [{ delta: { content: "lanjut" }, finish_reason: null }],
        };
      },
    };
    createCompletionMock.mockResolvedValueOnce({
      data: abortStream,
      response: { headers: new Headers({ "x-river-request-id": "river-abc" }) },
      request_id: "req-abort-stream",
    });
    const { supabase, insertMock } = buatSupabaseMock();

    await expect(
      panggilTerstruktur({
        fitur: "log",
        system: "sys",
        konten: [{ type: "text", text: "uji" }],
        skema: SkemaUji,
        supabase,
        userId: "u-1",
        permintaanId: "perm-stream-abort",
        signal: controller.signal,
        kunciAktifTerikat: null,
      }),
    ).rejects.toBeInstanceOf(GalatDibatalkan);

    expect(insertMock).toHaveBeenCalledWith(
      expect.objectContaining({
        permintaan_id: "perm-stream-abort",
        output_tokens: 5,
        input_tokens: 0,
        status_panggilan: "gagal_api",
        provider_request_id: "river-abc",
        tagih: false,
      }),
    );
    expect(lepasKreditTahanMock).toHaveBeenCalledWith(supabase, "perm-stream-abort", "u-1");
  });
});
