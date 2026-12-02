import { NextResponse } from "next/server";
import { z } from "zod";
import { ambilSlotRateLimit, BATAS_WEBHOOK_UJI } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { serviceSupabase } from "@/lib/supabase/service";
import { kirimSatuWebhook } from "@/lib/webhook-server";

const SkemaUji = z.object({
  id: z.string().uuid("ID endpoint webhook tidak valid."),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const slot = ambilSlotRateLimit(BATAS_WEBHOOK_UJI, user.id);
  if (!slot.ok) {
    return NextResponse.json(
      { galat: slot.pesan },
      { status: 429, headers: { "Retry-After": String(slot.retryAfterDetik) } },
    );
  }

  try {
    const parsed = SkemaUji.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { galat: parsed.error.issues[0]?.message ?? "Permintaan uji webhook tidak valid." },
        { status: 400 },
      );
    }

    const svc = serviceSupabase();
    if (!svc) {
      return NextResponse.json({ galat: "Layanan webhook belum tersedia." }, { status: 503 });
    }

    const { data: ep, error } = await svc
      .from("webhook_endpoint")
      .select("id, user_id, nama, url, secret_ciphertext, gagal_beruntun")
      .eq("id", parsed.data.id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (error || !ep) {
      return NextResponse.json({ galat: "Endpoint webhook tidak ditemukan." }, { status: 404 });
    }

    const hasil = await kirimSatuWebhook({
      supabase: svc,
      endpoint: {
        id: ep.id as string,
        user_id: ep.user_id as string,
        url: ep.url as string,
        secret_ciphertext: ep.secret_ciphertext as string,
        gagal_beruntun: Number(ep.gagal_beruntun ?? 0),
      },
      event: "webhook.uji",
      payload: {
        pesan: "Pengiriman uji koneksi dari Jejak Kinerja berhasil mencapai endpoint Anda.",
        endpointId: ep.id,
        endpointNama: ep.nama,
      },
      ringkasan: `Uji koneksi: ${String(ep.nama)}`,
      maxPercobaan: 1,
    });

    return NextResponse.json(hasil);
  } finally {
    slot.lepas();
  }
}
