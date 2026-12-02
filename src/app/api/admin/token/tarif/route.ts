import { NextResponse } from "next/server";
import { z } from "zod";
import { wajibAdminApi } from "@/lib/admin-server";
import { SkemaTarifModel } from "@/lib/token-admin";

export async function POST(request: Request) {
  const auth = await wajibAdminApi();
  if (!auth.ok) return auth.response;

  const parsed = SkemaTarifModel.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ galat: parsed.error.issues[0]?.message ?? "Data tarif tidak valid." }, { status: 400 });
  }

  const d = parsed.data;
  const { data, error } = await auth.supabase.rpc("panel_admin_simpan_tarif_model", {
    p_penyedia: d.penyedia,
    p_model: d.model,
    p_harga_input_1m: d.hargaInput1m,
    p_harga_cache_1m: d.hargaCache1m,
    p_harga_output_1m: d.hargaOutput1m,
    p_catatan: d.catatan ?? null,
  });

  if (error) {
    return NextResponse.json({ galat: error.message || "Gagal menyimpan tarif model." }, { status: 400 });
  }

  return NextResponse.json({ tarif: data });
}

export async function PUT() {
  const auth = await wajibAdminApi();
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.supabase.rpc("panel_admin_hitung_ulang_biaya_ai");
  if (error) {
    return NextResponse.json({ galat: error.message || "Gagal menghitung ulang biaya riwayat." }, { status: 500 });
  }

  return NextResponse.json({ terubah: data ?? 0 });
}

export async function DELETE(request: Request) {
  const auth = await wajibAdminApi();
  if (!auth.ok) return auth.response;

  const id = new URL(request.url).searchParams.get("id");
  const parsed = z.object({ id: z.string().uuid() }).safeParse({ id });
  if (!parsed.success) {
    return NextResponse.json({ galat: "ID tarif tidak valid." }, { status: 400 });
  }

  const { error } = await auth.supabase.rpc("panel_admin_hapus_tarif_model", { p_id: parsed.data.id });
  if (error) {
    return NextResponse.json({ galat: error.message || "Gagal menghapus tarif model." }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
