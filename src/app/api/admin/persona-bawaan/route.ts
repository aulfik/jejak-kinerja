import { NextResponse } from "next/server";
import { SkemaPersona } from "@/lib/persona-skema";
import { wajibAdminApi } from "@/lib/admin-server";

export async function PATCH(request: Request) {
  const auth = await wajibAdminApi();
  if (!auth.ok) return auth.response;

  const masukan = SkemaPersona.safeParse(await request.json().catch(() => null));
  if (!masukan.success) {
    return NextResponse.json({ galat: "Isian persona bawaan tidak valid." }, { status: 400 });
  }

  const nilai: Record<string, string> = {};
  for (const [k, v] of Object.entries(masukan.data)) {
    if (v) nilai[k] = v;
  }

  const { data, error } = await auth.supabase.rpc("panel_admin_simpan_persona_bawaan", {
    p_nilai: nilai,
  });

  if (error) {
    return NextResponse.json({ galat: "Gagal menyimpan persona bawaan." }, { status: 500 });
  }

  return NextResponse.json({ persona: data ?? nilai });
}
