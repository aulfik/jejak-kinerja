import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { BATAS_BUTIR } from "@/lib/ingatan";
import { SkemaTanggalIso, SkemaUuid } from "@/lib/validasi";

const Ubah = z.object({
  isi: z.string().trim().min(3).max(BATAS_BUTIR).optional(),
  jenis: z.enum(["pengguna", "pelajaran"]).optional(),
  aktif: z.boolean().optional(),
  berlaku_sampai: SkemaTanggalIso.nullable().optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!SkemaUuid.safeParse(id).success) {
    return NextResponse.json({ galat: "ID ingatan tidak valid." }, { status: 400 });
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const masukan = Ubah.safeParse(await request.json().catch(() => null));
  if (!masukan.success || Object.keys(masukan.data).length === 0) {
    return NextResponse.json({ galat: "Isian tidak valid." }, { status: 400 });
  }
  const { data, error } = await supabase
    .from("ingatan")
    .update(masukan.data)
    .eq("id", id)
    .select("id, jenis, isi, sumber, skill, aktif, berlaku_sampai, updated_at")
    .maybeSingle();
  if (error?.code === "23505") return NextResponse.json({ galat: "Ingatan yang sama sudah ada." }, { status: 400 });
  if (error || !data) return NextResponse.json({ galat: "Ingatan tidak ditemukan." }, { status: 404 });
  return NextResponse.json({ ingatan: data });
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!SkemaUuid.safeParse(id).success) {
    return NextResponse.json({ galat: "ID ingatan tidak valid." }, { status: 400 });
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });
  const { error, count } = await supabase.from("ingatan").delete({ count: "exact" }).eq("id", id);
  if (error || !count) return NextResponse.json({ galat: "Ingatan tidak ditemukan." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
