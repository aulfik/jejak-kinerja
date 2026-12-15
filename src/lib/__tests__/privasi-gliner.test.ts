import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  PENANDA_EMAIL,
  PENANDA_NIK,
  PENANDA_PII_UMUM,
  PENANDA_TELEPON,
} from "@/lib/privasi";
import {
  redaksiDenganGlinerOpsional,
  terapkanSpanRedaksi,
} from "@/lib/privasi-gliner";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("adapter GLiNER2-PII (opsional)", () => {
  it("terapkanSpanRedaksi menerapkan banyak span, menyelesaikan overlap, menghormati ambang, dan tidak menimpa penanda existing", () => {
    const teks = "Alamat Jl. Merdeka No. 10, NIK [NIK DIREDAKSI], email budi@kampus.ac.id, HP 08123456789.";
    const idxAlamat = teks.indexOf("Jl. Merdeka No. 10");
    const idxNikPenanda = teks.indexOf("[NIK DIREDAKSI]");
    const idxEmail = teks.indexOf("budi@kampus.ac.id");
    const idxHp = teks.indexOf("08123456789");

    const hasil = terapkanSpanRedaksi(
      teks,
      [
        { start: idxAlamat, end: idxAlamat + "Jl. Merdeka No. 10".length, label: "home_address", score: 0.91 },
        // Overlap dengan skor lebih rendah harus diabaikan
        { start: idxAlamat + 4, end: idxAlamat + 11, label: "home_address", score: 0.72 },
        // Menimpa penanda yang sudah diredaksi harus diabaikan
        { start: idxNikPenanda, end: idxNikPenanda + "[NIK DIREDAKSI]".length, label: "nik", score: 0.99 },
        // Di bawah ambang 0.65 harus diabaikan
        { start: idxHp, end: idxHp + "08123456789".length, label: "phone_number", score: 0.5 },
        { start: idxEmail, end: idxEmail + "budi@kampus.ac.id".length, label: "email", score: 0.88 },
      ],
      0.65,
    );

    expect(hasil.jumlahDiredaksi).toBe(2);
    expect(hasil.teks).toContain(PENANDA_PII_UMUM);
    expect(hasil.teks).toContain(PENANDA_NIK);
    expect(hasil.teks).toContain(PENANDA_EMAIL);
    expect(hasil.teks).not.toContain(PENANDA_TELEPON);
    expect(hasil.teks).toContain("08123456789");
  });

  it("melewati panggilan HTTP bila URL kosong atau tidak valid", async () => {
    const fetchMock = vi.fn();
    const hasil = await redaksiDenganGlinerOpsional("Teks uji", { url: "", fetchFn: fetchMock });
    expect(hasil).toEqual({ teks: "Teks uji", dipakai: false, jumlahDiredaksi: 0 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("memetakan respons sidecar GLiNER2-PII dan tetap fail-safe saat HTTP error atau timeout", async () => {
    const teks = "Alamat rumah: Jalan Veteran 12 Malang";
    const fetchSukses = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        entities: [
          {
            start: teks.indexOf("Jalan Veteran 12 Malang"),
            end: teks.length,
            label: "home_address",
            score: 0.85,
          },
        ],
      }),
    });

    const sukses = await redaksiDenganGlinerOpsional(teks, {
      url: "http://127.0.0.1:8081/extract",
      secret: "rahasia-sidecar",
      fetchFn: fetchSukses as unknown as typeof fetch,
    });
    expect(sukses.dipakai).toBe(true);
    expect(sukses.jumlahDiredaksi).toBe(1);
    expect(sukses.teks).toBe(`Alamat rumah: ${PENANDA_PII_UMUM}`);
    expect(fetchSukses.mock.calls[0][1].headers.Authorization).toBe("Bearer rahasia-sidecar");

    vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetchGagal = vi.fn().mockResolvedValueOnce({ ok: false, status: 500 });
    const fallbackHttp = await redaksiDenganGlinerOpsional(teks, {
      url: "http://127.0.0.1:8081/extract",
      fetchFn: fetchGagal as unknown as typeof fetch,
    });
    expect(fallbackHttp).toEqual({ teks, dipakai: false, jumlahDiredaksi: 0 });

    const fetchTimeout = vi.fn().mockRejectedValueOnce(new Error("Timeout"));
    const fallbackTimeout = await redaksiDenganGlinerOpsional(teks, {
      url: "http://127.0.0.1:8081/extract",
      fetchFn: fetchTimeout as unknown as typeof fetch,
    });
    expect(fallbackTimeout).toEqual({ teks, dipakai: false, jumlahDiredaksi: 0 });
  });
});
