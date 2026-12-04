import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ galat: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  if (body.konfirmasi !== "HAPUS") {
    return NextResponse.json(
      { galat: "Ketik konfirmasi 'HAPUS' untuk melanjutkan penghapusan akun." },
      { status: 400 },
    );
  }

  // Panggil RPC database yang berjalan sebagai security definer
  const { error } = await supabase.rpc("hapus_akun_saya");
  if (error) {
    console.error("Gagal menghapus akun:", error);
    return NextResponse.json(
      { galat: "Gagal menghapus akun dan data. Silakan hubungi admin." },
      { status: 500 },
    );
  }

  // Bersihkan sesi Supabase di browser
  await supabase.auth.signOut();

  const res = NextResponse.json({ ok: true });
  res.cookies.delete({ name: "jk_drive_oauth", path: "/api/integrasi/drive" });
  return res;
}
