import crypto from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "../route";

describe("POST /api/pembayaran/webhook (REAUDIT-18)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("mengembalikan 501 Not Implemented untuk gateway Midtrans/Xendit/Tripay yang belum terintegrasi", async () => {
    vi.stubEnv("PAYMENT_GATEWAY_PROVIDER", "midtrans");
    vi.stubEnv("PAYMENT_GATEWAY_SECRET", "rahasia-midtrans");
    const sig = crypto
      .createHash("sha512")
      .update("ORD-120050000rahasia-midtrans")
      .digest("hex");

    const resMidtrans = await POST(
      new Request("https://jejakkinerja.id/api/pembayaran/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order_id: "ORD-1",
          status_code: "200",
          gross_amount: "50000",
          signature_key: sig,
          transaction_status: "settlement",
        }),
      }),
    );
    expect(resMidtrans.status).toBe(501);

    vi.stubEnv("PAYMENT_GATEWAY_PROVIDER", "xendit");
    vi.stubEnv("PAYMENT_GATEWAY_SECRET", "rahasia-xendit");
    const resXendit = await POST(
      new Request("https://jejakkinerja.id/api/pembayaran/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-callback-token": "rahasia-xendit" },
        body: JSON.stringify({ external_id: "INV-1", status: "PAID", amount: 50000 }),
      }),
    );
    expect(resXendit.status).toBe(501);
  });
});
