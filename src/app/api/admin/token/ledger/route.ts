import { NextResponse } from "next/server";
import { z } from "zod";
import { wajibAdminApi } from "@/lib/admin-server";
import { SkemaTambahLedger } from "@/lib/token-admin";

export async function POST(request: Request) {
  const auth = await wajibAdminApi();
  if (!auth.ok) return auth.response;

  const parsed = SkemaTambahLedger.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ galat: parsed.error.issues[0]?.message ?? "Data ledger tidak valid." }, { status: 400 });
  }

  const d = parsed.data;
  const nominalIdr =
    d.nominalIdr !== undefined && d.nominalIdr !== null
      ? d.nominalIdr
      : d.kursIdr
        ? Math.round(d.jumlahUsd * d.kursIdr)
        : null;

  const { data, error } = await auth.supabase.rpc("panel_admin_tambah_ledger_penyedia", {
    p_penyedia: d.penyedia,
    p_jenis: d.jenis,
    p_jumlah_usd: d.jumlahUsd,
    p_kurs_idr: d.kursIdr ?? null,
    p_nominal_idr: nominalIdr,
    p_referensi: d.referensi ?? null,
    p_catatan: d.catatan ?? null,
    p_tanggal: d.tanggal ?? null,
  });

  if (error) {
    return NextResponse.json({ galat: error.message || "Gagal mencatat ledger penyedia." }, { status: 400 });
  }

  return NextResponse.json({ ledger: data });
}

export async function DELETE(request: Request) {
  const auth = await wajibAdminApi();
  if (!auth.ok) return auth.response;

  const id = new URL(request.url).searchParams.get("id");
  const parsed = z.object({ id: z.string().uuid() }).safeParse({ id });
  if (!parsed.success) {
    return NextResponse.json({ galat: "ID ledger tidak valid." }, { status: 400 });
  }

  const { error } = await auth.supabase.rpc("panel_admin_hapus_ledger_penyedia", { p_id: parsed.data.id });
  if (error) {
    return NextResponse.json({ galat: error.message || "Gagal menghapus entri ledger." }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
