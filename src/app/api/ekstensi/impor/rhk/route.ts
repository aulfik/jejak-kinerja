import { NextResponse } from "next/server";
import { z } from "zod";
import { autentikasiEkstensi } from "@/lib/ekstensi";
import { simpanRencanaDariDraf } from "@/lib/rencana-server";
import type { DrafRencana } from "@/lib/ai/impor";

const RhkPortal = z.object({
  code: z.string().trim().regex(/^[UT]-\d{1,3}$/),
  jenis: z.enum(["Utama", "Tambahan"]),
  title: z.string().trim().min(3).max(1000),
  shortTitle: z.string().trim().max(100).optional(),
  penugasanDari: z.array(z.string().trim().max(200)).max(10).optional().default([]),
  indikator: z.array(z.string().trim().min(1).max(1000)).max(30).default([]),
});

const Masukan = z.object({
  tahun: z.number().int().min(2020).max(2100),
  mode: z.enum(["ganti", "gabung"]).optional().default("ganti"),
  pegawai: z
    .object({
      nama: z.string().trim().max(150).nullable().optional().default(null),
      nip: z.string().trim().max(40).nullable().optional().default(null),
      pangkatGol: z.string().trim().max(100).nullable().optional().default(null),
      jabatan: z.string().trim().max(150).nullable().optional().default(null),
      unitKerja: z.string().trim().max(200).nullable().optional().default(null),
    })
    .optional(),
  rhk: z.array(RhkPortal).min(1).max(100),
});

function normalisasiJudulRhk(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/**
 * Impor daftar RHK yang terbaca di tabel portal OSDM sebagai Rencana SKP aktif tahun terkait.
 * Mode "ganti": arsipkan versi lama dan pindahkan log/realisasi. Mode "gabung": hanya tambah RHK yang belum ada.
 */
export async function POST(request: Request) {
  const auth = await autentikasiEkstensi(request);
  if (!auth.ok) return NextResponse.json({ galat: auth.galat, kode: auth.kode }, { status: auth.status });

  const body = await request.json().catch(() => null);
  const hasil = Masukan.safeParse(body);
  if (!hasil.success) {
    const isu = hasil.error.issues[0];
    return NextResponse.json({ galat: `Data RHK portal tidak valid (${isu?.path.join(".")}: ${isu?.message}).` }, { status: 400 });
  }
  const { tahun, mode, pegawai, rhk } = hasil.data;

  if (mode === "gabung") {
    const { data: rencanaAktif } = await auth.supabase
      .from("rencana_skp")
      .select("id")
      .eq("tahun", tahun)
      .eq("status", "aktif")
      .maybeSingle();

    if (rencanaAktif?.id) {
      const { data: rhkAda, error: errBaca } = await auth.supabase
        .from("rhk")
        .select("id, code, jenis, title, urutan")
        .eq("rencana_id", rencanaAktif.id);

      if (errBaca) {
        return NextResponse.json({ galat: "Gagal membaca daftar RHK aktif." }, { status: 500 });
      }

      const judulAda = new Set((rhkAda ?? []).map((r) => normalisasiJudulRhk(String(r.title || ""))));
      const maxNo: Record<"Utama" | "Tambahan", number> = { Utama: 0, Tambahan: 0 };
      let urutanMax = 0;

      for (const r of rhkAda ?? []) {
        const u = Number(r.urutan ?? 0);
        if (u > urutanMax) urutanMax = u;
        const m = /^([UT])-(\d+)$/i.exec(String(r.code || ""));
        if (m) {
          const jenis = m[1].toUpperCase() === "U" ? "Utama" : "Tambahan";
          const nomor = Number(m[2]);
          if (nomor > maxNo[jenis]) maxNo[jenis] = nomor;
        }
      }

      const sisip: Record<string, unknown>[] = [];
      let dilewati = 0;

      for (const r of rhk) {
        const norm = normalisasiJudulRhk(r.title);
        if (!norm || judulAda.has(norm)) {
          dilewati++;
          continue;
        }
        judulAda.add(norm);
        maxNo[r.jenis] += 1;
        urutanMax += 1;
        const kodeBaru = `${r.jenis === "Utama" ? "U" : "T"}-${maxNo[r.jenis]}`;
        const indikatorTerstruktur = r.indikator.map((teks) => ({
          teks,
          aspek: ["kuantitas"],
          target: null,
          jenisBukti: [],
          catatan: "Ditambahkan dari portal OSDM",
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
      }

      if (sisip.length) {
        const { error: errInsert } = await auth.supabase.from("rhk").insert(sisip);
        if (errInsert) {
          console.error("tambah RHK gabung gagal", errInsert);
          return NextResponse.json({ galat: "Gagal menambahkan RHK baru ke Rencana SKP." }, { status: 500 });
        }
      }

      return NextResponse.json({
        id: rencanaAktif.id,
        jumlahRhk: sisip.length,
        ditambahkan: sisip.length,
        dilewati,
        mode: "gabung",
      });
    }
  }

  const draf: DrafRencana = {
    dokumenDikenali: true,
    tahun,
    periode: `1 Januari – 31 Desember ${tahun}`,
    pendekatan: "Kuantitatif",
    instansi: null,
    pegawai: {
      nama: pegawai?.nama ?? null,
      nip: pegawai?.nip ?? null,
      pangkatGol: pegawai?.pangkatGol ?? null,
      jabatan: pegawai?.jabatan ?? null,
      unitKerja: pegawai?.unitKerja ?? null,
    },
    pejabatPenilai: { nama: null, nip: null, pangkatGol: null, jabatan: null, unitKerja: null },
    periodeEvaluasi: "triwulanan",
    rhk: rhk.map((r) => ({
      code: r.code,
      jenis: r.jenis,
      title: r.title,
      shortTitle: (r.shortTitle || r.title.replace(/\s*\(Penugasan dari[^)]*\)\s*/gi, "")).trim().slice(0, 60),
      penugasanDari: r.penugasanDari,
      indikator: r.indikator.map((teks) => ({
        teks,
        aspek: ["kuantitas"],
        target: null,
        jenisBukti: [],
        catatan: "Diimpor dari portal OSDM",
      })),
      targetDeskripsi: "",
      defaultSatuan: "Dokumen",
    })),
    perilaku: [],
    lampiran: { dukunganSumberDaya: [], skemaPertanggungjawaban: [], konsekuensi: [] },
    hitungan: {
      rhkUtamaDiDokumen: rhk.filter((r) => r.jenis === "Utama").length,
      rhkTambahanDiDokumen: rhk.filter((r) => r.jenis === "Tambahan").length,
    },
    peringatan: [],
    dokumenLain: [],
  };

  const simpan = await simpanRencanaDariDraf(auth.supabase, auth.user.id, draf);
  if (!simpan.ok) return NextResponse.json({ galat: simpan.galat }, { status: simpan.status });
  return NextResponse.json({
    id: simpan.id,
    jumlahRhk: simpan.jumlahRhk,
    diarsipkan: simpan.diarsipkan,
    pindah: simpan.pindah,
    mode: "ganti",
  });
}
