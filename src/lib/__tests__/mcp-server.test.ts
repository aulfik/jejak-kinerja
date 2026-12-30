import { beforeEach, describe, expect, it, vi } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { SupabaseClient } from "@supabase/supabase-js";

vi.mock("server-only", () => ({}));

const mockAmbilRencanaAktif = vi.fn();
const mockPanggilTerstruktur = vi.fn();
const mockSiapkanKreditAtauTolak = vi.fn();

vi.mock("@/lib/data", () => ({
  ambilRencanaAktif: (...args: unknown[]) => mockAmbilRencanaAktif(...args),
}));
vi.mock("@/lib/ai/klien", () => ({
  GalatAI: class GalatAI extends Error {},
  panggilTerstruktur: (...args: unknown[]) => mockPanggilTerstruktur(...args),
}));
vi.mock("@/lib/kredit-server", () => ({
  siapkanKreditAtauTolak: (...args: unknown[]) => mockSiapkanKreditAtauTolak(...args),
}));
vi.mock("@/lib/kunci-ai-server", () => ({
  ambilKunciAiAktif: vi.fn(async () => null),
}));
vi.mock("@/lib/konteks-pengguna", () => ({
  konteksPengguna: vi.fn(async () => ({ teks: "" })),
  ambilIngatan: vi.fn(async () => []),
}));
vi.mock("@/lib/ai/skill", () => ({
  muatSkill: vi.fn(() => ({ nama: "log-harian", versi: "1.0", deskripsi: "d" })),
  soul: vi.fn(() => "soul"),
  systemSkill: vi.fn(() => "skill"),
}));
vi.mock("@/lib/webhook-server", () => ({
  picuWebhookPengguna: vi.fn(async () => undefined),
}));

import { buatServerMcp } from "@/lib/mcp-server";
import { resetRateLimitUntukUji } from "@/lib/rate-limit";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const RENCANA_ID = "22222222-2222-4222-8222-222222222222";
const RHK_ID = "33333333-3333-4333-8333-333333333333";
const RA_ID = "44444444-4444-4444-8444-444444444444";

function buatRantai(hasil: { data?: unknown; error?: unknown } = { data: [], error: null }) {
  const obj: Record<string, unknown> = {};
  const lanjut = () => obj;
  for (const m of ["select", "insert", "update", "upsert", "delete", "eq", "neq", "in", "order", "limit", "gte", "lte"]) {
    obj[m] = vi.fn(lanjut);
  }
  obj.single = vi.fn(async () => ({ data: Array.isArray(hasil.data) ? hasil.data[0] : hasil.data, error: hasil.error ?? null }));
  obj.maybeSingle = vi.fn(async () => ({ data: Array.isArray(hasil.data) ? (hasil.data[0] ?? null) : (hasil.data ?? null), error: hasil.error ?? null }));
  obj.then = (resolve: (v: unknown) => unknown) => Promise.resolve(hasil).then(resolve);
  return obj;
}

async function sambungkan(supabase: SupabaseClient, scope: "baca" | "tulis") {
  const server = buatServerMcp({ supabase, userId: USER_ID, scope, tokenNama: "uji" });
  const client = new Client({ name: "vitest-mcp-client", version: "1.0.0" });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  return {
    client,
    tutup: async () => {
      await Promise.all([client.close(), server.close()]);
    },
  };
}

describe("buatServerMcp — tool rencana aksi Tahap 4", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitUntukUji();
    mockSiapkanKreditAtauTolak.mockResolvedValue({ ok: true, kunciAktif: null });
    mockAmbilRencanaAktif.mockResolvedValue({
      id: RENCANA_ID,
      tahun: 2026,
      versi: 1,
      portal: "bkn",
      periode_evaluasi: "bulanan",
      pendekatan: "Kuantitatif",
      dokumen: { isKinerjaHarian: "1" },
      rhk: [
        {
          id: RHK_ID,
          code: "U-1",
          jenis: "Utama",
          short_title: "Layanan",
          title: "Terlaksananya layanan administrasi",
          indikator: ["Jumlah layanan"],
          indikator_terstruktur: [{ teks: "Jumlah layanan" }],
          target_deskripsi: "12 Laporan",
          default_satuan: "Laporan",
          link_bukti: null,
        },
      ],
    });
  });

  it("tools/list memuat tiga tool baru dan tetap memuat tool lama", async () => {
    const sb = { from: vi.fn(() => buatRantai()) } as unknown as SupabaseClient;
    const { client, tutup } = await sambungkan(sb, "tulis");
    try {
      const daftar = await client.listTools();
      const nama = daftar.tools.map((t) => t.name);
      expect(nama).toContain("ambil_rencana_aksi");
      expect(nama).toContain("susun_draf_rencana_aksi");
      expect(nama).toContain("simpan_rencana_aksi_terverifikasi");
      expect(nama).toContain("ambil_rencana_skp");
      expect(nama).toContain("ambil_realisasi");
      expect(nama).toContain("simpan_realisasi_terverifikasi");
    } finally {
      await tutup();
    }
  });

  it("ambil_rencana_aksi mengembalikan rencana aksi sesuai filter", async () => {
    const sb = {
      from: vi.fn((tabel: string) => {
        if (tabel === "rencana_aksi") {
          return buatRantai({
            data: [
              {
                id: RA_ID,
                rhk_id: RHK_ID,
                indikator_kunci: "ind-1",
                periode: "B07",
                tahun: 2026,
                urutan: 1,
                deskripsi: "Menyusun rekap Juli",
                target: "1 Laporan",
                is_trajectory: true,
                target_angka: 100,
                target_satuan: "%",
                eksternal_id: null,
                diinput_portal_at: null,
              },
            ],
          });
        }
        return buatRantai();
      }),
    } as unknown as SupabaseClient;

    const { client, tutup } = await sambungkan(sb, "baca");
    try {
      const res = await client.callTool({
        name: "ambil_rencana_aksi",
        arguments: { tahun: 2026, portal: "bkn", periode: "B07", rhkCode: "U-1" },
      });
      expect(res.isError).toBeFalsy();
      const structured = res.structuredContent as { total: number; rencanaAksi: Record<string, unknown>[] };
      expect(structured.total).toBe(1);
      expect(structured.rencanaAksi[0]).toMatchObject({
        rhkCode: "U-1",
        deskripsi: "Menyusun rekap Juli",
        isTrajectory: true,
        targetAngka: 100,
        targetSatuan: "%",
      });
    } finally {
      await tutup();
    }
  });

  it("simpan_rencana_aksi_terverifikasi menolak tanpa konfirmasiPengguna, menolak scope baca, dan menolak flag KH nonaktif", async () => {
    let flagAktif = true;
    const upsertSpy = vi.fn(() =>
      buatRantai({
        data: [
          {
            id: RA_ID,
            rhk_id: RHK_ID,
            indikator_kunci: "",
            periode: "B07",
            tahun: 2026,
            urutan: 1,
            deskripsi: "Rekap Juli",
            target: "100%",
            is_trajectory: true,
            target_angka: 100,
            target_satuan: "%",
            eksternal_id: null,
            diinput_portal_at: null,
            created_at: "2026-07-01T00:00:00Z",
            updated_at: "2026-07-01T00:00:00Z",
          },
        ],
      }),
    );

    const sb = {
      from: vi.fn((tabel: string) => {
        if (tabel === "rhk") {
          return buatRantai({
            data: {
              id: RHK_ID,
              rencana_skp: {
                status: "aktif",
                tahun: 2026,
                portal: "bkn",
                dokumen: flagAktif ? { isKinerjaHarian: "1" } : { isKinerjaHarian: "0" },
              },
            },
          });
        }
        if (tabel === "rencana_aksi") {
          const r = buatRantai({ data: [] });
          r.upsert = upsertSpy;
          return r;
        }
        return buatRantai();
      }),
    } as unknown as SupabaseClient;

    // 1. Scope baca ditolak
    const baca = await sambungkan(sb, "baca");
    try {
      const resBaca = await baca.client.callTool({
        name: "simpan_rencana_aksi_terverifikasi",
        arguments: {
          konfirmasiPengguna: true,
          ringkasanPersetujuan: "Disetujui pengguna",
          rhkCode: "U-1",
          periode: "B07",
          tahun: 2026,
          butir: [{ deskripsi: "Rekap Juli", target: "100%" }],
        },
      });
      expect(resBaca.isError).toBe(true);
    } finally {
      await baca.tutup();
    }

    // 2. Scope tulis
    const tulis = await sambungkan(sb, "tulis");
    try {
      // Tanpa konfirmasiPengguna: true ditolak validasi skema
      const tanpaKonf = await tulis.client.callTool({
        name: "simpan_rencana_aksi_terverifikasi",
        arguments: {
          konfirmasiPengguna: false,
          ringkasanPersetujuan: "Belum setuju",
          rhkCode: "U-1",
          periode: "B07",
          tahun: 2026,
          butir: [{ deskripsi: "Rekap Juli" }],
        },
      });
      expect(tanpaKonf.isError).toBe(true);

      // Flag KH nonaktif menolak field Progress Harian
      flagAktif = false;
      const khNonaktif = await tulis.client.callTool({
        name: "simpan_rencana_aksi_terverifikasi",
        arguments: {
          konfirmasiPengguna: true,
          ringkasanPersetujuan: "Disetujui pengguna",
          rhkCode: "U-1",
          periode: "B07",
          tahun: 2026,
          butir: [{ deskripsi: "Rekap Juli", isTrajectory: true, targetAngka: 100, targetSatuan: "%" }],
        },
      });
      expect(khNonaktif.isError).toBe(true);
      expect(upsertSpy).not.toHaveBeenCalled();

      // Flag KH aktif berhasil menyimpan
      flagAktif = true;
      const ok = await tulis.client.callTool({
        name: "simpan_rencana_aksi_terverifikasi",
        arguments: {
          konfirmasiPengguna: true,
          ringkasanPersetujuan: "Disetujui pengguna",
          rhkCode: "U-1",
          periode: "B07",
          tahun: 2026,
          butir: [{ deskripsi: "Rekap Juli", target: "100%", isTrajectory: true, targetAngka: 100, targetSatuan: "%" }],
        },
      });
      expect(ok.isError).toBeFalsy();
      expect((ok.structuredContent as { ok: boolean }).ok).toBe(true);
      expect(upsertSpy).toHaveBeenCalledTimes(1);
    } finally {
      await tulis.tutup();
    }
  });

  it("susun_draf_rencana_aksi menolak scope baca dan tidak menulis ke DB saat berhasil", async () => {
    const insertRaSpy = vi.fn();
    mockPanggilTerstruktur.mockResolvedValue({
      rhkCode: "U-1",
      butir: [{ indikatorKunci: "", deskripsi: "Draf aksi dari AI", target: "1 Laporan" }],
      peringatan: [],
    });
    const sb = {
      from: vi.fn((tabel: string) => {
        if (tabel === "rencana_aksi") {
          const r = buatRantai({ data: [] });
          r.insert = insertRaSpy;
          r.upsert = insertRaSpy;
          return r;
        }
        return buatRantai();
      }),
    } as unknown as SupabaseClient;

    const baca = await sambungkan(sb, "baca");
    try {
      const resBaca = await baca.client.callTool({
        name: "susun_draf_rencana_aksi",
        arguments: { rhkCode: "U-1", periode: "B07", tahun: 2026 },
      });
      expect(resBaca.isError).toBe(true);
    } finally {
      await baca.tutup();
    }

    const tulis = await sambungkan(sb, "tulis");
    try {
      const res = await tulis.client.callTool({
        name: "susun_draf_rencana_aksi",
        arguments: { rhkCode: "U-1", periode: "B07", tahun: 2026 },
      });
      expect(res.isError).toBeFalsy();
      const teks = (res.content as { type: string; text: string }[])[0].text;
      expect(teks).toContain("Draf aksi dari AI");
      expect(insertRaSpy).not.toHaveBeenCalled();
    } finally {
      await tulis.tutup();
    }
  });
});
