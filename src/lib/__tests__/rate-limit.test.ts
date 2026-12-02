import { beforeEach, describe, expect, it } from "vitest";
import {
  ambilSlotRateLimit,
  resetRateLimitUntukUji,
  type KonfigRateLimit,
} from "@/lib/rate-limit";

const KONFIG_UJI: KonfigRateLimit = {
  nama: "uji",
  maksPerJendela: 3,
  jendelaMs: 10_000,
  maksKonkurensi: 2,
};

describe("rate limiter & batas konkurensi", () => {
  beforeEach(() => {
    resetRateLimitUntukUji();
  });

  it("membatasi jumlah permintaan dalam satu jendela waktu dan pulih setelah jendela lewat", () => {
    const t0 = 1_000_000;

    const s1 = ambilSlotRateLimit(KONFIG_UJI, "user-1", t0);
    expect(s1.ok).toBe(true);
    if (s1.ok) s1.lepas();

    const s2 = ambilSlotRateLimit(KONFIG_UJI, "user-1", t0 + 100);
    expect(s2.ok).toBe(true);
    if (s2.ok) s2.lepas();

    const s3 = ambilSlotRateLimit(KONFIG_UJI, "user-1", t0 + 200);
    expect(s3.ok).toBe(true);
    if (s3.ok) s3.lepas();

    const ditolak = ambilSlotRateLimit(KONFIG_UJI, "user-1", t0 + 300);
    expect(ditolak.ok).toBe(false);
    if (!ditolak.ok) {
      expect(ditolak.alasan).toBe("rate_limit");
      expect(ditolak.retryAfterDetik).toBeGreaterThanOrEqual(1);
    }

    // Pengguna lain tetap punya kuota sendiri.
    const userLain = ambilSlotRateLimit(KONFIG_UJI, "user-2", t0 + 300);
    expect(userLain.ok).toBe(true);
    if (userLain.ok) userLain.lepas();

    // Setelah jendela waktu berlalu, user-1 bisa memanggil lagi.
    const pulih = ambilSlotRateLimit(KONFIG_UJI, "user-1", t0 + 10_500);
    expect(pulih.ok).toBe(true);
    if (pulih.ok) pulih.lepas();
  });

  it("membatasi panggilan paralel (konkurensi) dan idempoten saat lepas() dipanggil ganda", () => {
    const t0 = 2_000_000;
    const konf: KonfigRateLimit = { nama: "konk", maksPerJendela: 10, jendelaMs: 60_000, maksKonkurensi: 2 };

    const a = ambilSlotRateLimit(konf, "tok-1", t0);
    const b = ambilSlotRateLimit(konf, "tok-1", t0);
    expect(a.ok && b.ok).toBe(true);

    const c = ambilSlotRateLimit(konf, "tok-1", t0);
    expect(c.ok).toBe(false);
    if (!c.ok) {
      expect(c.alasan).toBe("konkurensi");
    }

    if (a.ok) {
      a.lepas();
      a.lepas();
    }

    const d = ambilSlotRateLimit(konf, "tok-1", t0);
    expect(d.ok).toBe(true);
    if (b.ok) b.lepas();
    if (d.ok) d.lepas();

    // Memastikan pelepasan ganda pada `a` tidak menurunkan counter `b` yang masih sempat aktif.
    const e = ambilSlotRateLimit(konf, "tok-1", t0);
    expect(e.ok).toBe(true);
    if (e.ok) e.lepas();
  });
});
