import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { rapikanFolder } from "@/lib/bukti";

// Ubah folder bukti (Drive) satu RHK milik pengguna.
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const folder = rapikanFolder(body?.linkBukti);
  if (!folder.ok) return NextResponse.json({ galat: folder.galat }, { status: 400 });

  const { data, error } = await supabase
    .from("rhk")
    .update({ link_bukti: folder.nilai })
    .eq("id", id)
    .select("id, link_bukti")
    .maybeSingle();
  if (error) return NextResponse.json({ galat: "Gagal menyimpan folder." }, { status: 500 });
  if (!data) return NextResponse.json({ galat: "RHK tidak ditemukan." }, { status: 404 });
  return NextResponse.json({ linkBukti: data.link_bukti });
}
