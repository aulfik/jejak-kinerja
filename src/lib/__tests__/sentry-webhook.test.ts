import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  cekDanCatatReplaySentry,
  formatPesanSentry,
  resetReplaySentryUntukUji,
  verifikasiTandaTanganSentry,
  verifikasiTimestampSentry,
} from "@/lib/sentry-webhook";

const RAHASIA = "uji-rahasia-sentry";

function tandaTangan(body: string, rahasia = RAHASIA): string {
  return crypto.createHmac("sha256", rahasia).update(body).digest("hex");
}

describe("verifikasi tanda tangan webhook Sentry", () => {
  it("menerima tanda tangan HMAC-SHA256 yang benar", () => {
    const body = '{"action":"created"}';
    expect(verifikasiTandaTanganSentry(body, tandaTangan(body), RAHASIA)).toBe(true);
  });

  it("menolak tanda tangan salah, kosong, atau body yang diubah", () => {
    const body = '{"action":"created"}';
    expect(verifikasiTandaTanganSentry(body, tandaTangan(body, "rahasia-lain"), RAHASIA)).toBe(false);
    expect(verifikasiTandaTanganSentry(body, "pendek", RAHASIA)).toBe(false);
    expect(verifikasiTandaTanganSentry(body, null, RAHASIA)).toBe(false);
    expect(verifikasiTandaTanganSentry('{"action":"diubah"}', tandaTangan(body), RAHASIA)).toBe(false);
  });

  it("memvalidasi timestamp Sentry dalam toleransi waktu dan menolak replay", () => {
    const sekarangMs = Date.UTC(2026, 11, 25, 13, 0, 0);
    const tsSekarang = Math.floor(sekarangMs / 1000);
    expect(verifikasiTimestampSentry(String(tsSekarang), sekarangMs).ok).toBe(true);
    expect(verifikasiTimestampSentry(String(tsSekarang - 299), sekarangMs).ok).toBe(true);
    expect(verifikasiTimestampSentry(String(tsSekarang - 301), sekarangMs).ok).toBe(false);
    expect(verifikasiTimestampSentry(String(tsSekarang + 301), sekarangMs).ok).toBe(false);
    expect(verifikasiTimestampSentry(null, sekarangMs).ok).toBe(false);
    expect(verifikasiTimestampSentry("bukan-angka", sekarangMs).ok).toBe(false);

    resetReplaySentryUntukUji();
    expect(cekDanCatatReplaySentry("req-1", sekarangMs)).toBe(false);
    expect(cekDanCatatReplaySentry("req-1", sekarangMs + 1000)).toBe(true);
    expect(cekDanCatatReplaySentry("req-1", sekarangMs + 11 * 60 * 1000)).toBe(false);
  });
});

describe("format pesan notifikasi Sentry", () => {
  it("merangkum issue baru dengan judul, short ID, jumlah, level, dan tautan", () => {
    const pesan = formatPesanSentry(
      {
        action: "created",
        data: {
          issue: {
            title: "TypeError: cannot read properties of undefined",
            shortId: "JEJAK-12",
            culprit: "src/app/(app)/log/page.tsx",
            level: "error",
            count: 7,
            status: "unresolved",
            web_url: "https://jejak-kinerja.sentry.io/issues/1/",
          },
        },
      },
      "issue",
    );
    expect(pesan).toContain("🐞");
    expect(pesan).toContain("JEJAK-12");
    expect(pesan).toContain("TypeError");
    expect(pesan).toContain("7×");
    expect(pesan).toContain("error");
    expect(pesan).toContain("https://jejak-kinerja.sentry.io/issues/1/");
  });

  it("merangkum resource error (event error baru) dengan judul dan tautan", () => {
    const pesan = formatPesanSentry(
      {
        action: "created",
        data: {
          error: {
            event_id: "abc123def456",
            title: "Error: Uji ketiga",
            web_url: "https://sentry.io/e/4/",
            metadata: { type: "Error", value: "Uji ketiga" },
          },
        },
      },
      "error",
    );
    expect(pesan).toContain("🐞");
    expect(pesan).toContain("Uji ketiga");
    expect(pesan).toContain("https://sentry.io/e/4/");
  });

  it("merangkum event_alert dengan nama aturan dan tautan event", () => {
    const pesan = formatPesanSentry(
      {
        action: "triggered",
        data: {
          triggered_rule: "Error baru di produksi",
          event: { title: "Supabase timeout", web_url: "https://sentry.io/e/9/" },
        },
      },
      "event_alert",
    );
    expect(pesan).toContain("🚨");
    expect(pesan).toContain("Error baru di produksi");
    expect(pesan).toContain("Supabase timeout");
    expect(pesan).toContain("https://sentry.io/e/9/");
  });

  it("merangkum metric_alert (performance)", () => {
    const pesan = formatPesanSentry(
      {
        data: {
          metric_alert: {
            title: "p95 /log > 3 detik",
            description: "Transaction lambat",
            web_url: "https://sentry.io/alerts/3/",
          },
        },
      },
      "metric_alert",
    );
    expect(pesan).toContain("📈");
    expect(pesan).toContain("p95 /log > 3 detik");
    expect(pesan).toContain("https://sentry.io/alerts/3/");
  });

  it("mengabaikan resource tak dikenal dan payload kosong", () => {
    expect(formatPesanSentry({ data: {} }, "installation")).toBeNull();
    expect(formatPesanSentry({}, null)).toBeNull();
    expect(formatPesanSentry(null, "issue")).toBeNull();
  });

  it("memotong pesan sangat panjang agar aman untuk Telegram", () => {
    const panjang = "x".repeat(5000);
    const pesan = formatPesanSentry(
      { data: { issue: { title: panjang, web_url: "https://sentry.io/1/" } } },
      "issue",
    );
    expect(pesan?.length).toBeLessThanOrEqual(800);
    expect(pesan?.endsWith("…")).toBe(true);
  });
});
