import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { rpcMock, afterMock, kunciPostHogMock, catatPembayaranSuksesMock } = vi.hoisted(() => ({
  rpcMock: vi.fn(),
  afterMock: vi.fn(),
  kunciPostHogMock: vi.fn<() => string | null>(() => null),
  catatPembayaranSuksesMock: vi.fn().mockResolvedValue(true),
}));

vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return {
    ...actual,
    after: afterMock,
  };
});

vi.mock("@/lib/supabase/service", () => ({
  serviceSupabase: vi.fn(() => ({ rpc: rpcMock })),
}));

// Test tidak boleh bergantung pada env PostHog lokal maupun request scope `after()`.
vi.mock("@/lib/analitik-server", () => ({
  kunciPostHog: kunciPostHogMock,
  catatPembayaranSukses: catatPembayaranSuksesMock,
}));

import { POST } from "../route";

describe("POST /api/pembayaran/webhook/mayar", () => {
  const envAsli = {
    token: process.env.MAYAR_WEBHOOK_TOKEN,
    apiKey: process.env.MAYAR_API_KEY,
  };

  beforeEach(() => {
    rpcMock.mockReset();
    afterMock.mockReset();
    kunciPostHogMock.mockReset().mockReturnValue(null);
    catatPembayaranSuksesMock.mockReset().mockResolvedValue(true);
    process.env.MAYAR_WEBHOOK_TOKEN = "token-uji-mayar";
    delete process.env.MAYAR_API_KEY;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (envAsli.token === undefined) delete process.env.MAYAR_WEBHOOK_TOKEN;
    else process.env.MAYAR_WEBHOOK_TOKEN = envAsli.token;
    if (envAsli.apiKey === undefined) delete process.env.MAYAR_API_KEY;
    else process.env.MAYAR_API_KEY = envAsli.apiKey;
  });

  it("mengembalikan 503 bila token webhook belum dikonfigurasi", async () => {
    delete process.env.MAYAR_WEBHOOK_TOKEN;
    const req = new Request("https://jejakkinerja.id/api/pembayaran/webhook/mayar", {
      method: "POST",
      body: "{}",
    });
    const res = await POST(req);
    expect(res.status).toBe(503);
  });

  it("mengembalikan 401 bila token tidak cocok", async () => {
    const req = new Request("https://jejakkinerja.id/api/pembayaran/webhook/mayar?token=salah", {
      method: "POST",
      body: "{}",
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("mengabaikan event non-payment.received atau produk lain dengan HTTP 200", async () => {
    const req = new Request("https://jejakkinerja.id/api/pembayaran/webhook/mayar?token=token-uji-mayar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event: "testing" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, status: "diabaikan" });
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("memanggil RPC proses_pembayaran_otomatis secara idempoten saat pembayaran lunas", async () => {
    rpcMock.mockResolvedValue({
      data: { status: "tercatat", nomor: "JK/2026/0012", referensi: "MAYAR:trx-100" },
      error: null,
    });

    const req = new Request("https://jejakkinerja.id/api/pembayaran/webhook/mayar?token=token-uji-mayar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event: "payment.received",
        data: {
          transactionId: "trx-100",
          status: true,
          amount: 49000,
          customerEmail: "asn@contoh.go.id",
          customerName: "Siti Aminah",
          productName: "Jejak Kinerja: Paket Dasar (2.000 Kredit)",
        },
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      ok: true,
      status: "tercatat",
      nomor: "JK/2026/0012",
      referensi: "MAYAR:trx-100",
    });
    expect(rpcMock).toHaveBeenCalledWith(
      "proses_pembayaran_otomatis",
      expect.objectContaining({
        p_penyedia: "mayar",
        p_referensi: "MAYAR:trx-100",
        p_email: "asn@contoh.go.id",
        p_paket: "Paket Dasar",
        p_kredit: 2000,
        p_nominal: 49000,
      }),
    );
  });

  it("memverifikasi pembayaran kupon terdiskon via API invoice Mayar dan mencatat nominal bayar aktual", async () => {
    process.env.MAYAR_API_KEY = "kunci-uji-mayar";
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          statusCode: 200,
          data: {
            id: "inv-kupon-1",
            status: "paid",
            amount: 49000,
            transactionId: "trx-kupon-1",
            customer: { email: "asn@contoh.go.id" },
            transactions: [
              {
                id: "trx-kupon-1",
                extraData: { emailAkun: "asn@contoh.go.id", paket: "Paket Dasar" },
              },
            ],
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    rpcMock.mockResolvedValue({
      data: { status: "tercatat", nomor: "JK/2026/0013", referensi: "MAYAR:trx-kupon-1" },
      error: null,
    });

    const req = new Request("https://jejakkinerja.id/api/pembayaran/webhook/mayar?token=token-uji-mayar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event: "payment.received",
        data: {
          transactionId: "trx-kupon-1",
          productId: "inv-kupon-1",
          status: true,
          amount: 1470,
          customerEmail: "asn@contoh.go.id",
          customerName: "Siti Aminah",
          productName: "INVOICE",
        },
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      ok: true,
      status: "tercatat",
      nomor: "JK/2026/0013",
      referensi: "MAYAR:trx-kupon-1",
    });
    expect(rpcMock).toHaveBeenCalledWith(
      "proses_pembayaran_otomatis",
      expect.objectContaining({
        p_penyedia: "mayar",
        p_referensi: "MAYAR:trx-kupon-1",
        p_email: "asn@contoh.go.id",
        p_paket: "Paket Dasar",
        p_kredit: 2000,
        p_nominal: 1470,
      }),
    );
  });

  it("menjadwalkan analitik pembayaran_sukses lewat after() saat kunciPostHog() aktif", async () => {
    kunciPostHogMock.mockReturnValue("phc_uji_aktif");
    rpcMock.mockResolvedValue({
      data: { status: "tercatat", nomor: "JK/2026/0014", referensi: "MAYAR:trx-ph-1" },
      error: null,
    });

    const req = new Request("https://jejakkinerja.id/api/pembayaran/webhook/mayar?token=token-uji-mayar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event: "payment.received",
        data: {
          transactionId: "trx-ph-1",
          status: true,
          amount: 49000,
          customerEmail: "asn@contoh.go.id",
          customerName: "Siti Aminah",
          productName: "Jejak Kinerja: Paket Dasar (2.000 Kredit)",
        },
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(afterMock).toHaveBeenCalledTimes(1);
    const tugas = afterMock.mock.calls[0]?.[0] as (() => Promise<void>) | undefined;
    expect(typeof tugas).toBe("function");
    await tugas?.();
    expect(catatPembayaranSuksesMock).toHaveBeenCalledWith({
      paket: "Paket Dasar",
      kredit: 2000,
      referensi: "MAYAR:trx-ph-1",
    });
  });

  it("tidak mengirim analitik pembayaran_sukses untuk transaksi duplikat walau kunciPostHog() aktif", async () => {
    kunciPostHogMock.mockReturnValue("phc_uji_aktif");
    rpcMock.mockResolvedValue({
      data: { status: "duplikat", nomor: "JK/2026/0014", referensi: "MAYAR:trx-ph-1" },
      error: null,
    });

    const req = new Request("https://jejakkinerja.id/api/pembayaran/webhook/mayar?token=token-uji-mayar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event: "payment.received",
        data: {
          transactionId: "trx-ph-1",
          status: true,
          amount: 49000,
          customerEmail: "asn@contoh.go.id",
          customerName: "Siti Aminah",
          productName: "Jejak Kinerja: Paket Dasar (2.000 Kredit)",
        },
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(afterMock).not.toHaveBeenCalled();
    expect(catatPembayaranSuksesMock).not.toHaveBeenCalled();
  });
});
