import { NextResponse } from "next/server";
import { autentikasiEkstensi } from "@/lib/ekstensi";
import { ambilSlotRateLimit, BATAS_EKSTENSI_RINGAN } from "@/lib/rate-limit";
import { tautanBukti } from "@/lib/bukti";
import { hariIniJakarta, PERIODE, PERIODE_SEMUA, rentangPeriode, triwulanDari, type PeriodeSemua } from "@/lib/periode";
import { kinerjaHarianAktif, type JenisPortal } from "@/lib/portal";
import { pilihTahun } from "@/lib/tahun";

const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Data untuk ekstensi: RHK aktif, log terlaksana satu triwulan, dan realisasi tersimpan triwulan itu.
// Log terjadwal (setelah hari ini) tidak dikirim: log harian di portal diisi setelah kegiatan terlaksana.
function bersihkanOrang(orang: unknown) {
  if (!orang || typeof orang !== "object") return null;
  const o = orang as Record<string, unknown>;
  const ambil = (k: string) => (typeof o[k] === "string" && o[k].trim() ? o[k].trim() : null);
  const nama = ambil("nama");
  const pangkatGol = ambil("pangkatGol");
  const jabatan = ambil("jabatan");
  const unitKerja = ambil("unitKerja");
  if (!nama && !pangkatGol && !jabatan && !unitKerja) return null;
  return { nama, nip: null, pangkatGol, jabatan, unitKerja };
}

function ringkasDokumen(dok: unknown) {
  const raw = dok && typeof dok === "object" ? (dok as Record<string, unknown>) : {};
  const lampRaw = raw.lampiran && typeof raw.lampiran === "object" ? (raw.lampiran as Record<string, unknown>) : {};
  const teksArr = (v: unknown) => (Array.isArray(v) ? v.map((x) => String(x || "").trim()).filter(Boolean) : []);
  return {
    periode: typeof raw.periode === "string" && raw.periode.trim() ? raw.periode.trim() : null,
    pendekatan: typeof raw.pendekatan === "string" && raw.pendekatan.trim() ? raw.pendekatan.trim() : null,
    isKinerjaHarian: raw.isKinerjaHarian === "1" ? "1" : "0",
    pegawai: bersihkanOrang(raw.pegawai),
    pejabatPenilai: bersihkanOrang(raw.pejabatPenilai),
    perilaku: Array.isArray(raw.perilaku)
      ? raw.perilaku
          .filter((p) => p && typeof p === "object")
          .map((p) => {
            const item = p as Record<string, unknown>;
            return {
              aspek: typeof item.aspek === "string" ? item.aspek.trim() : "",
              butir: teksArr(item.butir),
              ekspektasiKhusus: typeof item.ekspektasiKhusus === "string" ? item.ekspektasiKhusus.trim() : "",
            };
          })
          .filter((p) => p.aspek)
      : [],
    lampiran: {
      dukunganSumberDaya: teksArr(lampRaw.dukunganSumberDaya),
      skemaPertanggungjawaban: teksArr(lampRaw.skemaPertanggungjawaban),
      konsekuensi: teksArr(lampRaw.konsekuensi),
    },
  };
}

export async function GET(request: Request) {
  const auth = await autentikasiEkstensi(request);
  if (!auth.ok) return NextResponse.json({ galat: auth.galat, kode: auth.kode }, { status: auth.status });
  const { supabase, user, saldo } = auth;

  const slot = ambilSlotRateLimit(BATAS_EKSTENSI_RINGAN, `ext-data:${user.id}`);
  if (!slot.ok) {
    return NextResponse.json(
      { galat: slot.pesan },
      { status: 429, headers: { "Retry-After": String(slot.retryAfterDetik) } },
    );
  }

  try {
  const sp = new URL(request.url).searchParams;
  const hariIni = hariIniJakarta();
  const twParam = sp.get("periode")?.trim() || sp.get("tw");
  const tw: PeriodeSemua = (PERIODE_SEMUA as readonly string[]).includes(twParam ?? "")
    ? (twParam as PeriodeSemua)
    : triwulanDari(hariIni);
  const rencanaIdParam = sp.get("rencanaId")?.trim() ?? "";
  const rencanaIdSah = POLA_UUID.test(rencanaIdParam) ? rencanaIdParam : null;
  const portalParam = sp.get("portal")?.trim().toLowerCase() ?? "";
  const portalFilter: JenisPortal | null = portalParam === "bkn" || portalParam === "osdm" ? portalParam : null;

  const tahunRaw = sp.get("tahun")?.trim() ?? "";
  const tahunNum = /^\d{4}$/.test(tahunRaw) ? Number(tahunRaw) : NaN;
  const tahunParamSah = Number.isInteger(tahunNum) && tahunNum >= 2020 && tahunNum <= 2100;
  const izinTanpaRencana = sp.get("izinTanpaRencana") === "1" || sp.get("izinTanpaRencana") === "true";

  // Ekstensi tidak membawa cookie: pilih rencana berdasar rencanaId -> (portal, tahun) -> tahun (created_at desc).
  const { data: semuaRencanaRaw } = await supabase
    .from("rencana_skp")
    .select("id, tahun, portal, eksternal_id, label_periode, created_at, dokumen")
    .eq("status", "aktif");
  type RowRencana = {
    id: string;
    tahun: number;
    portal?: JenisPortal | null;
    eksternal_id?: string | null;
    label_periode?: string | null;
    created_at?: string | null;
    dokumen: unknown;
  };
  const semuaRencana = ([...(semuaRencanaRaw ?? [])] as RowRencana[]).sort((a, b) => {
    if (b.tahun !== a.tahun) return b.tahun - a.tahun;
    return String(b.created_at ?? "").localeCompare(String(a.created_at ?? ""));
  });
  const daftarTahunRencana = [
    ...new Set(semuaRencana.map((r) => r.tahun).filter((t) => Number.isInteger(t))),
  ].sort((a, b) => b - a);
  const daftarRencana = semuaRencana.map((r) => ({
    id: r.id,
    tahun: r.tahun,
    portal: (r.portal === "bkn" ? "bkn" : "osdm") as JenisPortal,
    eksternalId: r.eksternal_id ?? null,
    labelPeriode: r.label_periode ?? null,
    createdAt: r.created_at ?? null,
  }));

  const rencanaById = rencanaIdSah ? semuaRencana.find((r) => r.id === rencanaIdSah) : undefined;
  const tahun = rencanaById
    ? rencanaById.tahun
    : tahunParamSah
      ? tahunNum
      : pilihTahun({
          cookie: null,
          denganRencana: daftarTahunRencana,
          hariIni,
        }).tahun;

  const rencana =
    rencanaById ??
    (portalFilter
      ? semuaRencana.find((r) => r.tahun === tahun && (r.portal === "bkn" ? "bkn" : "osdm") === portalFilter)
      : undefined) ??
    (portalFilter ? undefined : semuaRencana.find((r) => r.tahun === tahun));
  if (!rencana) {
    if (tahunParamSah || izinTanpaRencana || rencanaIdSah || portalFilter) {
      return NextResponse.json({
        pengguna: { email: user.email, saldo },
        tahun,
        tw,
        portal: portalFilter,
        rencanaId: null,
        rencanaAktif: false,
        isKinerjaHarian: false,
        daftarTahunRencana,
        daftarRencana,
        dokumen: null,
        rhk: [],
        logs: [],
        logRingkasTahun: [],
        realisasi: [],
        rencanaAksi: [],
        buktiDukung: [],
      });
    }
    return NextResponse.json({ galat: "Belum ada Rencana SKP aktif di Jejak Kinerja.", kode: "rencana" }, { status: 409 });
  }

  const portalRencana: JenisPortal = rencana.portal === "bkn" ? "bkn" : "osdm";
  const periodeDipakai: PeriodeSemua =
    portalRencana === "osdm" && !(PERIODE as readonly string[]).includes(tw) ? triwulanDari(hariIni) : tw;
  const { mulai, akhir } = rentangPeriode(periodeDipakai, rencana.tahun);
  const batas = akhir < hariIni ? akhir : hariIni;

  const [{ data: rhk }, { data: profil }] = await Promise.all([
    supabase
      .from("rhk")
      .select("id, code, jenis, title, short_title, penugasan_dari, indikator, indikator_terstruktur, target_deskripsi, link_bukti")
      .eq("rencana_id", rencana.id)
      .order("urutan"),
    supabase.from("profiles").select("folder_drive_utama").maybeSingle(),
  ]);
  const daftarRhk = rhk ?? [];
  const ids = daftarRhk.map((r) => r.id);
  const folderUtama = profil?.folder_drive_utama ?? null;
  const petaRhk = new Map(daftarRhk.map((r) => [r.id, r]));

  const [{ data: logs }, { data: ringkasTahun }, resRealisasi, resRencanaAksi, resBuktiDukung] = await Promise.all([
    supabase
      .from("logs")
      .select("id, tanggal, rhk_id, indikator_teks, nama_aktivitas, deskripsi, kuantitas, satuan, dokumen_pendukung, link_bukti, is_holiday, diinput_portal_at")
      .gte("tanggal", mulai)
      .lte("tanggal", batas)
      .order("tanggal")
      .order("created_at"),
    supabase
      .from("logs")
      .select("id, tanggal, nama_aktivitas, rhk_id, is_holiday, diinput_portal_at")
      .gte("tanggal", `${rencana.tahun}-01-01`)
      .lte("tanggal", `${rencana.tahun}-12-31`)
      .order("tanggal")
      .limit(1500),
    ids.length
      ? (async () => {
          const r1 = await supabase
            .from("realisasi")
            .select("id, rhk_id, indikator_kunci, teks, sumber_data, umpan_balik_atasan, diinput_portal_at")
            .in("rhk_id", ids)
            .eq("periode", periodeDipakai)
            .eq("tahun", rencana.tahun);
          if (r1.error?.code === "42703") {
            return supabase
              .from("realisasi")
              .select("id, rhk_id, teks")
              .in("rhk_id", ids)
              .eq("periode", periodeDipakai)
              .eq("tahun", rencana.tahun);
          }
          return r1;
        })()
      : Promise.resolve({ data: [] as Record<string, unknown>[] }),
    ids.length
      ? supabase
          .from("rencana_aksi")
          .select("id, rhk_id, indikator_kunci, periode, tahun, urutan, deskripsi, target, is_trajectory, target_angka, target_satuan, eksternal_id, diinput_portal_at")
          .in("rhk_id", ids)
          .eq("periode", periodeDipakai)
          .eq("tahun", rencana.tahun)
          .order("urutan", { ascending: true })
          .order("created_at", { ascending: true })
      : Promise.resolve({ data: [] as Record<string, unknown>[] }),
    ids.length
      ? supabase
          .from("bukti_dukung")
          .select("id, rhk_id, indikator_kunci, periode, tahun, nama, url, log_id, eksternal_id, diinput_portal_at")
          .in("rhk_id", ids)
          .eq("periode", periodeDipakai)
          .eq("tahun", rencana.tahun)
          .order("created_at", { ascending: true })
      : Promise.resolve({ data: [] as Record<string, unknown>[] }),
  ]);
  const realisasi = (resRealisasi.data ?? []) as {
    id?: string;
    rhk_id: string;
    indikator_kunci?: string | null;
    teks: string;
    sumber_data?: string | null;
    umpan_balik_atasan?: string | null;
    diinput_portal_at?: string | null;
  }[];
  const rencanaAksi = (resRencanaAksi.data ?? []) as Record<string, unknown>[];
  const buktiDukung = (resBuktiDukung.data ?? []) as Record<string, unknown>[];

  return NextResponse.json({
    pengguna: { email: user.email, saldo },
    tahun: rencana.tahun,
    tw: periodeDipakai,
    portal: portalRencana,
    rencanaId: rencana.id,
    rencanaAktif: true,
    isKinerjaHarian: kinerjaHarianAktif(rencana.dokumen),
    daftarTahunRencana,
    daftarRencana,
    dokumen: ringkasDokumen(rencana.dokumen),
    rhk: daftarRhk.map((r) => ({
      id: r.id,
      code: r.code,
      jenis: (r.jenis as string | undefined) ?? "Utama",
      title: r.title,
      shortTitle: r.short_title,
      penugasanDari: (r.penugasan_dari as string[] | undefined) ?? [],
      indikator: (r.indikator as string[]) ?? [],
      indikatorTerstruktur: Array.isArray(r.indikator_terstruktur) ? r.indikator_terstruktur : [],
      targetDeskripsi: (r.target_deskripsi as string | undefined) ?? "",
    })),
    logs: (logs ?? []).map((l) => {
      const r = l.rhk_id ? petaRhk.get(l.rhk_id) : undefined;
      return {
        id: l.id,
        tanggal: l.tanggal,
        rhkId: l.rhk_id,
        rhkCode: r?.code ?? null,
        indikatorTeks: l.indikator_teks ?? null,
        namaAktivitas: l.nama_aktivitas,
        deskripsi: l.deskripsi,
        kuantitas: l.kuantitas,
        satuan: l.satuan,
        isHoliday: l.is_holiday,
        tautanBukti: tautanBukti(l, r?.link_bukti, folderUtama)?.tautan ?? null,
        diinputPortalAt: l.diinput_portal_at,
      };
    }),
    logRingkasTahun: (ringkasTahun ?? []).map((l) => ({
      id: l.id,
      tanggal: l.tanggal,
      namaAktivitas: l.nama_aktivitas,
      rhkId: l.rhk_id,
      isHoliday: l.is_holiday,
      diinputPortalAt: l.diinput_portal_at,
    })),
    realisasi: realisasi
      .filter((x) => (x.teks?.trim() || x.sumber_data?.trim()) && petaRhk.has(x.rhk_id))
      .map((x) => {
        const r = petaRhk.get(x.rhk_id)!;
        return {
          id: x.id ?? null,
          rhkId: x.rhk_id,
          rhkCode: r.code,
          indikatorKunci: x.indikator_kunci ?? "",
          title: r.title,
          teks: x.teks,
          sumberData: x.sumber_data ?? null,
          umpanBalikAtasan: x.umpan_balik_atasan ?? null,
          tautanBukti: tautanBukti({}, r.link_bukti, folderUtama)?.tautan ?? null,
          diinputPortalAt: x.diinput_portal_at ?? null,
        };
      }),
    rencanaAksi: rencanaAksi.map((a) => ({
      id: a.id as string,
      rhkId: a.rhk_id as string,
      rhkCode: petaRhk.get(a.rhk_id as string)?.code ?? null,
      indikatorKunci: (a.indikator_kunci as string | null) ?? "",
      periode: a.periode as string,
      tahun: Number(a.tahun),
      urutan: Number(a.urutan ?? 1),
      deskripsi: a.deskripsi as string,
      target: (a.target as string | null) ?? "",
      isTrajectory:
        a.is_trajectory === null || a.is_trajectory === undefined ? null : Boolean(a.is_trajectory),
      targetAngka:
        a.target_angka === null || a.target_angka === undefined ? null : Number(a.target_angka),
      targetSatuan: (a.target_satuan as string | null) ?? null,
      eksternalId: (a.eksternal_id as string | null) ?? null,
      diinputPortalAt: (a.diinput_portal_at as string | null) ?? null,
    })),
    buktiDukung: buktiDukung.map((b) => ({
      id: b.id as string,
      rhkId: b.rhk_id as string,
      rhkCode: petaRhk.get(b.rhk_id as string)?.code ?? null,
      indikatorKunci: (b.indikator_kunci as string | null) ?? "",
      periode: b.periode as string,
      tahun: Number(b.tahun),
      nama: b.nama as string,
      url: b.url as string,
      logId: (b.log_id as string | null) ?? null,
      eksternalId: (b.eksternal_id as string | null) ?? null,
      diinputPortalAt: (b.diinput_portal_at as string | null) ?? null,
    })),
  });
  } finally {
    slot.lepas();
  }
}
