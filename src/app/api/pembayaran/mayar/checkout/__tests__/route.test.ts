import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { createClientMock, buatInvoiceMayarMock, mayarAktifMock } = vi.hoisted(() => ({
  createClientMock: vi.fn(),
  buatInvoiceMayarMock: vi.fn(),
  mayarAktifMock: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({ createClient: createClientMock }));
vi.mock("@/lib/mayar", () => ({
  buatInvoiceMayar: buatInvoiceMayarMock,
  mayarCheckoutApiAktif: mayarAktifMock,
}));

import { POST } from "../route";
import { PAKET_KREDIT } from "@/lib/kredit";
import { resetRateLimitUntukUji } from "@/lib/rate-limit";

describe("POST /api/pembayaran/mayar/checkout (REAUDIT-18 & REAUDIT-17)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitUntukUji();
    mayarAktifMock.mockReturnValue(true);
    buatInvoiceMayarMock.mockResolvedValue({ link: "https://mayar.id/pay/inv-1" });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("membaca nama pembeli dari tabel profiles dengan filter kolom id", async () => {
    const fromMock = vi.fn().mockImplementation((tabel: string) => ({
      select: (kolom: string) => ({
        eq: (k: string, v: string) => ({
          maybeSingle: async () => {
            expect(tabel).toBe("profiles");
            expect(kolom).toBe("nama");
            expect(k).toBe("id");
            expect(v).toBe("u-checkout-1");
            return { data: { nama: "Dr. Budi Santoso" }, error: null };
          },
        }),
      }),
    }));
    createClientMock.mockResolvedValue({
      auth: {
        getUser: async () => ({
          data: { user: { id: "u-checkout-1", email: "budi@kampus.ac.id", user_metadata: {} } },
        }),
      },
      from: fromMock,
    });

    const req = new Request("https://jejakkinerja.id/api/pembayaran/mayar/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paket: PAKET_KREDIT[0].nama }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(buatInvoiceMayarMock).toHaveBeenCalledWith(
      expect.objectContaining({ nama: "Dr. Budi Santoso" }),
    );
  });

  it("mengembalikan 429 saat melebihi batas rate limit 5 permintaan/menit", async () => {
    createClientMock.mockResolvedValue({
      auth: {
        getUser: async () => ({
          data: { user: { id: "u-checkout-rl", email: "budi@kampus.ac.id", user_metadata: {} } },
        }),
      },
      from: () => ({
        select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { nama: "Budi" } }) }) }),
      }),
    });

    let terakhir: Response | null = null;
    for (let i = 0; i < 6; i++) {
      terakhir = await POST(
        new Request("https://jejakkinerja.id/api/pembayaran/mayar/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ paket: PAKET_KREDIT[0].nama }),
        }),
      );
    }
    expect(terakhir?.status).toBe(429);
    expect(terakhir?.headers.get("Retry-After")).toBeTruthy();
  });
});
