import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { GalatAI, GalatDibatalkan } from "@/lib/ai/klien";
import { SkemaDrafRencana } from "@/lib/ai/impor";
import { BATAS_SUMBER, mintaRevisiRencana } from "@/lib/ai/revisi-rencana";
import { SkemaRiwayat } from "@/lib/chat-revisi";
import { konteksPengguna } from "@/lib/konteks-pengguna";
import { siapkanKreditAtauTolak } from "@/lib/kredit-server";
import { redaksiSensitif } from "@/lib/privasi";
import { ambilSlotRateLimit, BATAS_AI_PENGGUNA } from "@/lib/rate-limit";

export const maxDuration = 300;

const Masukan = z.object({
  draf: SkemaDrafRencana,
  sumber: z.string().max(BATAS_SUMBER).nullable(),
  pesan: z.string().trim().min(1).max(4000),
  riwayat: SkemaRiwayat,
});

// Perbaiki draf Rencana SKP (belum tersimpan) lewat chat. Kredit dipotong sesuai token; tidak menyimpan apa pun.
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const masukan = Masukan.safeParse(await request.json().catch(() => null));
  if (!masukan.success) {
    return NextResponse.json({ galat: "Pesan kosong atau draf tidak valid." }, { status: 400 });
  }
  const m = masukan.data;
  if (m.draf.rhk.length > 100 || JSON.stringify(m.draf).length > 150_000) {
    return NextResponse.json({ galat: "Draf Rencana SKP terlalu besar." }, { status: 400 });
  }

  const slot = ambilSlotRateLimit(BATAS_AI_PENGGUNA, user.id);
  if (!slot.ok) {
    return NextResponse.json(
      { galat: slot.pesan },
      { status: 429, headers: { "Retry-After": String(slot.retryAfterDetik) } },
    );
  }

  try {
    const persona = (await konteksPengguna(supabase, user.id, "revisi-rencana")).teks;
    const permintaanId = crypto.randomUUID();
    const kredit = await siapkanKreditAtauTolak(supabase, "revisi_rencana", permintaanId);
    if (!kredit.ok) return kredit.response;

    const hasil = await mintaRevisiRencana({
      permintaanId,
      supabase,
      userId: user.id,
      draf: m.draf,
      sumber: m.sumber ? redaksiSensitif(m.sumber) : null,
      permintaan: m.pesan,
      riwayat: m.riwayat,
      signal: request.signal,
      kunciAktifTerikat: kredit.kunciAktif,
      persona,
    });
    return NextResponse.json(hasil);
  } catch (e) {
    if (e instanceof GalatDibatalkan || request.signal.aborted) {
      return NextResponse.json({ galat: "Revisi rencana dibatalkan.", dibatalkan: true }, { status: 499 });
    }
    const pesan = e instanceof GalatAI ? e.message : "Draf Rencana SKP belum bisa diperbaiki. Coba kirim ulang permintaan Anda.";
    if (!(e instanceof GalatAI)) console.error("revisi rencana gagal", e);
    return NextResponse.json({ galat: pesan }, { status: 502 });
  } finally {
    slot.lepas();
  }
}
