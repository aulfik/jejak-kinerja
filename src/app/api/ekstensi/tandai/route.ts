import { NextResponse } from "next/server";
import { autentikasiEkstensi } from "@/lib/ekstensi";
import { ambilSlotRateLimit, BATAS_EKSTENSI_RINGAN } from "@/lib/rate-limit";

// Tandai (atau batalkan tanda) log sudah dimasukkan pengguna ke portal. Hanya kolom ini yang diubah.
export async function POST(request: Request) {
  const auth = await autentikasiEkstensi(request);
  if (!auth.ok) return NextResponse.json({ galat: auth.galat, kode: auth.kode }, { status: auth.status });

  const slot = ambilSlotRateLimit(BATAS_EKSTENSI_RINGAN, `ext-tandai:${auth.user.id}`);
  if (!slot.ok) {
    return NextResponse.json(
      { galat: slot.pesan },
      { status: 429, headers: { "Retry-After": String(slot.retryAfterDetik) } },
    );
  }

  try {
    const body = await request.json().catch(() => null);
    const logId = typeof body?.logId === "string" && /^[0-9a-f-]{36}$/i.test(body.logId) ? body.logId : null;
    if (!logId || typeof body?.sudah !== "boolean") {
      return NextResponse.json({ galat: "Data tidak valid." }, { status: 400 });
    }

    const { data, error } = await auth.supabase
      .from("logs")
      .update({ diinput_portal_at: body.sudah ? new Date().toISOString() : null })
      .eq("id", logId)
      .select("id, diinput_portal_at")
      .maybeSingle();
    if (error) return NextResponse.json({ galat: "Gagal menyimpan tanda." }, { status: 500 });
    if (!data) return NextResponse.json({ galat: "Log tidak ditemukan." }, { status: 404 });
    return NextResponse.json({ id: data.id, diinputPortalAt: data.diinput_portal_at });
  } finally {
    slot.lepas();
  }
}
