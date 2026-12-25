import { NextResponse } from "next/server";
import { z } from "zod";
import { asalPublik } from "@/lib/asal";
import { PAKET_KREDIT, tautanBayarPaket } from "@/lib/kredit";
import { buatInvoiceMayar, mayarCheckoutApiAktif } from "@/lib/mayar";
import { ambilSlotRateLimit, BATAS_CHECKOUT } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";

const SkemaCheckout = z.object({
  paket: z.string().trim().min(2).max(80),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.email) {
    return NextResponse.json({ galat: "Silakan masuk dulu sebelum membeli paket kredit." }, { status: 401 });
  }

  const slot = ambilSlotRateLimit(BATAS_CHECKOUT, user.id);
  if (!slot.ok) {
    return NextResponse.json(
      { galat: slot.pesan },
      { status: 429, headers: { "Retry-After": String(slot.retryAfterDetik) } },
    );
  }

  try {
    const masukan = SkemaCheckout.safeParse(await request.json().catch(() => null));
    if (!masukan.success) {
      return NextResponse.json({ galat: "Pilihan paket tidak valid." }, { status: 400 });
    }

    const paket = PAKET_KREDIT.find((p) => p.nama === masukan.data.paket);
    if (!paket) {
      return NextResponse.json({ galat: "Paket kredit tidak dikenal." }, { status: 404 });
    }

    if (mayarCheckoutApiAktif()) {
      try {
        const { data: profil } = await supabase
          .from("profiles")
          .select("nama")
          .eq("id", user.id)
          .maybeSingle();

        const nama =
          (typeof profil?.nama === "string" && profil.nama.trim()) ||
          (typeof user.user_metadata?.full_name === "string" && user.user_metadata.full_name.trim()) ||
          user.email;

        const redirectUrl = `${asalPublik(request)}/langganan?bayar=selesai`;
        const invoice = await buatInvoiceMayar({
          nama,
          email: user.email,
          paket,
          redirectUrl,
        });
        return NextResponse.json({ url: invoice.link, sumber: "api" });
      } catch (err) {
        console.error("buatInvoiceMayar gagal, jatuh ke tautan statis", err);
      }
    }

    const tautan = tautanBayarPaket(paket.nama);
    if (!tautan) {
      return NextResponse.json(
        { galat: "Tautan pembayaran belum tersedia untuk paket ini." },
        { status: 503 },
      );
    }

    return NextResponse.json({ url: tautan, sumber: "tautan" });
  } finally {
    slot.lepas();
  }
}
