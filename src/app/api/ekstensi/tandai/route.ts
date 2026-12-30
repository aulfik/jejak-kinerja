import { NextResponse } from "next/server";
import { autentikasiEkstensi } from "@/lib/ekstensi";
import { ambilSlotRateLimit, BATAS_EKSTENSI_RINGAN } from "@/lib/rate-limit";

const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PETA_TABEL = {
  log: "logs",
  realisasi: "realisasi",
  rencana_aksi: "rencana_aksi",
  bukti_dukung: "bukti_dukung",
} as const;

type JenisEntitasTandai = keyof typeof PETA_TABEL;

/**
 * Tandai (atau batalkan tanda) entitas sudah dimasukkan pengguna ke portal (`diinput_portal_at`).
 * Mendukung bentuk lama `{ logId, sudah }` dan bentuk baru `{ jenis, id, sudah }`.
 */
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
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body.sudah !== "boolean") {
      return NextResponse.json({ galat: "Data tidak valid." }, { status: 400 });
    }

    let jenis: JenisEntitasTandai | null = null;
    let id: string | null = null;

    if (typeof body.jenis === "string" && body.jenis in PETA_TABEL && typeof body.id === "string") {
      jenis = body.jenis as JenisEntitasTandai;
      id = body.id;
    } else if (typeof body.logId === "string") {
      jenis = "log";
      id = body.logId;
    }

    if (!jenis || !id || !POLA_UUID.test(id)) {
      return NextResponse.json({ galat: "Data tidak valid." }, { status: 400 });
    }

    const tabel = PETA_TABEL[jenis];
    const { data, error } = await auth.supabase
      .from(tabel)
      .update({ diinput_portal_at: body.sudah ? new Date().toISOString() : null })
      .eq("id", id)
      .select("id, diinput_portal_at")
      .maybeSingle();
    if (error) return NextResponse.json({ galat: "Gagal menyimpan tanda." }, { status: 500 });
    if (!data) return NextResponse.json({ galat: "Data tidak ditemukan." }, { status: 404 });
    return NextResponse.json({ id: data.id, jenis, diinputPortalAt: data.diinput_portal_at });
  } finally {
    slot.lepas();
  }
}
