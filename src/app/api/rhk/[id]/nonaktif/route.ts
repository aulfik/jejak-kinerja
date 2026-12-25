import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { DAFTAR_TW, rapikanAlasan, type TW } from "@/lib/pohon";
import { SkemaUuid } from "@/lib/validasi";

const twSah = (p: unknown): p is TW => typeof p === "string" && (DAFTAR_TW as string[]).includes(p);

// Tandai RHK tidak aktif pada satu triwulan beserta alasannya (atau perbarui alasannya).
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!SkemaUuid.safeParse(id).success) {
    return NextResponse.json({ galat: "ID RHK tidak valid." }, { status: 400 });
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const body = await request.json().catch(() => null);
  if (!twSah(body?.periode)) return NextResponse.json({ galat: "Triwulan tidak valid." }, { status: 400 });
  const alasan = rapikanAlasan(body?.alasan);
  if (!alasan) return NextResponse.json({ galat: "Tulis alasan 3–300 karakter." }, { status: 400 });

  const { data: rhk } = await supabase.from("rhk").select("id").eq("id", id).maybeSingle();
  if (!rhk) return NextResponse.json({ galat: "RHK tidak ditemukan." }, { status: 404 });

  const { error } = await supabase
    .from("rhk_nonaktif")
    .upsert({ rhk_id: id, periode: body.periode, user_id: user.id, alasan }, { onConflict: "rhk_id,periode" });
  if (error) return NextResponse.json({ galat: "Gagal menyimpan." }, { status: 500 });
  return NextResponse.json({ periode: body.periode, alasan });
}

// Aktifkan lagi: hapus tanda tidak aktif pada satu triwulan.
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!SkemaUuid.safeParse(id).success) {
    return NextResponse.json({ galat: "ID RHK tidak valid." }, { status: 400 });
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const periode = new URL(request.url).searchParams.get("periode");
  if (!twSah(periode)) return NextResponse.json({ galat: "Triwulan tidak valid." }, { status: 400 });

  const { error } = await supabase.from("rhk_nonaktif").delete().eq("rhk_id", id).eq("periode", periode);
  if (error) return NextResponse.json({ galat: "Gagal menghapus." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
