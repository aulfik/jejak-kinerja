import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { SkemaDrafRencana } from "@/lib/ai/impor";
import { simpanRencanaDariDraf } from "@/lib/rencana-server";

// Simpan draf Rencana SKP yang sudah dikonfirmasi pengguna sebagai versi aktif.
// Versi aktif lama untuk tahun yang sama diarsipkan, tidak dihapus.
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const hasil = SkemaDrafRencana.safeParse(body);
  if (!hasil.success) {
    return NextResponse.json({ galat: "Data Rencana SKP tidak lengkap." }, { status: 400 });
  }
  const draf = hasil.data;
  if (draf.rhk.length > 100 || JSON.stringify(draf).length > 150_000) {
    return NextResponse.json({ galat: "Draf Rencana SKP terlalu besar." }, { status: 400 });
  }

  const simpan = await simpanRencanaDariDraf(supabase, user.id, draf);
  if (!simpan.ok) return NextResponse.json({ galat: simpan.galat }, { status: simpan.status });
  return NextResponse.json({ id: simpan.id, jumlahRhk: simpan.jumlahRhk, pindah: simpan.pindah });
}
