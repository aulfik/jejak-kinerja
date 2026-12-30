import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { ambilSlotRateLimit, BATAS_EKSTENSI_RINGAN } from "@/lib/rate-limit";
import { konteksTahun } from "@/lib/tahun-server";

const SkemaToggle = z.object({
  rencanaId: z.string().uuid().optional(),
  aktif: z.boolean(),
});

/**
 * Mengaktifkan atau menonaktifkan flag `isKinerjaHarian` ("1"/"0") pada `rencana_skp.dokumen`
 * khusus Rencana SKP berportal e-Kinerja BKN milik pengguna.
 */
export async function PATCH(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const slot = ambilSlotRateLimit(BATAS_EKSTENSI_RINGAN, `kh-patch:${user.id}`);
  if (!slot.ok) {
    return NextResponse.json(
      { galat: slot.pesan },
      { status: 429, headers: { "Retry-After": String(slot.retryAfterDetik) } },
    );
  }

  try {
    const parsed = SkemaToggle.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ galat: "Data pengaturan Progress Harian tidak valid." }, { status: 400 });
    }
    const { rencanaId, aktif } = parsed.data;

    let baris: { id: string; portal?: string | null; dokumen: unknown } | null = null;

    if (rencanaId) {
      const { data } = await supabase
        .from("rencana_skp")
        .select("id, portal, dokumen")
        .eq("id", rencanaId)
        .eq("user_id", user.id)
        .eq("status", "aktif")
        .maybeSingle();
      baris = (data as { id: string; portal?: string | null; dokumen: unknown } | null) ?? null;
    } else {
      const ctx = await konteksTahun();
      if (ctx.rencanaId) {
        const { data } = await supabase
          .from("rencana_skp")
          .select("id, portal, dokumen")
          .eq("id", ctx.rencanaId)
          .eq("user_id", user.id)
          .eq("status", "aktif")
          .maybeSingle();
        baris = (data as { id: string; portal?: string | null; dokumen: unknown } | null) ?? null;
      }
      if (!baris) {
        const { data } = await supabase
          .from("rencana_skp")
          .select("id, portal, dokumen")
          .eq("user_id", user.id)
          .eq("status", "aktif")
          .eq("portal", "bkn")
          .eq("tahun", ctx.tahun)
          .order("created_at", { ascending: false })
          .limit(1);
        baris = ((data as { id: string; portal?: string | null; dokumen: unknown }[] | null)?.[0]) ?? null;
      }
    }

    if (!baris) {
      return NextResponse.json({ galat: "Rencana SKP aktif tidak ditemukan." }, { status: 404 });
    }
    if (baris.portal !== "bkn") {
      return NextResponse.json(
        { galat: "Progress Harian hanya berlaku untuk Rencana SKP e-Kinerja BKN." },
        { status: 400 },
      );
    }

    const dokLama =
      baris.dokumen && typeof baris.dokumen === "object"
        ? { ...(baris.dokumen as Record<string, unknown>) }
        : {};
    const nilaiFlag = aktif ? "1" : "0";
    dokLama.isKinerjaHarian = nilaiFlag;

    const { error } = await supabase
      .from("rencana_skp")
      .update({ dokumen: dokLama })
      .eq("id", baris.id)
      .eq("user_id", user.id);
    if (error) {
      return NextResponse.json({ galat: "Gagal menyimpan pengaturan Progress Harian." }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      rencanaId: baris.id,
      isKinerjaHarian: nilaiFlag,
    });
  } finally {
    slot.lepas();
  }
}
