import { NextResponse } from "next/server";
import { z } from "zod";
import { autentikasiEkstensi } from "@/lib/ekstensi";
import { ambilSlotRateLimit, BATAS_EKSTENSI_IMPOR } from "@/lib/rate-limit";
import { simpanRencanaDariDraf } from "@/lib/rencana-server";
import type { DrafRencana } from "@/lib/ai/impor";

const Aspek = z.enum(["kuantitas", "kualitas", "waktu", "biaya"]);

const IndikatorTerstrukturPortal = z.object({
  teks: z.string().trim().min(1).max(1000),
  aspek: z.array(Aspek).min(1).max(4).optional().default(["kuantitas"]),
  targetTeks: z.string().trim().max(300).nullable().optional().default(null),
  perspektif: z.string().trim().max(100).nullable().optional().default(null),
  eksternalIndikatorId: z.string().trim().max(64).nullable().optional().default(null),
});

const RhkPortal = z.object({
  rhkId: z.string().uuid().nullable().optional(),
  eksternalRhkId: z.string().trim().max(64).nullable().optional().default(null),
  code: z.string().trim().regex(/^[UT]-\d{1,3}$/),
  jenis: z.enum(["Utama", "Tambahan"]),
  title: z.string().trim().min(3).max(1000),
  shortTitle: z.string().trim().max(100).optional(),
  penugasanDari: z.array(z.string().trim().max(200)).max(10).optional().default([]),
  rhkPimpinan: z.string().trim().max(1000).nullable().optional().default(null),
  indikator: z.array(z.string().trim().min(1).max(1000)).max(30).default([]),
  indikatorTerstruktur: z.array(IndikatorTerstrukturPortal).max(30).optional(),
  targetDeskripsi: z.string().trim().max(1000).optional().default(""),
});

const OrangPortal = z.object({
  nama: z.string().trim().max(150).nullable().optional().default(null),
  nip: z.string().trim().max(40).nullable().optional().default(null),
  pangkatGol: z.string().trim().max(100).nullable().optional().default(null),
  jabatan: z.string().trim().max(150).nullable().optional().default(null),
  unitKerja: z.string().trim().max(200).nullable().optional().default(null),
});

const PerilakuPortal = z.object({
  aspek: z.string().trim().min(1).max(120),
  butir: z.array(z.string().trim().min(1).max(500)).max(15).default([]),
  ekspektasiKhusus: z.string().trim().max(1000).optional().default(""),
});

const LampiranPortal = z.object({
  dukunganSumberDaya: z.array(z.string().trim().min(1).max(1000)).max(30).default([]),
  skemaPertanggungjawaban: z.array(z.string().trim().min(1).max(1000)).max(30).default([]),
  konsekuensi: z.array(z.string().trim().min(1).max(1000)).max(30).default([]),
});

const KunciMetadata = z.enum(["pegawai", "pejabatPenilai", "perilaku", "lampiran"]);

const Masukan = z
  .object({
    tahun: z.number().int().min(2020).max(2100),
    portal: z.enum(["osdm", "bkn"]).optional().default("osdm"),
    rencanaId: z.string().uuid().nullable().optional(),
    eksternalSkpId: z.string().trim().max(64).nullable().optional().default(null),
    periodeMulai: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional().default(null),
    periodeAkhir: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional().default(null),
    periodeEvaluasi: z.enum(["bulanan", "triwulanan"]).nullable().optional(),
    mode: z.enum(["ganti", "gabung", "sinkron"]).optional().default("ganti"),
    periode: z.string().trim().max(120).nullable().optional().default(null),
    pendekatan: z.enum(["Kualitatif", "Kuantitatif"]).optional().default("Kualitatif"),
    pegawai: OrangPortal.nullable().optional(),
    pejabatPenilai: OrangPortal.nullable().optional(),
    perilaku: z.array(PerilakuPortal).max(20).optional(),
    lampiran: LampiranPortal.nullable().optional(),
    perbaruiMetadata: z.array(KunciMetadata).max(4).optional(),
    isKinerjaHarian: z.union([z.boolean(), z.enum(["1", "0", "true", "false"])]).optional(),
    rhk: z.array(RhkPortal).max(100).default([]),
  })
  .refine(
    (v) =>
      v.mode === "sinkron"
        ? v.rhk.length > 0 || Boolean(v.perbaruiMetadata?.length) || v.isKinerjaHarian !== undefined
        : v.rhk.length > 0,
    { message: "Pilih minimal satu RHK atau bagian metadata untuk diimpor." },
  );

function normalisasiFlagKinerjaHarian(nilai: unknown): { ok: true; nilai: "1" | "0" | null } | { ok: false } {
  if (nilai === undefined) return { ok: true, nilai: null };
  if (nilai === true || nilai === "1" || nilai === "true") return { ok: true, nilai: "1" };
  if (nilai === false || nilai === "0" || nilai === "false") return { ok: true, nilai: "0" };
  return { ok: false };
}

function normalisasiJudulRhk(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function tokenRhk(s: string): Set<string> {
  return new Set(normalisasiJudulRhk(s).split(" ").filter((t) => t.length > 1));
}

function miripRhk(a: string, b: string): number {
  const A = tokenRhk(a);
  const B = tokenRhk(b);
  if (!A.size || !B.size) return 0;
  let sama = 0;
  A.forEach((t) => {
    if (B.has(t)) sama++;
  });
  return sama / (A.size + B.size - sama);
}

type RhkAdaRow = {
  id: string;
  code: string;
  jenis: "Utama" | "Tambahan";
  title: string;
  urutan: number;
  indikator: string[];
  indikator_terstruktur: Record<string, unknown>[];
};

function cocokkanRhkAda(judul: string, daftar: RhkAdaRow[]): RhkAdaRow | null {
  const norm = normalisasiJudulRhk(judul);
  if (!norm) return null;

  const persis = daftar.find((r) => normalisasiJudulRhk(r.title) === norm);
  if (persis) return persis;

  if (norm.length >= 20) {
    const memuat = daftar.filter((r) => {
      const nr = normalisasiJudulRhk(r.title);
      return nr.length >= 20 && (nr.includes(norm) || norm.includes(nr));
    });
    if (memuat.length === 1) return memuat[0];
  }

  let terbaik: RhkAdaRow | null = null;
  let skor = 0;
  let seri = false;
  for (const r of daftar) {
    const s = miripRhk(r.title, judul);
    if (s > skor + 1e-9) {
      terbaik = r;
      skor = s;
      seri = false;
    } else if (Math.abs(s - skor) < 1e-9 && s > 0) {
      seri = true;
    }
  }
  return terbaik && skor >= 0.75 && !seri ? terbaik : null;
}

type RhkInput = z.infer<typeof RhkPortal>;
type OrangInput = z.infer<typeof OrangPortal>;

function bersihkanOrangTanpaNip(orang?: OrangInput | null) {
  return {
    nama: orang?.nama ?? null,
    nip: null,
    pangkatGol: orang?.pangkatGol ?? null,
    jabatan: orang?.jabatan ?? null,
    unitKerja: orang?.unitKerja ?? null,
  };
}

function pendekRhk(r: RhkInput): string {
  return (r.shortTitle || r.title.replace(/\s*\(Penugasan dari[^)]*\)\s*/gi, "")).trim().slice(0, 60);
}

function konversiIndikator(r: RhkInput, catatanBawaan: string): DrafRencana["rhk"][number]["indikator"] {
  if (r.indikatorTerstruktur?.length) {
    return r.indikatorTerstruktur.map((ind) => ({
      teks: ind.teks,
      aspek: (ind.aspek.length ? ind.aspek : ["kuantitas"]) as ("kuantitas" | "kualitas" | "waktu" | "biaya")[],
      target: null,
      jenisBukti: [],
      catatan: ind.targetTeks ? `Target: ${ind.targetTeks}` : catatanBawaan,
      ...(ind.targetTeks ? { targetTeks: ind.targetTeks } : {}),
      ...(ind.perspektif ? { perspektif: ind.perspektif } : {}),
      ...(ind.eksternalIndikatorId ? { eksternalId: ind.eksternalIndikatorId } : {}),
    }));
  }
  return r.indikator.map((teks) => ({
    teks,
    aspek: ["kuantitas"] as ("kuantitas" | "kualitas" | "waktu" | "biaya")[],
    target: null,
    jenisBukti: [],
    catatan: catatanBawaan,
  }));
}

async function cariRencanaTargetEkstensi(
  supabase: Parameters<typeof simpanRencanaDariDraf>[0],
  opsi: {
    rencanaId?: string | null;
    tahun: number;
    portal: "osdm" | "bkn";
    eksternalSkpId?: string | null;
  },
): Promise<{ id: string; dokumen: unknown } | null> {
  if (opsi.rencanaId) {
    const { data } = await supabase
      .from("rencana_skp")
      .select("id, dokumen")
      .eq("id", opsi.rencanaId)
      .eq("status", "aktif")
      .limit(1);
    const row = (data as { id: string; dokumen: unknown }[] | null)?.[0];
    if (row) return row;
  }
  if (opsi.eksternalSkpId) {
    const { data } = await supabase
      .from("rencana_skp")
      .select("id, dokumen")
      .eq("portal", opsi.portal)
      .eq("eksternal_id", opsi.eksternalSkpId)
      .eq("status", "aktif")
      .limit(1);
    const row = (data as { id: string; dokumen: unknown }[] | null)?.[0];
    if (row) return row;
  }
  const { data } = await supabase
    .from("rencana_skp")
    .select("id, dokumen")
    .eq("tahun", opsi.tahun)
    .eq("portal", opsi.portal)
    .eq("status", "aktif")
    .order("created_at", { ascending: false })
    .limit(1);
  return (data as { id: string; dokumen: unknown }[] | null)?.[0] ?? null;
}

function teksIndikator(r: RhkInput): string[] {
  if (r.indikator.length) return r.indikator;
  return (r.indikatorTerstruktur ?? []).map((x) => x.teks);
}

/**
 * Impor daftar RHK yang terbaca di tabel portal OSDM sebagai Rencana SKP aktif tahun terkait.
 * - `mode: "sinkron"`: perbarui in-place RHK yang cocok & tambah RHK baru + metadata terpilih tanpa menghapus RHK lokal.
 * - `mode: "gabung"`: tambah RHK baru & lengkapi indikator yang belum ada (dipakai tombol cepat di tab Log/Realisasi).
 * - `mode: "ganti"`: arsipkan versi lama dan pindahkan log/realisasi.
 */
export async function POST(request: Request) {
  const auth = await autentikasiEkstensi(request);
  if (!auth.ok) return NextResponse.json({ galat: auth.galat, kode: auth.kode }, { status: auth.status });

  const slot = ambilSlotRateLimit(BATAS_EKSTENSI_IMPOR, `ext-impor-rhk:${auth.user.id}`);
  if (!slot.ok) {
    return NextResponse.json(
      { galat: slot.pesan },
      { status: 429, headers: { "Retry-After": String(slot.retryAfterDetik) } },
    );
  }

  try {
  const body = await request.json().catch(() => null);
  const cekFlagKh = normalisasiFlagKinerjaHarian(
    body && typeof body === "object" ? (body as Record<string, unknown>).isKinerjaHarian : undefined,
  );
  if (!cekFlagKh.ok) {
    return NextResponse.json({ galat: "Nilai isKinerjaHarian tidak valid." }, { status: 400 });
  }
  const isKinerjaHarianNilai = cekFlagKh.nilai;

  const hasil = Masukan.safeParse(body);
  if (!hasil.success) {
    const isu = hasil.error.issues[0];
    return NextResponse.json({ galat: `Data RHK portal tidak valid (${isu?.path.join(".")}: ${isu?.message}).` }, { status: 400 });
  }
  const {
    tahun,
    portal,
    rencanaId,
    eksternalSkpId,
    periodeMulai,
    periodeAkhir,
    periodeEvaluasi,
    mode,
    periode,
    pendekatan,
    pegawai,
    pejabatPenilai,
    perilaku,
    lampiran,
    perbaruiMetadata,
    rhk,
  } = hasil.data;
  const labelPortal = portal === "bkn" ? "e-Kinerja BKN" : "portal OSDM";

  if (mode === "sinkron") {
    const rencanaAktif = await cariRencanaTargetEkstensi(auth.supabase, {
      rencanaId,
      tahun,
      portal,
      eksternalSkpId,
    });

    if (rencanaAktif?.id) {
      const { data: rhkAdaRaw, error: errBaca } = await auth.supabase
        .from("rhk")
        .select("id, code, jenis, title, urutan, indikator, indikator_terstruktur")
        .eq("rencana_id", rencanaAktif.id);

      if (errBaca) {
        return NextResponse.json({ galat: "Gagal membaca daftar RHK aktif." }, { status: 500 });
      }

      const rhkAda: RhkAdaRow[] = (rhkAdaRaw ?? []).map((r) => ({
        id: String(r.id),
        code: String(r.code || ""),
        jenis: r.jenis === "Tambahan" ? "Tambahan" : "Utama",
        title: String(r.title || ""),
        urutan: Number(r.urutan ?? 0),
        indikator: Array.isArray(r.indikator) ? r.indikator.map((x) => String(x || "").trim()).filter(Boolean) : [],
        indikator_terstruktur: Array.isArray(r.indikator_terstruktur)
          ? (r.indikator_terstruktur as Record<string, unknown>[])
          : [],
      }));

      const maxNo: Record<"Utama" | "Tambahan", number> = { Utama: 0, Tambahan: 0 };
      let urutanMax = 0;
      const petaRhkId = new Map<string, RhkAdaRow>();

      for (const r of rhkAda) {
        petaRhkId.set(r.id, r);
        if (r.urutan > urutanMax) urutanMax = r.urutan;
        const m = /^([UT])-(\d+)$/i.exec(r.code);
        if (m) {
          const jenis = m[1].toUpperCase() === "U" ? "Utama" : "Tambahan";
          const nomor = Number(m[2]);
          if (nomor > maxNo[jenis]) maxNo[jenis] = nomor;
        }
      }

      const sisip: Record<string, unknown>[] = [];
      let diperbarui = 0;
      const dipakai = new Set<string>();

      for (const r of rhk) {
        const kandidat =
          (r.rhkId ? petaRhkId.get(r.rhkId) : null) ??
          cocokkanRhkAda(
            r.title,
            rhkAda.filter((x) => !x.id || !dipakai.has(x.id)),
          );
        const daftarIndikator = teksIndikator(r);
        const indikatorTerstruktur = konversiIndikator(r, `Disinkronkan dari ${labelPortal}`);
        const targetDeskripsi =
          r.targetDeskripsi ||
          (r.indikatorTerstruktur ?? [])
            .map((x) => x.targetTeks)
            .filter(Boolean)
            .join("; ");

        if (kandidat && kandidat.id) {
          dipakai.add(kandidat.id);
          const { error: errUpd } = await auth.supabase
            .from("rhk")
            .update({
              jenis: r.jenis,
              title: r.title,
              short_title: pendekRhk(r),
              penugasan_dari: r.penugasanDari,
              ...(r.rhkPimpinan !== undefined ? { rhk_pimpinan: r.rhkPimpinan } : {}),
              ...(r.eksternalRhkId ? { eksternal_id: r.eksternalRhkId } : {}),
              indikator: daftarIndikator,
              indikator_terstruktur: indikatorTerstruktur,
              target_deskripsi: targetDeskripsi,
            })
            .eq("id", kandidat.id);

          if (errUpd) {
            console.error("sinkron RHK gagal", errUpd);
            return NextResponse.json({ galat: `Gagal memperbarui RHK dari ${labelPortal}.` }, { status: 500 });
          }
          diperbarui++;
          continue;
        }

        maxNo[r.jenis] += 1;
        urutanMax += 1;
        const kodeBaru = `${r.jenis === "Utama" ? "U" : "T"}-${maxNo[r.jenis]}`;
        sisip.push({
          user_id: auth.user.id,
          rencana_id: rencanaAktif.id,
          urutan: urutanMax,
          code: kodeBaru,
          jenis: r.jenis,
          title: r.title,
          short_title: pendekRhk(r),
          penugasan_dari: r.penugasanDari,
          rhk_pimpinan: r.rhkPimpinan ?? null,
          eksternal_id: r.eksternalRhkId ?? null,
          indikator: daftarIndikator,
          indikator_terstruktur: indikatorTerstruktur,
          target_deskripsi: targetDeskripsi,
          default_satuan: "Dokumen",
        });
      }

      if (sisip.length) {
        const { error: errInsert } = await auth.supabase.from("rhk").insert(sisip);
        if (errInsert) {
          console.error("tambah RHK sinkron gagal", errInsert);
          return NextResponse.json({ galat: "Gagal menambahkan RHK baru ke Rencana SKP." }, { status: 500 });
        }
      }

      const pilihMeta = new Set(perbaruiMetadata ?? []);
      const metaSemuaOtomatis = !perbaruiMetadata;
      const dokLama =
        rencanaAktif.dokumen && typeof rencanaAktif.dokumen === "object"
          ? { ...(rencanaAktif.dokumen as Record<string, unknown>) }
          : {};
      const metadataDiperbarui: string[] = [];

      if (periode) dokLama.periode = periode;
      if (pendekatan) dokLama.pendekatan = pendekatan;

      if (pegawai && (metaSemuaOtomatis || pilihMeta.has("pegawai"))) {
        const pegBersih = bersihkanOrangTanpaNip(pegawai);
        dokLama.pegawai = pegBersih;
        metadataDiperbarui.push("pegawai");
        await auth.supabase
          .from("profiles")
          .update({
            ...(pegBersih.nama ? { nama: pegBersih.nama.slice(0, 150) } : {}),
            ...(pegBersih.jabatan ? { jabatan: pegBersih.jabatan.slice(0, 150) } : {}),
            ...(pegBersih.unitKerja ? { unit_kerja: pegBersih.unitKerja.slice(0, 200) } : {}),
          })
          .eq("id", auth.user.id);
      }
      if (pejabatPenilai && (metaSemuaOtomatis || pilihMeta.has("pejabatPenilai"))) {
        dokLama.pejabatPenilai = bersihkanOrangTanpaNip(pejabatPenilai);
        metadataDiperbarui.push("pejabatPenilai");
      }
      if (perilaku && (metaSemuaOtomatis || pilihMeta.has("perilaku"))) {
        dokLama.perilaku = perilaku;
        metadataDiperbarui.push("perilaku");
      }
      if (lampiran && (metaSemuaOtomatis || pilihMeta.has("lampiran"))) {
        dokLama.lampiran = lampiran;
        metadataDiperbarui.push("lampiran");
      }
      if (isKinerjaHarianNilai !== null) {
        dokLama.isKinerjaHarian = isKinerjaHarianNilai;
        metadataDiperbarui.push("isKinerjaHarian");
      }

      if (metadataDiperbarui.length || periode || pendekatan) {
        const { error: errDok } = await auth.supabase
          .from("rencana_skp")
          .update({ dokumen: dokLama })
          .eq("id", rencanaAktif.id);
        if (errDok) {
          console.error("perbarui dokumen rencana gagal", errDok);
          return NextResponse.json({ galat: "Gagal memperbarui metadata Rencana SKP." }, { status: 500 });
        }
      }

      return NextResponse.json({
        id: rencanaAktif.id,
        mode: "sinkron",
        ditambahkan: sisip.length,
        diperbarui,
        metadataDiperbarui,
        jumlahRhk: sisip.length + diperbarui,
      });
    }
  }

  if (mode === "gabung") {
    const rencanaAktif = await cariRencanaTargetEkstensi(auth.supabase, {
      rencanaId,
      tahun,
      portal,
      eksternalSkpId,
    });

    if (rencanaAktif?.id) {
      const { data: rhkAdaRaw, error: errBaca } = await auth.supabase
        .from("rhk")
        .select("id, code, jenis, title, urutan, indikator, indikator_terstruktur")
        .eq("rencana_id", rencanaAktif.id);

      if (errBaca) {
        return NextResponse.json({ galat: "Gagal membaca daftar RHK aktif." }, { status: 500 });
      }

      const rhkAda: RhkAdaRow[] = (rhkAdaRaw ?? []).map((r) => ({
        id: String(r.id),
        code: String(r.code || ""),
        jenis: r.jenis === "Tambahan" ? "Tambahan" : "Utama",
        title: String(r.title || ""),
        urutan: Number(r.urutan ?? 0),
        indikator: Array.isArray(r.indikator) ? r.indikator.map((x) => String(x || "").trim()).filter(Boolean) : [],
        indikator_terstruktur: Array.isArray(r.indikator_terstruktur)
          ? (r.indikator_terstruktur as Record<string, unknown>[])
          : [],
      }));

      const maxNo: Record<"Utama" | "Tambahan", number> = { Utama: 0, Tambahan: 0 };
      let urutanMax = 0;

      for (const r of rhkAda) {
        if (r.urutan > urutanMax) urutanMax = r.urutan;
        const m = /^([UT])-(\d+)$/i.exec(r.code);
        if (m) {
          const jenis = m[1].toUpperCase() === "U" ? "Utama" : "Tambahan";
          const nomor = Number(m[2]);
          if (nomor > maxNo[jenis]) maxNo[jenis] = nomor;
        }
      }

      const sisip: Record<string, unknown>[] = [];
      let dilewati = 0;
      let diperbaruiIndikator = 0;
      let indikatorDitambahkan = 0;

      for (const r of rhk) {
        const norm = normalisasiJudulRhk(r.title);
        if (!norm) {
          dilewati++;
          continue;
        }

        const ada = cocokkanRhkAda(r.title, rhkAda);
        if (ada) {
          const indSet = new Set(ada.indikator.map((x) => normalisasiJudulRhk(x)).filter(Boolean));
          const baruInd: string[] = [];
          for (const teksRaw of r.indikator) {
            const teks = String(teksRaw || "").trim();
            const nTeks = normalisasiJudulRhk(teks);
            if (!nTeks || indSet.has(nTeks)) continue;
            indSet.add(nTeks);
            baruInd.push(teks);
          }

          if (baruInd.length > 0 && ada.id) {
            const gabunganInd = [...ada.indikator, ...baruInd];
            const gabunganTerstruktur = [
              ...ada.indikator_terstruktur,
              ...baruInd.map((teks) => ({
                teks,
                aspek: ["kuantitas"],
                target: null,
                jenisBukti: [],
                catatan: `Dilengkapi dari ${labelPortal}`,
              })),
            ];
            const { error: errUpd } = await auth.supabase
              .from("rhk")
              .update({
                indikator: gabunganInd,
                indikator_terstruktur: gabunganTerstruktur,
              })
              .eq("id", ada.id);
            if (errUpd) {
              console.error("lengkapi indikator RHK gagal", errUpd);
              return NextResponse.json({ galat: "Gagal melengkapi output/indikator RHK yang sudah ada." }, { status: 500 });
            }
            ada.indikator = gabunganInd;
            ada.indikator_terstruktur = gabunganTerstruktur;
            diperbaruiIndikator++;
            indikatorDitambahkan += baruInd.length;
          } else {
            dilewati++;
          }
          continue;
        }

        maxNo[r.jenis] += 1;
        urutanMax += 1;
        const kodeBaru = `${r.jenis === "Utama" ? "U" : "T"}-${maxNo[r.jenis]}`;
        const indikatorTerstruktur = r.indikator.map((teks) => ({
          teks,
          aspek: ["kuantitas"],
          target: null,
          jenisBukti: [],
          catatan: `Ditambahkan dari ${labelPortal}`,
        }));
        sisip.push({
          user_id: auth.user.id,
          rencana_id: rencanaAktif.id,
          urutan: urutanMax,
          code: kodeBaru,
          jenis: r.jenis,
          title: r.title,
          short_title: (r.shortTitle || r.title.replace(/\s*\(Penugasan dari[^)]*\)\s*/gi, "")).trim().slice(0, 60),
          penugasan_dari: r.penugasanDari,
          indikator: r.indikator,
          indikator_terstruktur: indikatorTerstruktur,
          target_deskripsi: "",
          default_satuan: "Dokumen",
        });
        rhkAda.push({
          id: "",
          code: kodeBaru,
          jenis: r.jenis,
          title: r.title,
          urutan: urutanMax,
          indikator: [...r.indikator],
          indikator_terstruktur: indikatorTerstruktur,
        });
      }

      if (sisip.length) {
        const { error: errInsert } = await auth.supabase.from("rhk").insert(sisip);
        if (errInsert) {
          console.error("tambah RHK gabung gagal", errInsert);
          return NextResponse.json({ galat: "Gagal menambahkan RHK baru ke Rencana SKP." }, { status: 500 });
        }
      }

      if (isKinerjaHarianNilai !== null) {
        const dokLama =
          rencanaAktif.dokumen && typeof rencanaAktif.dokumen === "object"
            ? { ...(rencanaAktif.dokumen as Record<string, unknown>) }
            : {};
        dokLama.isKinerjaHarian = isKinerjaHarianNilai;
        await auth.supabase
          .from("rencana_skp")
          .update({ dokumen: dokLama })
          .eq("id", rencanaAktif.id);
      }

      return NextResponse.json({
        id: rencanaAktif.id,
        jumlahRhk: sisip.length,
        ditambahkan: sisip.length,
        diperbaruiIndikator,
        indikatorDitambahkan,
        dilewati,
        mode: "gabung",
      });
    }
  }

  const draf: DrafRencana & { isKinerjaHarian?: "1" | "0" } = {
    dokumenDikenali: true,
    portal,
    eksternalId: eksternalSkpId ?? null,
    periodeMulai: periodeMulai ?? null,
    periodeAkhir: periodeAkhir ?? null,
    labelPeriode: periode ?? null,
    tahun,
    periode: periode || `1 Januari – 31 Desember ${tahun}`,
    pendekatan: pendekatan || "Kuantitatif",
    ...(isKinerjaHarianNilai !== null ? { isKinerjaHarian: isKinerjaHarianNilai } : {}),
    instansi: null,
    pegawai: bersihkanOrangTanpaNip(pegawai),
    pejabatPenilai: bersihkanOrangTanpaNip(pejabatPenilai),
    periodeEvaluasi: periodeEvaluasi ?? (portal === "bkn" ? "bulanan" : "triwulanan"),
    rhk: rhk.map((r) => ({
      code: r.code,
      jenis: r.jenis,
      title: r.title,
      shortTitle: pendekRhk(r),
      penugasanDari: r.penugasanDari,
      rhkPimpinan: r.rhkPimpinan ?? null,
      eksternalId: r.eksternalRhkId ?? null,
      indikator: konversiIndikator(r, `Diimpor dari ${labelPortal}`),
      targetDeskripsi:
        r.targetDeskripsi ||
        (r.indikatorTerstruktur ?? [])
          .map((x) => x.targetTeks)
          .filter(Boolean)
          .join("; "),
      defaultSatuan: "Dokumen",
    })),
    perilaku: perilaku ?? [],
    lampiran: lampiran ?? { dukunganSumberDaya: [], skemaPertanggungjawaban: [], konsekuensi: [] },
    hitungan: {
      rhkUtamaDiDokumen: rhk.filter((r) => r.jenis === "Utama").length,
      rhkTambahanDiDokumen: rhk.filter((r) => r.jenis === "Tambahan").length,
    },
    peringatan: [],
    dokumenLain: [],
  };

  const simpan = await simpanRencanaDariDraf(auth.supabase, auth.user.id, draf, {
    portal,
    eksternalId: eksternalSkpId ?? null,
    periodeMulai: periodeMulai ?? null,
    periodeAkhir: periodeAkhir ?? null,
    labelPeriode: periode ?? null,
    modeSimpan: "revisi",
    rencanaIdTarget: rencanaId ?? null,
  });
  if (!simpan.ok) return NextResponse.json({ galat: simpan.galat }, { status: simpan.status });
  return NextResponse.json({
    id: simpan.id,
    jumlahRhk: simpan.jumlahRhk,
    diarsipkan: simpan.diarsipkan,
    pindah: simpan.pindah,
    mode: mode === "sinkron" ? "ganti" : mode,
  });
  } finally {
    slot.lepas();
  }
}
