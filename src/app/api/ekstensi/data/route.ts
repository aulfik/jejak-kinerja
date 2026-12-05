import { NextResponse } from "next/server";
import { autentikasiEkstensi } from "@/lib/ekstensi";
import { tautanBukti } from "@/lib/bukti";
import { hariIniJakarta, rentangPeriode, triwulanDari } from "@/lib/periode";
import { pilihTahun } from "@/lib/tahun";
import { DAFTAR_TW, type TW } from "@/lib/pohon";

// Data untuk ekstensi: RHK aktif, log terlaksana satu triwulan, dan realisasi tersimpan triwulan itu.
// Log terjadwal (setelah hari ini) tidak dikirim: log harian di portal diisi setelah kegiatan terlaksana.
export async function GET(request: Request) {
  const auth = await autentikasiEkstensi(request);
  if (!auth.ok) return NextResponse.json({ galat: auth.galat, kode: auth.kode }, { status: auth.status });
  const { supabase, user, saldo } = auth;

  const hariIni = hariIniJakarta();
  const twParam = new URL(request.url).searchParams.get("tw");
  const tw: TW = (DAFTAR_TW as string[]).includes(twParam ?? "") ? (twParam as TW) : triwulanDari(hariIni);

  // Ekstensi tidak membawa cookie: tahun dari ?tahun bila sah, kalau tidak aturan bawaan pilihTahun.
  const { data: semuaRencana } = await supabase.from("rencana_skp").select("id, tahun").eq("status", "aktif");
  const { tahun } = pilihTahun({
    cookie: new URL(request.url).searchParams.get("tahun"),
    denganRencana: (semuaRencana ?? []).map((r) => r.tahun as number),
    hariIni,
  });
  const rencana = (semuaRencana ?? []).find((r) => r.tahun === tahun);
  if (!rencana) {
    return NextResponse.json({ galat: "Belum ada Rencana SKP aktif di Jejak Kinerja.", kode: "rencana" }, { status: 409 });
  }

  const { mulai, akhir } = rentangPeriode(tw, rencana.tahun);
  const batas = akhir < hariIni ? akhir : hariIni;

  const [{ data: rhk }, { data: profil }] = await Promise.all([
    supabase.from("rhk").select("id, code, title, short_title, indikator, link_bukti").eq("rencana_id", rencana.id).order("urutan"),
    supabase.from("profiles").select("folder_drive_utama").maybeSingle(),
  ]);
  const daftarRhk = rhk ?? [];
  const ids = daftarRhk.map((r) => r.id);
  const folderUtama = profil?.folder_drive_utama ?? null;
  const petaRhk = new Map(daftarRhk.map((r) => [r.id, r]));

  const [{ data: logs }, { data: ringkasTahun }, { data: realisasi }] = await Promise.all([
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
      ? supabase.from("realisasi").select("rhk_id, teks").in("rhk_id", ids).eq("periode", tw).eq("tahun", rencana.tahun)
      : Promise.resolve({ data: [] as { rhk_id: string; teks: string }[] }),
  ]);

  return NextResponse.json({
    pengguna: { email: user.email, saldo },
    tahun: rencana.tahun,
    tw,
    rhk: daftarRhk.map((r) => ({
      id: r.id,
      code: r.code,
      title: r.title,
      shortTitle: r.short_title,
      indikator: (r.indikator as string[]) ?? [],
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
    realisasi: (realisasi ?? [])
      .filter((x) => x.teks.trim())
      .map((x) => {
        const r = petaRhk.get(x.rhk_id)!;
        return {
          rhkId: x.rhk_id,
          rhkCode: r.code,
          title: r.title,
          teks: x.teks,
          tautanBukti: tautanBukti({}, r.link_bukti, folderUtama)?.tautan ?? null,
        };
      }),
  });
}
