import { NextResponse } from "next/server";
import { SkemaKoreksiKredit } from "@/lib/admin";
import { wajibAdminApi } from "@/lib/admin-server";

export async function POST(request: Request) {
  const auth = await wajibAdminApi();
  if (!auth.ok) return auth.response;

  const masukan = SkemaKoreksiKredit.safeParse(await request.json().catch(() => null));
  if (!masukan.success) {
    return NextResponse.json({ galat: masukan.error.issues[0]?.message || "Isian koreksi kredit tidak valid." }, { status: 400 });
  }

  const { email, jumlah, keterangan } = masukan.data;
  const { data, error } = await auth.supabase.rpc("panel_admin_koreksi_kredit", {
    p_email: email,
    p_jumlah: jumlah,
    p_keterangan: keterangan,
  });

  if (error) {
    const tidakAda = /tidak ditemukan/i.test(error.message);
    return NextResponse.json(
      { galat: tidakAda ? `Pengguna ${email} tidak ditemukan.` : "Gagal mengoreksi kredit." },
      { status: tidakAda ? 404 : 500 },
    );
  }

  return NextResponse.json(data);
}
