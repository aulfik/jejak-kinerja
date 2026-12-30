import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { rapikanProfil } from "@/lib/profil";

// Ubah profil pegawai (nama, NIP, jabatan, unit kerja, instansi).
export async function PATCH(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const hasil = rapikanProfil(await request.json().catch(() => null));
  if (!hasil.ok) return NextResponse.json({ galat: hasil.galat }, { status: 400 });

  const { data, error } = await supabase
    .from("profiles")
    .update(hasil.nilai)
    .eq("id", user.id)
    .select("nama, nip, jabatan, unit_kerja, instansi, portal_bawaan")
    .maybeSingle();
  if (error || !data) return NextResponse.json({ galat: "Gagal menyimpan profil." }, { status: 500 });
  return NextResponse.json({ profil: data });
}
