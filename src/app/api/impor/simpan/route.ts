import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { SkemaDrafRencana } from "@/lib/ai/impor";
import { simpanRencanaDariDraf, type OpsiSimpanRencana } from "@/lib/rencana-server";

// Simpan draf Rencana SKP yang sudah dikonfirmasi pengguna sebagai versi aktif.
// Mode `revisi` mengarsipkan target SKP; mode `skp_baru` menambah SKP aktif baru di tahun yang sama.
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") {
    return NextResponse.json({ galat: "Data Rencana SKP tidak lengkap." }, { status: 400 });
  }

  const kandidatDraf =
    body.draf && typeof body.draf === "object" ? body.draf : body;
  const hasil = SkemaDrafRencana.safeParse(kandidatDraf);
  if (!hasil.success) {
    return NextResponse.json({ galat: "Data Rencana SKP tidak lengkap." }, { status: 400 });
  }
  const draf = hasil.data;
  if (draf.rhk.length > 100 || JSON.stringify(draf).length > 150_000) {
    return NextResponse.json({ galat: "Draf Rencana SKP terlalu besar." }, { status: 400 });
  }

  const modeSimpan =
    body.modeSimpan === "skp_baru"
      ? "skp_baru"
      : body.modeSimpan === "revisi"
        ? "revisi"
        : undefined;
  const rencanaIdTarget =
    typeof body.rencanaIdTarget === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.rencanaIdTarget)
      ? body.rencanaIdTarget
      : undefined;

  const opsi: OpsiSimpanRencana | undefined =
    modeSimpan || rencanaIdTarget ? { modeSimpan, rencanaIdTarget } : undefined;

  const simpan = await simpanRencanaDariDraf(supabase, user.id, draf, opsi);
  if (!simpan.ok) return NextResponse.json({ galat: simpan.galat }, { status: simpan.status });
  return NextResponse.json({ id: simpan.id, jumlahRhk: simpan.jumlahRhk, pindah: simpan.pindah });
}
