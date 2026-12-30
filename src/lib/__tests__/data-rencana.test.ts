import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/sesi-server", () => ({ serverSupabase: vi.fn() }));

import { ambilRencanaAktif } from "../data";

const ID_OSDM = "11111111-1111-4111-8111-111111111111";
const ID_BKN = "22222222-2222-4222-8222-222222222222";

function buatSupabaseMock(rows: Record<string, unknown>[], portalBawaan: string | null = null) {
  return {
    from: (tabel: string) => {
      if (tabel === "profiles") {
        const qp: Record<string, unknown> = {
          select: () => qp,
          eq: () => qp,
          limit: async () => ({ data: [{ portal_bawaan: portalBawaan }], error: null }),
        };
        return qp;
      }
      if (tabel === "rencana_skp") {
        let hasil = [...rows];
        const q: Record<string, unknown> = {
          select: () => q,
          eq: (kol: string, val: unknown) => {
            if (kol === "id") hasil = hasil.filter((r) => r.id === val);
            if (kol === "tahun") hasil = hasil.filter((r) => r.tahun === val);
            if (kol === "portal") hasil = hasil.filter((r) => r.portal === val);
            if (kol === "status") hasil = hasil.filter((r) => r.status === val || r.status === undefined);
            return q;
          },
          order: (kol: string, opts?: { ascending?: boolean }) => {
            if (kol === "tahun") {
              hasil.sort((a, b) => (opts?.ascending ? Number(a.tahun) - Number(b.tahun) : Number(b.tahun) - Number(a.tahun)));
            }
            if (kol === "created_at") {
              hasil.sort((a, b) => {
                const cmp = String(a.created_at ?? "").localeCompare(String(b.created_at ?? ""));
                return opts?.ascending ? cmp : -cmp;
              });
            }
            return q;
          },
          limit: async (n: number) => ({ data: hasil.slice(0, n), error: null }),
        };
        return q;
      }
      throw new Error(`Tabel tak terduga: ${tabel}`);
    },
  } as unknown as SupabaseClient;
}

describe("ambilRencanaAktif (prioritas deterministik multi-SKP)", () => {
  const kandidat = [
    {
      id: ID_OSDM,
      tahun: 2026,
      versi: 1,
      portal: "osdm",
      periode_evaluasi: "triwulanan",
      periode: "Jan - Des 2026",
      created_at: "2026-01-01T00:00:00Z",
      rhk: [],
    },
    {
      id: ID_BKN,
      tahun: 2026,
      versi: 1,
      portal: "bkn",
      periode_evaluasi: "bulanan",
      periode: "Jul - Des 2026",
      created_at: "2026-07-01T00:00:00Z",
      rhk: [],
    },
  ];

  it("mengembalikan null untuk rencanaId bukan UUID tanpa memanggil query DB", async () => {
    const fromMock = vi.fn();
    const sb = {
      from: () => {
        const q: Record<string, unknown> = {
          select: () => q,
          eq: () => q,
          order: () => q,
        };
        fromMock();
        return q;
      },
    } as unknown as SupabaseClient;
    const hasil = await ambilRencanaAktif(sb, 2026, undefined, { rencanaId: "bukan-uuid" });
    expect(hasil).toBeNull();
  });

  it("memprioritaskan rencanaId, lalu portal eksplisit, lalu profiles.portal_bawaan, lalu created_at desc", async () => {
    const sbOsdm = buatSupabaseMock(kandidat, "osdm");
    expect((await ambilRencanaAktif(sbOsdm, 2026, undefined, { rencanaId: ID_BKN }))?.id).toBe(ID_BKN);
    expect((await ambilRencanaAktif(sbOsdm, 2026, undefined, { portal: "bkn" }))?.id).toBe(ID_BKN);
    expect((await ambilRencanaAktif(sbOsdm, 2026))?.id).toBe(ID_OSDM);

    const sbBkn = buatSupabaseMock(kandidat, "bkn");
    expect((await ambilRencanaAktif(sbBkn, 2026))?.id).toBe(ID_BKN);

    const sbNull = buatSupabaseMock(
      kandidat.map((r) => ({ ...r, portal: "bkn", id: r.id === ID_OSDM ? ID_OSDM : ID_BKN })),
      null,
    );
    expect((await ambilRencanaAktif(sbNull, 2026))?.id).toBe(ID_BKN);
  });
});
