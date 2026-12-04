import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { BATAS_JUMLAH, ingatanKeMarkdown, type Ingatan } from "@/lib/ingatan";
import { SkemaIngatanBaru } from "@/lib/ingatan-skema";

const KOLOM = "id, jenis, isi, sumber, skill, aktif, berlaku_sampai, updated_at";

// Daftar ingatan pengguna. ?format=md atau ?format=json → unduhan (hak akses data pribadi).
export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const { data, error } = await supabase.from("ingatan").select(KOLOM).order("updated_at", { ascending: false });
  if (error) return NextResponse.json({ galat: "Gagal membaca ingatan." }, { status: 500 });
  const semua = (data ?? []) as Ingatan[];

  const format = new URL(request.url).searchParams.get("format");
  if (format === "md" || format === "json") {
    const isi = format === "md" ? ingatanKeMarkdown(semua) : JSON.stringify(semua, null, 2);
    return new NextResponse(isi, {
      headers: {
        "Content-Type": format === "md" ? "text/markdown; charset=utf-8" : "application/json",
        "Content-Disposition": `attachment; filename="ingatan-jejak-kinerja.${format}"`,
        "Cache-Control": "private, no-store",
      },
    });
  }
  return NextResponse.json({ ingatan: semua }, { headers: { "Cache-Control": "private, no-store" } });
}

// Tambah satu butir (manual, usulan AI yang disetujui, atau usulan dari koreksi).
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const masukan = SkemaIngatanBaru.safeParse(await request.json().catch(() => null));
  if (!masukan.success) return NextResponse.json({ galat: "Isi ingatan 3–300 karakter." }, { status: 400 });

  const { count } = await supabase.from("ingatan").select("id", { count: "exact", head: true }).eq("user_id", user.id);
  if ((count ?? 0) >= BATAS_JUMLAH) {
    return NextResponse.json(
      { galat: `Ingatan sudah penuh (${BATAS_JUMLAH} butir). Hapus yang tidak perlu dulu.` },
      { status: 400 },
    );
  }

  const { data, error } = await supabase
    .from("ingatan")
    .upsert({ user_id: user.id, ...masukan.data }, { onConflict: "user_id,isi" })
    .select(KOLOM)
    .single();
  if (error || !data) return NextResponse.json({ galat: "Gagal menyimpan ingatan." }, { status: 500 });
  return NextResponse.json({ ingatan: data });
}
