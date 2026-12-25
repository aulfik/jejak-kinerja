import { beforeEach, describe, expect, it, vi } from "vitest";

const { autentikasiEkstensiMock, ambilRencanaAktifMock, tentukanRhkLogMock, picuWebhookMock } =
  vi.hoisted(() => ({
    autentikasiEkstensiMock: vi.fn(),
    ambilRencanaAktifMock: vi.fn(),
    tentukanRhkLogMock: vi.fn(),
    picuWebhookMock: vi.fn(),
  }));

vi.mock("@/lib/ekstensi", () => ({ autentikasiEkstensi: autentikasiEkstensiMock }));
vi.mock("@/lib/data", () => ({ ambilRencanaAktif: ambilRencanaAktifMock }));
vi.mock("@/lib/rhk-log", () => ({ tentukanRhkLog: tentukanRhkLogMock }));
vi.mock("@/lib/webhook-server", () => ({ picuWebhookPengguna: picuWebhookMock }));

import { POST } from "../route";
import { resetRateLimitUntukUji } from "@/lib/rate-limit";

const PESAN_ID = "33333333-3333-4333-8333-333333333333";
const LOG_ID = "44444444-4444-4444-8444-444444444444";

describe("POST /api/ekstensi/catat/setujui (REAUDIT-11)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitUntukUji();
  });

  it("menyertakan idempotency_key ext:<pesanId>:<indeks> dan mengembalikan log eksisting (200) saat 23505", async () => {
    const insertMock = vi.fn().mockReturnValue({
      select: () => ({
        single: async () => ({
          data: null,
          error: { code: "23505", message: "duplicate key value violates unique constraint" },
        }),
      }),
    });
    const updateMock = vi.fn().mockReturnValue({
      eq: () => ({ eq: async () => ({ error: null }) }),
    });
    const existingLog = {
      id: LOG_ID,
      tanggal: "2026-12-25",
      rhk_id: null,
      menunggu_rhk: true,
      nama_aktivitas: "Rapat evaluasi",
    };
    const supabase = {
      from: (tabel: string) => {
        if (tabel === "chat_messages") {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: {
                      draf: {
                        entri: [
                          {
                            tanggal: "2026-12-25",
                            namaAktivitas: "Rapat evaluasi",
                            deskripsi: "Rapat evaluasi kegiatan tahunan prodi.",
                            kuantitas: 1,
                            satuan: "kegiatan",
                            isHoliday: false,
                          },
                        ],
                      },
                    },
                    error: null,
                  }),
                }),
              }),
            }),
            update: updateMock,
          };
        }
        if (tabel === "logs") {
          return {
            insert: insertMock,
            select: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: async () => ({ data: existingLog, error: null }),
                }),
              }),
            }),
          };
        }
        throw new Error(`Tabel tak terduga: ${tabel}`);
      },
    };

    autentikasiEkstensiMock.mockResolvedValue({
      ok: true,
      user: { id: "u-1" },
      supabase,
    });
    tentukanRhkLogMock.mockResolvedValue({ ok: true, rhkId: null, menunggu: true });

    const req = new Request("https://jejakkinerja.id/api/ekstensi/catat/setujui", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pesanId: PESAN_ID, indeks: 0 }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const json = (await res.json()) as { ok: boolean; duplikat?: boolean; logId?: string; log?: { id: string } };
    expect(insertMock).toHaveBeenCalledWith(
      expect.objectContaining({ idempotency_key: `ext:${PESAN_ID}:0` }),
    );
    expect(json.ok).toBe(true);
    expect(json.duplikat).toBe(true);
    expect(json.logId).toBe(LOG_ID);
    expect(updateMock).toHaveBeenCalledTimes(1);
    expect(picuWebhookMock).not.toHaveBeenCalled();
  });
});
