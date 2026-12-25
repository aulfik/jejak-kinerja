import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { BATAS_BARIS_IMPOR } from "@/lib/impor-log";
import { catatNotifikasiImporLog } from "@/lib/notifikasi-server";
import { SkemaTanggalIso } from "@/lib/validasi";

const Tanggal = SkemaTanggalIso;

async function pengguna() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

// Log yang sudah ada pada rentang tanggal impor, untuk menandai kemungkinan duplikat di pratinjau.
export async function GET(request: Request) {
  const { supabase, user } = await pengguna();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });
  const q = new URL(request.url).searchParams;
  const mulai = Tanggal.safeParse(q.get("mulai"));
  const akhir = Tanggal.safeParse(q.get("akhir"));
  if (!mulai.success || !akhir.success) return NextResponse.json({ galat: "Rentang tanggal tidak valid." }, { status: 400 });
  const { data } = await supabase
    .from("logs")
    .select("tanggal, nama_aktivitas")
    .gte("tanggal", mulai.data)
    .lte("tanggal", akhir.data)
    .limit(5000);
  return NextResponse.json({ logs: data ?? [] });
}

const Baris = z.object({
  tanggal: Tanggal,
  rhkId: z.string().uuid().nullable(),
  namaAktivitas: z.string().trim().min(1).max(300),
  deskripsi: z.string().trim().min(1).max(2000),
  kuantitas: z.number().min(0).max(1_000_000).nullable(),
  satuan: z.string().trim().max(50).nullable(),
  dokumenPendukung: z.array(z.string().trim().min(1).max(200)).max(20),
  linkBukti: z.string().url().startsWith("https://").max(500).nullable(),
});

const Masukan = z.object({ baris: z.array(Baris).min(1).max(BATAS_BARIS_IMPOR) });

/**
 * Simpan banyak log sekaligus. RHK harus dari Rencana SKP aktif tahun tanggal log; tahun tanpa Rencana SKP →
 * menunggu RHK. Baris yang tidak sah dilaporkan per indeks, baris lain tetap tersimpan.
 */
export async function POST(request: Request) {
  const { supabase, user } = await pengguna();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const masukan = Masukan.safeParse(await request.json().catch(() => null));
  if (!masukan.success) {
    const isu = masukan.error.issues[0];
    return NextResponse.json({ galat: `Data impor tidak valid (${isu?.path.join(".")}: ${isu?.message}).` }, { status: 400 });
  }
  const { baris } = masukan.data;

  const tahunList = [...new Set(baris.map((b) => Number(b.tanggal.slice(0, 4))))];
  const { data: rhk } = await supabase
    .from("rhk")
    .select("id, rencana_skp!inner(tahun, status)")
    .eq("rencana_skp.status", "aktif")
    .in("rencana_skp.tahun", tahunList);
  const rhkTahun = new Map((rhk ?? []).map((r) => [r.id as string, (r.rencana_skp as unknown as { tahun: number }).tahun]));
  const tahunBerencana = new Set(rhkTahun.values());

  const ditolak: { indeks: number; galat: string }[] = [];
  const sisip: Record<string, unknown>[] = [];
  baris.forEach((b, i) => {
    const tahun = Number(b.tanggal.slice(0, 4));
    if (b.rhkId) {
      if (rhkTahun.get(b.rhkId) !== tahun) return ditolak.push({ indeks: i, galat: `RHK bukan dari Rencana SKP ${tahun}.` });
    } else if (tahunBerencana.has(tahun)) {
      return ditolak.push({ indeks: i, galat: "Pilih RHK untuk kegiatan ini." });
    }
    sisip.push({
      user_id: user.id,
      rhk_id: b.rhkId,
      menunggu_rhk: !b.rhkId,
      tanggal: b.tanggal,
      nama_aktivitas: b.namaAktivitas,
      deskripsi: b.deskripsi,
      kuantitas: b.kuantitas,
      satuan: b.satuan,
      dokumen_pendukung: b.dokumenPendukung,
      link_bukti: b.linkBukti,
      is_holiday: false,
    });
  });

  let tersimpan = 0;
  if (sisip.length) {
    const { data, error } = await supabase.from("logs").insert(sisip).select("id");
    if (error) {
      console.error("impor log gagal", error);
      return NextResponse.json({ galat: "Log gagal disimpan. Tidak ada yang tersimpan; coba lagi.", ditolak }, { status: 500 });
    }
    tersimpan = data?.length ?? 0;
  }
  if (tersimpan > 0) {
    await catatNotifikasiImporLog(supabase, user.id, tersimpan, tahunList.sort().join(", "));
  }
  const menunggu = sisip.filter((s) => s.menunggu_rhk).length;
  return NextResponse.json({ tersimpan, menunggu, ditolak });
}
