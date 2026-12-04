import { NextResponse } from "next/server";
import { ambilSlotRateLimit, BATAS_AI_PENGGUNA } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { MAKS_UKURAN_AUDIO_BYTES } from "@/lib/transkrip";
import { transkripAudioServer } from "@/lib/transkrip-server";

export const maxDuration = 60;

const MAKS_BODY_TRANSKRIP_BYTES = 11 * 1024 * 1024;

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAKS_BODY_TRANSKRIP_BYTES) {
    return NextResponse.json({ galat: "Ukuran permintaan terlalu besar." }, { status: 413 });
  }

  const slot = ambilSlotRateLimit(BATAS_AI_PENGGUNA, user.id);
  if (!slot.ok) {
    return NextResponse.json(
      { galat: slot.pesan },
      { status: 429, headers: { "Retry-After": String(slot.retryAfterDetik) } },
    );
  }

  try {
    const form = await request.formData().catch(() => null);
    if (!form) {
      return NextResponse.json({ galat: "Unggah berkas audio dengan multipart/form-data." }, { status: 400 });
    }

    const audio = form.get("audio");
    if (!(audio instanceof File) || audio.size === 0) {
      return NextResponse.json({ galat: "Rekaman suara kosong." }, { status: 400 });
    }
    if (audio.size > MAKS_UKURAN_AUDIO_BYTES) {
      return NextResponse.json({ galat: "Ukuran rekaman suara maksimal 10 MB." }, { status: 400 });
    }

    const buffer = Buffer.from(await audio.arrayBuffer());
    const hasil = await transkripAudioServer({
      buffer,
      namaBerkas: audio.name,
      mimeType: audio.type,
      supabase,
      userId: user.id,
      saluran: "web",
    });

    if (!hasil.ok) {
      return NextResponse.json({ galat: hasil.galat }, { status: hasil.status });
    }

    return NextResponse.json({ ok: true, teks: hasil.teks, model: hasil.model });
  } finally {
    slot.lepas();
  }
}
