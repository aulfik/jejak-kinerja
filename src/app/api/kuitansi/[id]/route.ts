import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { buatKuitansiPdf } from "@/lib/kuitansi";

// Kuitansi PDF satu pembayaran. RLS memastikan pengguna hanya bisa mengunduh pembayarannya sendiri.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ galat: "Kuitansi tidak ditemukan." }, { status: 404 });

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const [{ data: bayar }, { data: profil }] = await Promise.all([
    supabase.from("pembayaran").select("nomor, paket, kredit, nominal, metode, referensi, created_at").eq("id", id).maybeSingle(),
    supabase.from("profiles").select("nama, nip").eq("id", user.id).maybeSingle(),
  ]);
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
  const berkas = `kuitansi-${bayar.nomor.replace(/\//g, "-")}.pdf`;
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${berkas}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
