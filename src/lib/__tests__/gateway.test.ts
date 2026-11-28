import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  buatOrderId,
  cocokkanPaketNominal,
  verifikasiCallbackTokenXendit,
  verifikasiSignatureMidtrans,
  verifikasiSignatureTripay,
} from "@/lib/gateway";

describe("fondasi payment gateway (T3)", () => {
  it("membuat order ID berawalan JK-ORD dan mencocokkan paket resmi", () => {
    const id = buatOrderId(new Date("2026-11-28T05:00:00Z"));
    expect(id).toMatch(/^JK-ORD-20261128-[0-9A-F]{8}$/);
    expect(cocokkanPaketNominal("Paket Dasar", 49000)?.kredit).toBe(2000);
    expect(cocokkanPaketNominal("Paket Dasar", 1000)).toBeNull();
  });

  it("memverifikasi signature Midtrans SHA-512, Xendit token, dan Tripay HMAC-SHA256", () => {
    const sigMid = crypto.createHash("sha512").update("ORD-120049000.00srv-key").digest("hex");
    expect(verifikasiSignatureMidtrans("ORD-1", "200", "49000.00", "srv-key", sigMid)).toBe(true);
    expect(verifikasiSignatureMidtrans("ORD-1", "200", "49000.00", "srv-key", "salah")).toBe(false);

    expect(verifikasiCallbackTokenXendit("xnd-tok", "xnd-tok")).toBe(true);
    expect(verifikasiCallbackTokenXendit("salah", "xnd-tok")).toBe(false);

    const body = '{"merchant_ref":"ORD-1"}';
    const sigTripay = crypto.createHmac("sha256", "priv").update(body).digest("hex");
    expect(verifikasiSignatureTripay(body, "priv", sigTripay)).toBe(true);
    expect(verifikasiSignatureTripay(body, "priv", "00")).toBe(false);
  });
});
