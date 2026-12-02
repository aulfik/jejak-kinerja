import { describe, expect, it } from "vitest";
import { validasiUrlWebhookAman } from "@/lib/webhook";
import {
  buatRahasiaWebhook,
  samarkanRahasiaWebhook,
  tandaTanganiPayloadWebhook,
  verifikasiTandaTanganWebhook,
} from "@/lib/webhook-kripto";

describe("outbound webhook HMAC & keamanan URL", () => {
  it("membuat secret whsec_ dan menyamarkannya", () => {
    const secret = buatRahasiaWebhook();
    expect(secret.startsWith("whsec_")).toBe(true);
    expect(secret.length).toBeGreaterThan(24);
    const hint = samarkanRahasiaWebhook(secret);
    expect(hint).toBe(`whsec_••••${secret.slice(-4)}`);
  });

  it("menandatangani payload dan memverifikasi timing-safe termasuk batas waktu", () => {
    const secret = "whsec_rahasia_uji_123456";
    const body = JSON.stringify({ id: "del-1", event: "log.tersimpan", data: { logId: "1" } });
    const ts = 1_796_227_200;
    const header = tandaTanganiPayloadWebhook(secret, ts, body);

    expect(
      verifikasiTandaTanganWebhook(secret, header, body, { sekarangDetik: ts + 30 }),
    ).toBe(true);
    expect(
      verifikasiTandaTanganWebhook(secret, header, `${body} `, { sekarangDetik: ts + 30 }),
    ).toBe(false);
    expect(
      verifikasiTandaTanganWebhook("whsec_salah", header, body, { sekarangDetik: ts + 30 }),
    ).toBe(false);
    expect(
      verifikasiTandaTanganWebhook(secret, header, body, { sekarangDetik: ts + 400 }),
    ).toBe(false);
  });

  it("memvalidasi URL webhook terhadap SSRF dan mengizinkan query string", () => {
    const sah = validasiUrlWebhookAman("https://n8n.example.id/webhook/abc?token=xyz", {
      produksi: true,
    });
    expect(sah).toEqual({ ok: true, url: "https://n8n.example.id/webhook/abc?token=xyz" });

    expect(validasiUrlWebhookAman("http://n8n.example.id/hook", { produksi: true }).ok).toBe(false);
    expect(validasiUrlWebhookAman("https://localhost/hook", { produksi: true }).ok).toBe(false);
    expect(validasiUrlWebhookAman("https://169.254.169.254/latest", { produksi: true }).ok).toBe(false);
    expect(validasiUrlWebhookAman("https://10.0.0.1/hook", { produksi: true }).ok).toBe(false);
    expect(
      validasiUrlWebhookAman("https://metadata.google.internal/hook", { produksi: true }).ok,
    ).toBe(false);
    expect(
      validasiUrlWebhookAman("https://user:pass@n8n.example.id/hook", { produksi: true }).ok,
    ).toBe(false);

    const lokal = validasiUrlWebhookAman("http://127.0.0.1:5678/webhook-test/skp", {
      produksi: false,
    });
    expect(lokal).toEqual({ ok: true, url: "http://127.0.0.1:5678/webhook-test/skp" });
  });
});
