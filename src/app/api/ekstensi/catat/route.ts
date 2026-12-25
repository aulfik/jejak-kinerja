import { NextResponse } from "next/server";
import { z } from "zod";
import { jalankanCatat } from "@/lib/catat-server";
import { autentikasiEkstensi } from "@/lib/ekstensi";
import { ambilSlotRateLimit, BATAS_AI_PENGGUNA } from "@/lib/rate-limit";

export const maxDuration = 120;

const SkemaCatatEkstensi = z.object({
  pesan: z.string().trim().min(2, "Cerita kegiatan terlalu singkat.").max(4000, "Maksimal 4.000 karakter."),
});

export async function POST(request: Request) {
  const auth = await autentikasiEkstensi(request);
  if (!auth.ok) {
    return NextResponse.json({ galat: auth.galat, kode: auth.kode }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = SkemaCatatEkstensi.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { galat: parsed.error.issues[0]?.message ?? "Pesan tidak valid." },
      { status: 400 },
    );
  }

  const slot = ambilSlotRateLimit(BATAS_AI_PENGGUNA, auth.user.id);
  if (!slot.ok) {
    return NextResponse.json(
      { galat: slot.pesan },
      { status: 429, headers: { "Retry-After": String(slot.retryAfterDetik) } },
    );
  }

  try {
    const hasil = await jalankanCatat({
      supabase: auth.supabase,
      userId: auth.user.id,
      pesan: parsed.data.pesan,
      bearerToken: auth.token,
      saluran: "ekstensi",
    });

    if (!hasil.ok) {
      return NextResponse.json(
        {
          galat: hasil.galat,
          ...(hasil.kreditHabis !== undefined ? { kreditHabis: hasil.kreditHabis } : {}),
          ...(hasil.saldo !== undefined ? { saldo: hasil.saldo } : {}),
          ...(hasil.perkiraan !== undefined ? { perkiraan: hasil.perkiraan } : {}),
        },
        { status: hasil.status },
      );
    }

    return NextResponse.json({
      ok: true,
      pesanId: hasil.pesanId ?? null,
      draf: hasil.draf,
      ...(hasil.tanpaKuota ? { tanpaKuota: true } : {}),
    });
  } finally {
    slot.lepas();
  }
}
