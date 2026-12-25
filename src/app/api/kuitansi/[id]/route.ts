import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { buatKuitansiPdf, sanitasiNamaBerkasKuitansi } from "@/lib/kuitansi";
import { SkemaUuid } from "@/lib/validasi";

// Kuitansi PDF satu pembayaran. RLS dan filter user_id memastikan pengguna hanya mengunduh pembayarannya sendiri.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!SkemaUuid.safeParse(id).success) {
    return NextResponse.json({ galat: "Kuitansi tidak ditemukan." }, { status: 404 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const [{ data: bayar, error: errBayar }, { data: profil, error: errProfil }] = await Promise.all([
    supabase
      .from("pembayaran")
      .select("nomor, paket, kredit, nominal, metode, referensi, created_at")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase.from("profiles").select("nama, nip").eq("id", user.id).maybeSingle(),
  ]);
  if (errBayar || errProfil) {
    return NextResponse.json({ galat: "Gagal memuat kuitansi." }, { status: 500 });
  }
  if (!bayar) return NextResponse.json({ galat: "Kuitansi tidak ditemukan." }, { status: 404 });

  const pdf = await buatKuitansiPdf({
    nomor: bayar.nomor,
    tanggal: bayar.created_at,
    namaPembayar: profil?.nama || user.email || "-",
    email: user.email ?? "-",
    nip: profil?.nip ?? null,
    paket: bayar.paket,
    kredit: bayar.kredit,
    nominal: bayar.nominal,
    metode: bayar.metode,
    referensi: bayar.referensi,
  });
  const berkas = sanitasiNamaBerkasKuitansi(bayar.nomor);
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${berkas}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
