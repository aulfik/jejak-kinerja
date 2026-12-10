import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { rapikanFolder } from "@/lib/bukti";

// Ubah folder bukti (Drive) atau judul singkat satu RHK milik pengguna.
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ galat: "Data permintaan tidak valid." }, { status: 400 });
  }

  const patch: { link_bukti?: string | null; short_title?: string } = {};

  if ("linkBukti" in body) {
    const folder = rapikanFolder(body.linkBukti);
    if (!folder.ok) return NextResponse.json({ galat: folder.galat }, { status: 400 });
    patch.link_bukti = folder.nilai;
  }

  if ("shortTitle" in body) {
    const singkat = typeof body.shortTitle === "string" ? body.shortTitle.replace(/\s+/g, " ").trim() : "";
    if (!singkat) return NextResponse.json({ galat: "Judul singkat wajib diisi." }, { status: 400 });
    if (singkat.length > 100) {
      return NextResponse.json({ galat: "Judul singkat maksimal 100 karakter." }, { status: 400 });
    }
    patch.short_title = singkat;
  }

  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ galat: "Tidak ada perubahan yang dikirim." }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("rhk")
    .update(patch)
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id, link_bukti, short_title")
    .maybeSingle();
  if (error) return NextResponse.json({ galat: "Gagal menyimpan perubahan RHK." }, { status: 500 });
  if (!data) return NextResponse.json({ galat: "RHK tidak ditemukan." }, { status: 404 });
  return NextResponse.json({ linkBukti: data.link_bukti, shortTitle: data.short_title });
}
