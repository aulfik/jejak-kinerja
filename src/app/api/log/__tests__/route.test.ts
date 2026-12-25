import { beforeEach, describe, expect, it, vi } from "vitest";

const { createClientMock } = vi.hoisted(() => ({
  createClientMock: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({ createClient: createClientMock }));
vi.mock("@/lib/webhook-server", () => ({ picuWebhookPengguna: vi.fn() }));
vi.mock("@/lib/rhk-log", () => ({ tentukanRhkLog: vi.fn() }));

import { POST as postLog } from "../route";
import { DELETE as deleteLog, PUT as putLog } from "../[id]/route";
import { DELETE as deleteIngatan } from "../../ingatan/[id]/route";
import { DELETE as deleteNonaktif } from "../../rhk/[id]/nonaktif/route";
import { tentukanRhkLog } from "@/lib/rhk-log";

describe("validasi tanggal, kuantitas, dan UUID (REAUDIT-22)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createClientMock.mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: { id: "u-1" } } }) },
      from: () => {
        throw new Error("Tidak boleh memanggil database untuk input tidak valid");
      },
    });
  });

  it("POST /api/log menolak tanggal mustahil 2026-02-30 dan kuantitas negatif", async () => {
    const resTgl = await postLog(
      new Request("https://jejakkinerja.id/api/log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tanggal: "2026-02-30",
          rhkId: null,
          namaAktivitas: "Rapat",
          deskripsi: "Rapat koordinasi kegiatan prodi.",
          kuantitas: 1,
          satuan: "Kegiatan",
          dokumenPendukung: [],
          isHoliday: false,
        }),
      }),
    );
    expect(resTgl.status).toBe(400);

    const resNeg = await postLog(
      new Request("https://jejakkinerja.id/api/log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tanggal: "2026-02-28",
          rhkId: null,
          namaAktivitas: "Rapat",
          deskripsi: "Rapat koordinasi kegiatan prodi.",
          kuantitas: -2,
          satuan: "Kegiatan",
          dokumenPendukung: [],
          isHoliday: false,
        }),
      }),
    );
    expect(resNeg.status).toBe(400);
  });

  it("DELETE/PUT param id non-UUID mengembalikan 400 tanpa menyentuh DB", async () => {
    const r1 = await deleteLog(new Request("https://jejakkinerja.id/api/log/bukan-uuid", { method: "DELETE" }), {
      params: Promise.resolve({ id: "bukan-uuid" }),
    });
    expect(r1.status).toBe(400);

    const r2 = await putLog(
      new Request("https://jejakkinerja.id/api/log/bukan-uuid", { method: "PUT", body: "{}" }),
      { params: Promise.resolve({ id: "bukan-uuid" }) },
    );
    expect(r2.status).toBe(400);

    const r3 = await deleteIngatan(
      new Request("https://jejakkinerja.id/api/ingatan/bukan-uuid", { method: "DELETE" }),
      { params: Promise.resolve({ id: "bukan-uuid" }) },
    );
    expect(r3.status).toBe(400);

    const r4 = await deleteNonaktif(
      new Request("https://jejakkinerja.id/api/rhk/bukan-uuid/nonaktif?periode=TW1", { method: "DELETE" }),
      { params: Promise.resolve({ id: "bukan-uuid" }) },
    );
    expect(r4.status).toBe(400);
  });

  it("PUT /api/log/[id] mereset indikator_teks ke null saat rhk_id berubah tanpa indikatorTeks baru", async () => {
    const logId = "11111111-1111-4111-8111-111111111111";
    const rhkLama = "22222222-2222-4222-8222-222222222222";
    const rhkBaru = "33333333-3333-4333-8333-333333333333";
    const updateMock = vi.fn(() => ({
      eq: vi.fn().mockResolvedValue({ error: null, count: 1 }),
    }));
    vi.mocked(tentukanRhkLog).mockResolvedValue({ ok: true, rhkId: rhkBaru, menunggu: false });
    createClientMock.mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: { id: "u-1" } } }) },
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: { id: logId, rhk_id: rhkLama } }),
          }),
        }),
        update: updateMock,
      }),
    });

    const res = await putLog(
      new Request(`https://jejakkinerja.id/api/log/${logId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tanggal: "2026-03-10",
          rhkId: rhkBaru,
          namaAktivitas: "Rapat",
          deskripsi: "Rapat koordinasi kegiatan prodi.",
          kuantitas: 1,
          satuan: "Kegiatan",
          dokumenPendukung: [],
          isHoliday: false,
        }),
      }),
      { params: Promise.resolve({ id: logId }) },
    );

    expect(res.status).toBe(200);
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({ rhk_id: rhkBaru, indikator_teks: null }),
      { count: "exact" },
    );
  });
});
