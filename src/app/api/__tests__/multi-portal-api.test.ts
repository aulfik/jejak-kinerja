import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetRateLimitUntukUji } from "@/lib/rate-limit";

vi.mock("server-only", () => ({}));

const USER_ID = "11111111-1111-4111-8111-111111111111";
const RHK_ID = "22222222-2222-4222-8222-222222222222";
const RENCANA_ID = "33333333-3333-4333-8333-333333333333";
const ITEM_ID = "44444444-4444-4444-8444-444444444444";

const mockCreateClient = vi.fn();
const mockAutentikasiEkstensi = vi.fn();
const mockAmbilRencanaAktif = vi.fn();
const mockKonteksTahun = vi.fn();
const mockSiapkanKreditAtauTolak = vi.fn();
const mockPanggilTerstruktur = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: () => mockCreateClient(),
}));
vi.mock("@/lib/ekstensi", () => ({
  autentikasiEkstensi: (req: Request) => mockAutentikasiEkstensi(req),
}));
vi.mock("@/lib/data", () => ({
  ambilRencanaAktif: (...args: unknown[]) => mockAmbilRencanaAktif(...args),
}));
vi.mock("@/lib/tahun-server", () => ({
  konteksTahun: () => mockKonteksTahun(),
}));
vi.mock("@/lib/kredit-server", () => ({
  siapkanKreditAtauTolak: (...args: unknown[]) => mockSiapkanKreditAtauTolak(...args),
  lepasKreditTahan: vi.fn(async () => undefined),
}));
vi.mock("@/lib/ai/klien", () => ({
  GalatAI: class GalatAI extends Error {},
  GalatDibatalkan: class GalatDibatalkan extends Error {},
  panggilTerstruktur: (...args: unknown[]) => mockPanggilTerstruktur(...args),
}));
vi.mock("@/lib/webhook-server", () => ({
  picuWebhookPengguna: vi.fn(async () => undefined),
}));
vi.mock("@/lib/realisasi-konteks", () => ({
  siapkanKonteksRealisasi: vi.fn(async () => ({
    jenis: "model",
    konteks: "<portal>bkn</portal>",
    jumlahLog: 2,
    alasanNonaktif: null,
    tautanSah: ["https://drive.google.com/file/d/sah"],
  })),
}));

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

describe("API Multi-Portal Tahap 2", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitUntukUji();
    mockKonteksTahun.mockResolvedValue({ tahun: 2026, rencanaId: RENCANA_ID, hariIni: "2026-12-30" });
    mockSiapkanKreditAtauTolak.mockResolvedValue({ ok: true, kunciAktif: null });
  });

  it("PATCH /api/pengguna/profil menerima portal_bawaan valid dan menolak nilai tidak dikenal", async () => {
    const supabase = {
      auth: { getUser: async () => ({ data: { user: { id: USER_ID } } }) },
      from: vi.fn(() => buatRantai({ data: { nama: null, nip: null, jabatan: null, unit_kerja: null, instansi: null, portal_bawaan: "bkn" } })),
    };
    mockCreateClient.mockResolvedValue(supabase);
    const { PATCH } = await import("@/app/api/pengguna/profil/route");

    const okRes = await PATCH(
      new Request("http://localhost/api/pengguna/profil", {
        method: "PATCH",
        body: JSON.stringify({ portal_bawaan: "bkn" }),
      }),
    );
    expect(okRes.status).toBe(200);
    const okJson = await okRes.json();
    expect(okJson.profil.portal_bawaan).toBe("bkn");

    const badRes = await PATCH(
      new Request("http://localhost/api/pengguna/profil", {
        method: "PATCH",
        body: JSON.stringify({ portal_bawaan: "tidak-valid" }),
      }),
    );
    expect(badRes.status).toBe(400);
  });

  it("CRUD /api/rencana-aksi memvalidasi 401, panjang deskripsi 255, POST, GET, PATCH, DELETE", async () => {
    const { GET, POST, PATCH, DELETE } = await import("@/app/api/rencana-aksi/route");

    // 401 saat belum login
    mockCreateClient.mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: null } }) },
      from: vi.fn(),
    });
    expect((await GET(new Request("http://localhost/api/rencana-aksi"))).status).toBe(401);

    const rowRa = {
      id: ITEM_ID,
      rhk_id: RHK_ID,
      indikator_kunci: "ind-1",
      periode: "B07",
      tahun: 2026,
      urutan: 1,
      deskripsi: "Menyusun laporan Juli",
      target: "1 Laporan",
      eksternal_id: null,
      diinput_portal_at: null,
      created_at: "2026-07-01T00:00:00Z",
      updated_at: "2026-07-01T00:00:00Z",
    };

    const supabase = {
      auth: { getUser: async () => ({ data: { user: { id: USER_ID } } }) },
      from: vi.fn((tabel: string) => {
        if (tabel === "rhk") {
          return buatRantai({ data: { id: RHK_ID, rencana_skp: { status: "aktif", tahun: 2026, portal: "bkn" } } });
        }
        return buatRantai({ data: [rowRa] });
      }),
    };
    mockCreateClient.mockResolvedValue(supabase);

    const bad = await POST(
      new Request("http://localhost/api/rencana-aksi", {
        method: "POST",
        body: JSON.stringify({
          rhkId: RHK_ID,
          periode: "B07",
          tahun: 2026,
          deskripsi: "x".repeat(256),
        }),
      }),
    );
    expect(bad.status).toBe(400);

    const postOk = await POST(
      new Request("http://localhost/api/rencana-aksi", {
        method: "POST",
        body: JSON.stringify({
          rhkId: RHK_ID,
          indikatorKunci: "ind-1",
          periode: "B07",
          tahun: 2026,
          deskripsi: "Menyusun laporan Juli",
          target: "1 Laporan",
        }),
      }),
    );
    expect(postOk.status).toBe(200);
    expect((await postOk.json()).id).toBe(ITEM_ID);

    const getOk = await GET(new Request(`http://localhost/api/rencana-aksi?rhkId=${RHK_ID}&periode=B07&tahun=2026`));
    expect(getOk.status).toBe(200);
    expect((await getOk.json()).items).toHaveLength(1);

    const patchOk = await PATCH(
      new Request("http://localhost/api/rencana-aksi", {
        method: "PATCH",
        body: JSON.stringify({ id: ITEM_ID, target: "2 Laporan" }),
      }),
    );
    expect(patchOk.status).toBe(200);

    const delOk = await DELETE(new Request(`http://localhost/api/rencana-aksi?id=${ITEM_ID}`, { method: "DELETE" }));
    expect(delOk.status).toBe(200);
    expect((await delOk.json()).ok).toBe(true);
  });

  it("CRUD /api/bukti-dukung menormalisasi URL tanpa skema dan menolak URL tidak valid", async () => {
    const { POST, DELETE } = await import("@/app/api/bukti-dukung/route");
    let capturedInsert: Record<string, unknown> | null = null;
    const supabase = {
      auth: { getUser: async () => ({ data: { user: { id: USER_ID } } }) },
      from: vi.fn((tabel: string) => {
        if (tabel === "rhk") {
          return buatRantai({ data: { id: RHK_ID, rencana_skp: { status: "aktif", tahun: 2026, portal: "bkn" } } });
        }
        const r = buatRantai({
          data: {
            id: ITEM_ID,
            rhk_id: RHK_ID,
            indikator_kunci: "ind-1",
            periode: "B07",
            tahun: 2026,
            nama: "Laporan Juli",
            url: "https://drive.google.com/file/d/abc",
          },
        });
        const origInsert = r.insert as (v: Record<string, unknown>) => unknown;
        r.insert = vi.fn((v: Record<string, unknown>) => {
          capturedInsert = v;
          return origInsert(v);
        });
        return r;
      }),
    };
    mockCreateClient.mockResolvedValue(supabase);

    const bad = await POST(
      new Request("http://localhost/api/bukti-dukung", {
        method: "POST",
        body: JSON.stringify({
          rhkId: RHK_ID,
          periode: "B07",
          tahun: 2026,
          nama: "Skrip",
          url: "javascript:alert(1)",
        }),
      }),
    );
    expect(bad.status).toBe(400);

    const ok = await POST(
      new Request("http://localhost/api/bukti-dukung", {
        method: "POST",
        body: JSON.stringify({
          rhkId: RHK_ID,
          indikatorKunci: "ind-1",
          periode: "B07",
          tahun: 2026,
          nama: "Laporan Juli",
          url: "drive.google.com/file/d/abc",
        }),
      }),
    );
    expect(ok.status).toBe(200);
    expect(capturedInsert).toMatchObject({ url: "https://drive.google.com/file/d/abc" });

    const del = await DELETE(new Request(`http://localhost/api/bukti-dukung?id=${ITEM_ID}`, { method: "DELETE" }));
    expect(del.status).toBe(200);
  });

  it("POST /api/realisasi/simpan mode BKN mendukung B07 + indikatorKunci dan menolak > 45 karakter", async () => {
    const { POST } = await import("@/app/api/realisasi/simpan/route");
    const supabase = {
      auth: { getUser: async () => ({ data: { user: { id: USER_ID } } }) },
      from: vi.fn((tabel: string) => {
        if (tabel === "rhk") {
          return buatRantai({ data: { id: RHK_ID, rencana_skp: { status: "aktif", tahun: 2026, portal: "bkn" } } });
        }
        return buatRantai({ data: null, error: null });
      }),
    };
    mockCreateClient.mockResolvedValue(supabase);

    const terlaluPanjang = await POST(
      new Request("http://localhost/api/realisasi/simpan", {
        method: "POST",
        body: JSON.stringify({
          rhkId: RHK_ID,
          indikatorKunci: "ind-1",
          periode: "B07",
          tahun: 2026,
          teks: "a".repeat(46),
          sumberData: "SIMPEG",
        }),
      }),
    );
    expect(terlaluPanjang.status).toBe(400);

    const ok = await POST(
      new Request("http://localhost/api/realisasi/simpan", {
        method: "POST",
        body: JSON.stringify({
          rhkId: RHK_ID,
          indikatorKunci: "ind-1",
          periode: "B07",
          tahun: 2026,
          teks: "14 laporan bulanan",
          sumberData: "SIMPEG",
        }),
      }),
    );
    expect(ok.status).toBe(200);
  });

  it("POST /api/realisasi mode BKN membuang URL halusinasi dan mengembalikan validasi", async () => {
    const { POST } = await import("@/app/api/realisasi/route");
    mockCreateClient.mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: { id: USER_ID } } }) },
      from: vi.fn(() => buatRantai({ data: { folder_drive_utama: null } })),
    });
    mockAmbilRencanaAktif.mockResolvedValue({
      id: RENCANA_ID,
      tahun: 2026,
      portal: "bkn",
      rhk: [{ id: RHK_ID, code: "U-1", jenis: "Utama", title: "RHK BKN", short_title: "RHK BKN", indikator: [] }],
    });
    mockPanggilTerstruktur.mockResolvedValue({
      rhkCode: "U-1",
      indikatorKunci: "ind-1",
      realisasi: "2 laporan bulanan",
      sumberData: "Laporan SIMPEG",
      kandidatBuktiDukung: [
        { nama: "Sah", url: "https://drive.google.com/file/d/sah", logId: null },
        { nama: "Palsu", url: "https://drive.google.com/file/d/palsu", logId: null },
      ],
      kondisi: "terisi",
      jejak: "2 log",
      peringatan: [],
      kekurangan: [],
    });

    const res = await POST(
      new Request("http://localhost/api/realisasi", {
        method: "POST",
        body: JSON.stringify({ periode: "B07", tahun: 2026, rencanaId: RENCANA_ID, rhkCode: "U-1", indikatorKunci: "ind-1" }),
      }),
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.portal).toBe("bkn");
    expect(json.item.kandidatBuktiDukung).toHaveLength(1);
    expect(json.validasi.tautanDibuang).toEqual(["https://drive.google.com/file/d/palsu"]);
  });

  it("POST /api/ekstensi/tandai mendukung legacy logId dan entitas baru", async () => {
    const { POST } = await import("@/app/api/ekstensi/tandai/route");
    const tabelDipakai: string[] = [];
    mockAutentikasiEkstensi.mockResolvedValue({
      ok: true,
      user: { id: USER_ID, email: "u@example.com" },
      supabase: {
        from: vi.fn((t: string) => {
          tabelDipakai.push(t);
          return buatRantai({ data: { id: ITEM_ID, diinput_portal_at: "2026-12-30T00:00:00Z" } });
        }),
      },
    });

    const rLegacy = await POST(
      new Request("http://localhost/api/ekstensi/tandai", {
        method: "POST",
        body: JSON.stringify({ logId: ITEM_ID, sudah: true }),
      }),
    );
    expect(rLegacy.status).toBe(200);

    const rRa = await POST(
      new Request("http://localhost/api/ekstensi/tandai", {
        method: "POST",
        body: JSON.stringify({ jenis: "rencana_aksi", id: ITEM_ID, sudah: true }),
      }),
    );
    expect(rRa.status).toBe(200);

    const rBd = await POST(
      new Request("http://localhost/api/ekstensi/tandai", {
        method: "POST",
        body: JSON.stringify({ jenis: "bukti_dukung", id: ITEM_ID, sudah: false }),
      }),
    );
    expect(rBd.status).toBe(200);
    expect(tabelDipakai).toEqual(["logs", "rencana_aksi", "bukti_dukung"]);
  });

  it("GET /api/ekstensi/data mengembalikan daftarRencana, rencanaAksi, buktiDukung, dan sumberData", async () => {
    const { GET } = await import("@/app/api/ekstensi/data/route");
    mockAutentikasiEkstensi.mockResolvedValue({
      ok: true,
      user: { id: USER_ID, email: "u@example.com" },
      saldo: 100,
      supabase: {
        from: vi.fn((t: string) => {
          if (t === "rencana_skp") {
            return buatRantai({
              data: [{ id: RENCANA_ID, tahun: 2026, portal: "bkn", eksternal_id: "ext-skp", label_periode: "Jul-Des 2026", created_at: "2026-07-01T00:00:00Z", dokumen: {} }],
            });
          }
          if (t === "rhk") {
            return buatRantai({
              data: [{ id: RHK_ID, code: "U-1", jenis: "Utama", title: "RHK", short_title: "RHK", penugasan_dari: [], indikator: [], indikator_terstruktur: [], target_deskripsi: "", link_bukti: null }],
            });
          }
          if (t === "realisasi") {
            return buatRantai({
              data: [{ id: ITEM_ID, rhk_id: RHK_ID, indikator_kunci: "ind-1", teks: "14 dok", sumber_data: "SIMPEG", umpan_balik_atasan: null, diinput_portal_at: null }],
            });
          }
          if (t === "rencana_aksi") {
            return buatRantai({
              data: [{ id: ITEM_ID, rhk_id: RHK_ID, indikator_kunci: "ind-1", periode: "B07", tahun: 2026, urutan: 1, deskripsi: "Aksi 1", target: "1 Dok", eksternal_id: "ra-1", diinput_portal_at: null }],
            });
          }
          if (t === "bukti_dukung") {
            return buatRantai({
              data: [{ id: ITEM_ID, rhk_id: RHK_ID, indikator_kunci: "ind-1", periode: "B07", tahun: 2026, nama: "Bukti 1", url: "https://example.com/1", log_id: null, eksternal_id: "bd-1", diinput_portal_at: null }],
            });
          }
          return buatRantai({ data: [] });
        }),
      },
    });

    const res = await GET(new Request(`http://localhost/api/ekstensi/data?rencanaId=${RENCANA_ID}&periode=B07`));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.daftarRencana).toHaveLength(1);
    expect(json.rencanaAksi).toHaveLength(1);
    expect(json.buktiDukung).toHaveLength(1);
    expect(json.realisasi[0]).toMatchObject({ indikatorKunci: "ind-1", sumberData: "SIMPEG" });
  });

  it("POST /api/ekstensi/impor/rencana-aksi dan bukti-dukung melakukan deduplikasi eksternal_id", async () => {
    const { POST: imporRa } = await import("@/app/api/ekstensi/impor/rencana-aksi/route");
    const { POST: imporBd } = await import("@/app/api/ekstensi/impor/bukti-dukung/route");

    mockAutentikasiEkstensi.mockResolvedValue({
      ok: true,
      user: { id: USER_ID, email: "u@example.com" },
      supabase: {
        from: vi.fn((t: string) => {
          if (t === "rhk") return buatRantai({ data: [{ id: RHK_ID, rencana_skp: { tahun: 2026, status: "aktif" } }] });
          if (t === "rencana_aksi") return buatRantai({ data: [{ id: ITEM_ID, eksternal_id: "ra-eks-1", rhk_id: RHK_ID, indikator_kunci: "ind-1", urutan: 1 }] });
          if (t === "bukti_dukung") return buatRantai({ data: [{ id: ITEM_ID, eksternal_id: "bd-eks-1", rhk_id: RHK_ID, indikator_kunci: "ind-1", url: "https://example.com/1" }] });
          return buatRantai({ data: [] });
        }),
      },
    });

    const resRa = await imporRa(
      new Request("http://localhost/api/ekstensi/impor/rencana-aksi", {
        method: "POST",
        body: JSON.stringify({
          tahun: 2026,
          periode: "B07",
          items: [{ rhkId: RHK_ID, indikatorKunci: "ind-1", deskripsi: "Aksi sinkron", target: "1 Dok", eksternalId: "ra-eks-1" }],
        }),
      }),
    );
    expect(resRa.status).toBe(200);
    expect(await resRa.json()).toMatchObject({ tersimpan: 1, diperbarui: 1, ditambahkan: 0 });

    const resBd = await imporBd(
      new Request("http://localhost/api/ekstensi/impor/bukti-dukung", {
        method: "POST",
        body: JSON.stringify({
          tahun: 2026,
          periode: "B07",
          items: [{ rhkId: RHK_ID, indikatorKunci: "ind-1", nama: "Bukti sinkron", url: "example.com/1", eksternalId: "bd-eks-1" }],
        }),
      }),
    );
    expect(resBd.status).toBe(200);
    expect(await resBd.json()).toMatchObject({ tersimpan: 1, diperbarui: 1, ditambahkan: 0 });
  });

  it("POST dan PATCH /api/rencana-aksi memvalidasi kolom Progress Harian berdasarkan flag isKinerjaHarian", async () => {
    const { POST, PATCH } = await import("@/app/api/rencana-aksi/route");
    let flagAktif = true;
    const rowRa = {
      id: ITEM_ID,
      rhk_id: RHK_ID,
      indikator_kunci: "ind-1",
      periode: "B07",
      tahun: 2026,
      urutan: 1,
      deskripsi: "Aksi KH",
      target: "100%",
      is_trajectory: true,
      target_angka: 100,
      target_satuan: "%",
      eksternal_id: null,
      diinput_portal_at: null,
      created_at: "2026-07-01T00:00:00Z",
      updated_at: "2026-07-01T00:00:00Z",
    };
    const supabase = {
      auth: { getUser: async () => ({ data: { user: { id: USER_ID } } }) },
      from: vi.fn((t: string) => {
        if (t === "rhk") {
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
        return buatRantai({ data: rowRa });
      }),
    };
    mockCreateClient.mockResolvedValue(supabase);

    const okPost = await POST(
      new Request("http://localhost/api/rencana-aksi", {
        method: "POST",
        body: JSON.stringify({
          rhkId: RHK_ID,
          periode: "B07",
          tahun: 2026,
          deskripsi: "Aksi KH",
          target: "100%",
          isTrajectory: true,
          targetAngka: 100,
          targetSatuan: "%",
        }),
      }),
    );
    expect(okPost.status).toBe(200);
    expect((await okPost.json()).item).toMatchObject({
      isTrajectory: true,
      targetAngka: 100,
      targetSatuan: "%",
    });

    const badSatuan = await POST(
      new Request("http://localhost/api/rencana-aksi", {
        method: "POST",
        body: JSON.stringify({
          rhkId: RHK_ID,
          periode: "B07",
          tahun: 2026,
          deskripsi: "Aksi KH",
          targetSatuan: "x".repeat(26),
        }),
      }),
    );
    expect(badSatuan.status).toBe(400);

    const badNegatif = await POST(
      new Request("http://localhost/api/rencana-aksi", {
        method: "POST",
        body: JSON.stringify({
          rhkId: RHK_ID,
          periode: "B07",
          tahun: 2026,
          deskripsi: "Aksi KH",
          targetAngka: -5,
        }),
      }),
    );
    expect(badNegatif.status).toBe(400);

    const okPatch = await PATCH(
      new Request("http://localhost/api/rencana-aksi", {
        method: "PATCH",
        body: JSON.stringify({
          id: ITEM_ID,
          isTrajectory: null,
          targetAngka: null,
          targetSatuan: null,
        }),
      }),
    );
    expect(okPatch.status).toBe(200);

    flagAktif = false;
    const tolakPost = await POST(
      new Request("http://localhost/api/rencana-aksi", {
        method: "POST",
        body: JSON.stringify({
          rhkId: RHK_ID,
          periode: "B07",
          tahun: 2026,
          deskripsi: "Aksi KH",
          isTrajectory: true,
        }),
      }),
    );
    expect(tolakPost.status).toBe(400);

    const tolakPatch = await PATCH(
      new Request("http://localhost/api/rencana-aksi", {
        method: "PATCH",
        body: JSON.stringify({ id: ITEM_ID, targetAngka: 10 }),
      }),
    );
    expect(tolakPatch.status).toBe(400);
  });

  it("GET /api/ekstensi/data mengembalikan isKinerjaHarian dan kolom trajectory rencanaAksi", async () => {
    const { GET } = await import("@/app/api/ekstensi/data/route");
    mockAutentikasiEkstensi.mockResolvedValue({
      ok: true,
      user: { id: USER_ID, email: "u@example.com" },
      saldo: 100,
      supabase: {
        from: vi.fn((t: string) => {
          if (t === "rencana_skp") {
            return buatRantai({
              data: [
                {
                  id: RENCANA_ID,
                  tahun: 2026,
                  portal: "bkn",
                  created_at: "2026-07-01T00:00:00Z",
                  dokumen: { isKinerjaHarian: "1" },
                },
              ],
            });
          }
          if (t === "rhk") {
            return buatRantai({
              data: [
                {
                  id: RHK_ID,
                  code: "U-1",
                  jenis: "Utama",
                  title: "RHK",
                  short_title: "RHK",
                  penugasan_dari: [],
                  indikator: [],
                  indikator_terstruktur: [],
                  target_deskripsi: "",
                  link_bukti: null,
                },
              ],
            });
          }
          if (t === "rencana_aksi") {
            return buatRantai({
              data: [
                {
                  id: ITEM_ID,
                  rhk_id: RHK_ID,
                  indikator_kunci: "ind-1",
                  periode: "B07",
                  tahun: 2026,
                  urutan: 1,
                  deskripsi: "Aksi 1",
                  target: "100%",
                  is_trajectory: true,
                  target_angka: 100,
                  target_satuan: "%",
                  eksternal_id: null,
                  diinput_portal_at: null,
                },
              ],
            });
          }
          return buatRantai({ data: [] });
        }),
      },
    });

    const res = await GET(new Request(`http://localhost/api/ekstensi/data?rencanaId=${RENCANA_ID}&periode=B07`));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.isKinerjaHarian).toBe(true);
    expect(json.dokumen.isKinerjaHarian).toBe("1");
    expect(json.rencanaAksi[0]).toMatchObject({
      isTrajectory: true,
      targetAngka: 100,
      targetSatuan: "%",
    });
  });

  it("POST /api/ekstensi/impor/rhk menyimpan isKinerjaHarian ke dokumen dan menolak nilai tidak valid", async () => {
    const { POST } = await import("@/app/api/ekstensi/impor/rhk/route");
    let capturedUpdate: Record<string, unknown> | null = null;
    mockAutentikasiEkstensi.mockResolvedValue({
      ok: true,
      user: { id: USER_ID, email: "u@example.com" },
      supabase: {
        from: vi.fn((t: string) => {
          if (t === "rencana_skp") {
            const r = buatRantai({ data: [{ id: RENCANA_ID, dokumen: { pendekatan: "Kuantitatif" } }] });
            const origUpdate = r.update as (v: Record<string, unknown>) => unknown;
            r.update = vi.fn((v: Record<string, unknown>) => {
              capturedUpdate = v;
              return origUpdate(v);
            });
            return r;
          }
          return buatRantai({ data: [] });
        }),
      },
    });

    const bad = await POST(
      new Request("http://localhost/api/ekstensi/impor/rhk", {
        method: "POST",
        body: JSON.stringify({ tahun: 2026, portal: "bkn", mode: "sinkron", isKinerjaHarian: "mungkin", rhk: [] }),
      }),
    );
    expect(bad.status).toBe(400);

    const ok = await POST(
      new Request("http://localhost/api/ekstensi/impor/rhk", {
        method: "POST",
        body: JSON.stringify({
          tahun: 2026,
          portal: "bkn",
          rencanaId: RENCANA_ID,
          mode: "sinkron",
          pendekatan: "Kuantitatif",
          isKinerjaHarian: true,
          rhk: [],
        }),
      }),
    );
    expect(ok.status).toBe(200);
    expect((capturedUpdate as { dokumen?: Record<string, unknown> } | null)?.dokumen).toMatchObject({
      pendekatan: "Kuantitatif",
      isKinerjaHarian: "1",
    });
  });

  it("PATCH /api/rencana/kinerja-harian menangani 401, 404, 400 non-BKN, dan 200 BKN", async () => {
    const { PATCH } = await import("@/app/api/rencana/kinerja-harian/route");

    mockCreateClient.mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: null } }) },
      from: vi.fn(),
    });
    expect(
      (
        await PATCH(
          new Request("http://localhost/api/rencana/kinerja-harian", {
            method: "PATCH",
            body: JSON.stringify({ rencanaId: RENCANA_ID, aktif: true }),
          }),
        )
      ).status,
    ).toBe(401);

    mockCreateClient.mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: { id: USER_ID } } }) },
      from: vi.fn(() => buatRantai({ data: null })),
    });
    expect(
      (
        await PATCH(
          new Request("http://localhost/api/rencana/kinerja-harian", {
            method: "PATCH",
            body: JSON.stringify({ rencanaId: RENCANA_ID, aktif: true }),
          }),
        )
      ).status,
    ).toBe(404);

    mockCreateClient.mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: { id: USER_ID } } }) },
      from: vi.fn(() => buatRantai({ data: { id: RENCANA_ID, portal: "osdm", dokumen: {} } })),
    });
    expect(
      (
        await PATCH(
          new Request("http://localhost/api/rencana/kinerja-harian", {
            method: "PATCH",
            body: JSON.stringify({ rencanaId: RENCANA_ID, aktif: true }),
          }),
        )
      ).status,
    ).toBe(400);

    let updatedDoc: Record<string, unknown> | null = null;
    mockCreateClient.mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: { id: USER_ID } } }) },
      from: vi.fn(() => {
        const r = buatRantai({ data: { id: RENCANA_ID, portal: "bkn", dokumen: { periode: "2026" } } });
        const origUpdate = r.update as (v: Record<string, unknown>) => unknown;
        r.update = vi.fn((v: Record<string, unknown>) => {
          updatedDoc = (v.dokumen ?? null) as Record<string, unknown> | null;
          return origUpdate(v);
        });
        return r;
      }),
    });
    const okRes = await PATCH(
      new Request("http://localhost/api/rencana/kinerja-harian", {
        method: "PATCH",
        body: JSON.stringify({ rencanaId: RENCANA_ID, aktif: true }),
      }),
    );
    expect(okRes.status).toBe(200);
    expect(await okRes.json()).toEqual({ ok: true, rencanaId: RENCANA_ID, isKinerjaHarian: "1" });
    expect(updatedDoc).toEqual({ periode: "2026", isKinerjaHarian: "1" });
  });
});
