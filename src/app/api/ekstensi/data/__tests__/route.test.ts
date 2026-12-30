import { beforeEach, describe, expect, it, vi } from "vitest";

const { authMock } = vi.hoisted(() => ({ authMock: vi.fn() }));

vi.mock("@/lib/ekstensi", () => ({
  autentikasiEkstensi: authMock,
}));

import { GET } from "../route";

function buatQuery(hasil: { data: unknown; error?: unknown }) {
  const q: Record<string, unknown> = {
    select: () => q,
    eq: () => q,
    in: () => q,
    gte: () => q,
    lte: () => q,
    neq: () => q,
    order: () => q,
    limit: () => q,
    maybeSingle: async () => hasil,
    then: (resolve: (v: unknown) => void, reject?: (e: unknown) => void) => Promise.resolve(hasil).then(resolve, reject),
  };
  return q;
}

describe("GET /api/ekstensi/data", () => {
  beforeEach(() => {
    authMock.mockReset();
  });

  it("mengembalikan 409 kode rencana bila tahun kosong dan ekstensi lama tidak mengirim izinTanpaRencana", async () => {
    authMock.mockResolvedValue({
      ok: true,
      user: { id: "u-1", email: "asn@contoh.go.id" },
      saldo: 1500,
      supabase: {
        from: () => buatQuery({ data: [] }),
      },
    });

    const req = new Request("https://jejakkinerja.id/api/ekstensi/data?tw=TW4");
    const res = await GET(req);
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ kode: "rencana" });
  });

  it("mengembalikan 200 rencanaAktif: false saat membuka tahun baru (?tahun=2027&izinTanpaRencana=1)", async () => {
    authMock.mockResolvedValue({
      ok: true,
      user: { id: "u-1", email: "asn@contoh.go.id" },
      saldo: 1500,
      supabase: {
        from: () =>
          buatQuery({
            data: [{ id: "ren-2026", tahun: 2026, dokumen: {} }],
          }),
      },
    });

    const req = new Request("https://jejakkinerja.id/api/ekstensi/data?tahun=2027&tw=TW1&izinTanpaRencana=1");
    const res = await GET(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toMatchObject({
      tahun: 2027,
      tw: "TW1",
      rencanaAktif: false,
      daftarTahunRencana: [2026],
      dokumen: null,
      rhk: [],
      logs: [],
      realisasi: [],
    });
  });

  it("menyertakan jenis, penugasanDari, indikatorTerstruktur, dan dokumen tanpa NIP saat rencana aktif ada", async () => {
    authMock.mockResolvedValue({
      ok: true,
      user: { id: "u-1", email: "asn@contoh.go.id" },
      saldo: 1800,
      supabase: {
        from: (tabel: string) => {
          if (tabel === "rencana_skp") {
            return buatQuery({
              data: [
                {
                  id: "ren-2026",
                  tahun: 2026,
                  dokumen: {
                    periode: "01 Januari 2026 - 31 Desember 2026",
                    pendekatan: "Kualitatif",
                    pegawai: { nama: "Dr. Rina", nip: "198801012015042001", jabatan: "Lektor", unitKerja: "FT" },
                    pejabatPenilai: { nama: "Prof. Hendra", nip: "197205121999031002", jabatan: "Dekan", unitKerja: "FT" },
                    perilaku: [{ aspek: "Akuntabel", butir: ["Jujur"], ekspektasiKhusus: "" }],
                    lampiran: { dukunganSumberDaya: ["Lab"], skemaPertanggungjawaban: [], konsekuensi: [] },
                  },
                },
              ],
            });
          }
          if (tabel === "rhk") {
            return buatQuery({
              data: [
                {
                  id: "rhk-1",
                  code: "U-1",
                  jenis: "Utama",
                  title: "Perkuliahan RPS",
                  short_title: "Perkuliahan",
                  penugasan_dari: ["Dekan FT"],
                  indikator: ["Terlaksana 100%"],
                  indikator_terstruktur: [{ teks: "Terlaksana 100%", aspek: ["kualitas"], target: null }],
                  target_deskripsi: "100%",
                  link_bukti: null,
                },
              ],
            });
          }
          if (tabel === "profiles") {
            return buatQuery({ data: { folder_drive_utama: null } });
          }
          return buatQuery({ data: [] });
        },
      },
    });

    const req = new Request("https://jejakkinerja.id/api/ekstensi/data?tahun=2026&tw=TW4");
    const res = await GET(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.rencanaAktif).toBe(true);
    expect(json.dokumen.pegawai.nip).toBeNull();
    expect(json.dokumen.pejabatPenilai.nip).toBeNull();
    expect(json.dokumen.pejabatPenilai.nama).toBe("Prof. Hendra");
    expect(json.rhk[0]).toMatchObject({
      id: "rhk-1",
      jenis: "Utama",
      penugasanDari: ["Dekan FT"],
      targetDeskripsi: "100%",
    });
  });

  it("mendukung parameter ?tw=Tahunan untuk evaluasi akhir tahunan (rentang Jan–Des dan realisasi Tahunan)", async () => {
    const logGte: string[] = [];
    const realisasiPeriode: string[] = [];
    authMock.mockResolvedValue({
      ok: true,
      user: { id: "u-1", email: "asn@contoh.go.id" },
      saldo: 1800,
      supabase: {
        from: (tabel: string) => {
          const buatQueryLacak = (hasil: { data: unknown; error?: unknown }) => {
            const q: Record<string, unknown> = {
              select: () => q,
              eq: (kol: string, val: unknown) => {
                if (tabel === "realisasi" && kol === "periode") realisasiPeriode.push(String(val));
                return q;
              },
              in: () => q,
              gte: (kol: string, val: unknown) => {
                if (tabel === "logs" && kol === "tanggal") logGte.push(String(val));
                return q;
              },
              lte: () => q,
              neq: () => q,
              order: () => q,
              limit: () => q,
              maybeSingle: async () => hasil,
              then: (resolve: (v: unknown) => void, reject?: (e: unknown) => void) => Promise.resolve(hasil).then(resolve, reject),
            };
            return q;
          };
          if (tabel === "rencana_skp") {
            return buatQueryLacak({ data: [{ id: "ren-2026", tahun: 2026, dokumen: {} }] });
          }
          if (tabel === "rhk") {
            return buatQueryLacak({
              data: [
                {
                  id: "rhk-1",
                  code: "U-1",
                  jenis: "Utama",
                  title: "Perkuliahan RPS",
                  short_title: "Perkuliahan",
                  penugasan_dari: [],
                  indikator: ["Terlaksana 100%"],
                  indikator_terstruktur: [],
                  target_deskripsi: "100%",
                  link_bukti: null,
                },
              ],
            });
          }
          if (tabel === "realisasi") {
            return buatQueryLacak({
              data: [{ rhk_id: "rhk-1", teks: "Realisasi akhir tahun 2026 lengkap." }],
            });
          }
          if (tabel === "profiles") {
            return buatQueryLacak({ data: { folder_drive_utama: null } });
          }
          return buatQueryLacak({ data: [] });
        },
      },
    });

    const req = new Request("https://jejakkinerja.id/api/ekstensi/data?tahun=2026&tw=Tahunan");
    const res = await GET(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.tw).toBe("Tahunan");
    expect(realisasiPeriode).toEqual(["Tahunan"]);
    expect(logGte).toContain("2026-01-01");
    expect(json.realisasi).toEqual([
      {
        id: null,
        rhkId: "rhk-1",
        rhkCode: "U-1",
        indikatorKunci: "",
        title: "Perkuliahan RPS",
        teks: "Realisasi akhir tahun 2026 lengkap.",
        sumberData: null,
        umpanBalikAtasan: null,
        tautanBukti: null,
        diinputPortalAt: null,
      },
    ]);
  });

  it("melakukan fallback ke triwulan hari ini bila ?tw tidak sah", async () => {
    authMock.mockResolvedValue({
      ok: true,
      user: { id: "u-1", email: "asn@contoh.go.id" },
      saldo: 1500,
      supabase: {
        from: (tabel: string) => {
          if (tabel === "rencana_skp") return buatQuery({ data: [{ id: "ren-2026", tahun: 2026, dokumen: {} }] });
          if (tabel === "profiles") return buatQuery({ data: { folder_drive_utama: null } });
          return buatQuery({ data: [] });
        },
      },
    });

    const req = new Request("https://jejakkinerja.id/api/ekstensi/data?tahun=2026&tw=TIDAK_SAH");
    const res = await GET(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(["TW1", "TW2", "TW3", "TW4"]).toContain(json.tw);
  });

  it("mendeduplikasi daftarTahunRencana dan memilih rencana berdasarkan ?rencanaId atau ?portal", async () => {
    const renOsdm = "11111111-1111-4111-8111-111111111111";
    const renBkn = "22222222-2222-4222-8222-222222222222";
    authMock.mockResolvedValue({
      ok: true,
      user: { id: "u-1", email: "asn@contoh.go.id" },
      saldo: 1500,
      supabase: {
        from: (tabel: string) => {
          if (tabel === "rencana_skp") {
            return buatQuery({
              data: [
                { id: renOsdm, tahun: 2026, portal: "osdm", created_at: "2026-01-01T00:00:00Z", dokumen: {} },
                { id: renBkn, tahun: 2026, portal: "bkn", created_at: "2026-07-01T00:00:00Z", dokumen: {} },
              ],
            });
          }
          if (tabel === "profiles") return buatQuery({ data: { folder_drive_utama: null } });
          return buatQuery({ data: [] });
        },
      },
    });

    const rPortal = await GET(new Request("https://jejakkinerja.id/api/ekstensi/data?tahun=2026&portal=bkn&periode=B07"));
    expect(rPortal.status).toBe(200);
    const jPortal = await rPortal.json();
    expect(jPortal.daftarTahunRencana).toEqual([2026]);
    expect(jPortal.rencanaId).toBe(renBkn);
    expect(jPortal.portal).toBe("bkn");
    expect(jPortal.tw).toBe("B07");

    const rId = await GET(new Request(`https://jejakkinerja.id/api/ekstensi/data?rencanaId=${renOsdm}&tw=TW4`));
    expect(rId.status).toBe(200);
    const jId = await rId.json();
    expect(jId.rencanaId).toBe(renOsdm);
    expect(jId.portal).toBe("osdm");
  });
});
