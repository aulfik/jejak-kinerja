import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const rpcMock = vi.fn();

vi.mock("@/lib/supabase/service", () => ({
  serviceSupabase: vi.fn(() => ({ rpc: rpcMock })),
}));

import { POST } from "../route";

describe("POST /api/pembayaran/webhook/mayar", () => {
  const envAsli = {
    token: process.env.MAYAR_WEBHOOK_TOKEN,
  };

  beforeEach(() => {
    rpcMock.mockReset();
    process.env.MAYAR_WEBHOOK_TOKEN = "token-uji-mayar";
  });

  afterEach(() => {
    if (envAsli.token === undefined) delete process.env.MAYAR_WEBHOOK_TOKEN;
    else process.env.MAYAR_WEBHOOK_TOKEN = envAsli.token;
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
});
