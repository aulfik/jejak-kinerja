import { NextResponse } from "next/server";
import { SkemaCatatPembayaran } from "@/lib/admin";
import { wajibAdminApi } from "@/lib/admin-server";

export async function POST(request: Request) {
  const auth = await wajibAdminApi();
  if (!auth.ok) return auth.response;

  const masukan = SkemaCatatPembayaran.safeParse(await request.json().catch(() => null));
  if (!masukan.success) {
    return NextResponse.json({ galat: masukan.error.issues[0]?.message || "Isian pembayaran tidak valid." }, { status: 400 });
  }

  const { email, paket, kredit, nominal, metode, referensi, idempotencyKey } = masukan.data;
  const { data, error } = await auth.supabase.rpc("panel_admin_catat_pembayaran", {
    p_email: email,
    p_paket: paket,
    p_kredit: kredit,
    p_nominal: nominal,
    p_metode: metode,
    p_referensi: referensi ?? null,
    p_idempotency_key: idempotencyKey ?? null,
  });

  if (error) {
    const tidakAda = /tidak ditemukan/i.test(error.message);
    const duplikat = error.code === "23505" || /duplicate key/i.test(error.message);
    if (duplikat) {
      return NextResponse.json(
        { galat: "Pembayaran dengan referensi atau kunci idempotensi ini sudah pernah dicatat." },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { galat: tidakAda ? `Pengguna ${email} tidak ditemukan.` : "Gagal mencatat pembayaran." },
      { status: tidakAda ? 404 : 500 },
    );
  }

  return NextResponse.json(data);
}
