import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { SkemaPersona } from "@/lib/persona-skema";

// Simpan persona asisten milik pengguna. Body null = kembali ke bawaan.
export async function PATCH(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const body = await request.json().catch(() => undefined);
  let persona = null;
  if (body !== null) {
    const hasil = SkemaPersona.safeParse(body);
    if (!hasil.success) return NextResponse.json({ galat: "Isian persona tidak valid." }, { status: 400 });
    // Simpan hanya field yang diisi.
    persona = Object.fromEntries(Object.entries(hasil.data).filter(([, v]) => v !== null && v !== ""));
  }

  const { error } = await supabase.from("profiles").update({ persona }).eq("id", user.id);
  if (error) return NextResponse.json({ galat: "Gagal menyimpan persona." }, { status: 500 });
  return NextResponse.json({ persona });
}
