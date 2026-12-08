import { NextResponse } from "next/server";
import { SkemaKlaimTertunda } from "@/lib/admin";
import { wajibAdminApi } from "@/lib/admin-server";

export async function POST(request: Request) {
  const auth = await wajibAdminApi();
  if (!auth.ok) return auth.response;

  const masukan = SkemaKlaimTertunda.safeParse(await request.json().catch(() => null));
  if (!masukan.success) {
    return NextResponse.json(
      { galat: masukan.error.issues[0]?.message || "Isian klaim tidak valid." },
      { status: 400 },
    );
  }

  const { id, email } = masukan.data;
  const { data, error } = await auth.supabase.rpc("panel_admin_klaim_tertunda", {
    p_id: id,
    p_email_tujuan: email,
  });

  if (error) {
    const tidakAda = /tidak ditemukan/i.test(error.message);
    return NextResponse.json(
      {
        galat: tidakAda
          ? error.message
          : /sudah diproses/i.test(error.message)
            ? error.message
            : "Gagal mengklaim pembayaran tertunda.",
      },
      { status: tidakAda ? 404 : 400 },
    );
  }

  return NextResponse.json(data);
}
