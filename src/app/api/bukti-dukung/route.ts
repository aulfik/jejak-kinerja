import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { PERIODE, PERIODE_SEMUA } from "@/lib/periode";
import { BATAS_KARAKTER_PORTAL_BKN, normalisasiUrlBkn } from "@/lib/portal";
import { ambilSlotRateLimit, BATAS_EKSTENSI_RINGAN } from "@/lib/rate-limit";

const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SkemaBuat = z.object({
  rhkId: z.string().uuid(),
  indikatorKunci: z.string().trim().max(120).optional().default(""),
  periode: z.enum(PERIODE_SEMUA),
  tahun: z.number().int().min(2020).max(2100),
  nama: z.string().trim().min(1).max(BATAS_KARAKTER_PORTAL_BKN.namaBuktiDukung),
  url: z.string().trim().min(1).max(BATAS_KARAKTER_PORTAL_BKN.urlBuktiDukung),
  logId: z.string().uuid().nullable().optional(),
});

const SkemaUbah = z
  .object({
    id: z.string().uuid(),
    nama: z.string().trim().min(1).max(BATAS_KARAKTER_PORTAL_BKN.namaBuktiDukung).optional(),
    url: z.string().trim().min(1).max(BATAS_KARAKTER_PORTAL_BKN.urlBuktiDukung).optional(),
    logId: z.string().uuid().nullable().optional(),
    indikatorKunci: z.string().trim().max(120).optional(),
  })
  .refine(
    (v) =>
      v.nama !== undefined ||
      v.url !== undefined ||
      v.logId !== undefined ||
      v.indikatorKunci !== undefined,
    { message: "Tidak ada perubahan yang dikirim." },
  );

function formatBaris(row: Record<string, unknown>) {
  return {
    id: row.id as string,
    rhkId: row.rhk_id as string,
    indikatorKunci: (row.indikator_kunci as string | null) ?? "",
    periode: row.periode as string,
    tahun: Number(row.tahun),
    nama: row.nama as string,
    url: row.url as string,
    logId: (row.log_id as string | null) ?? null,
    eksternalId: (row.eksternal_id as string | null) ?? null,
    diinputPortalAt: (row.diinput_portal_at as string | null) ?? null,
    createdAt: (row.created_at as string | null) ?? null,
    updatedAt: (row.updated_at as string | null) ?? null,
  };
}

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const slot = ambilSlotRateLimit(BATAS_EKSTENSI_RINGAN, `bd-get:${user.id}`);
  if (!slot.ok) {
    return NextResponse.json(
      { galat: slot.pesan },
      { status: 429, headers: { "Retry-After": String(slot.retryAfterDetik) } },
    );
  }

  try {
    const sp = new URL(request.url).searchParams;
    const rhkId = sp.get("rhkId")?.trim() ?? "";
    const rencanaId = sp.get("rencanaId")?.trim() ?? "";
    const periode = sp.get("periode")?.trim() ?? "";
    const tahunRaw = sp.get("tahun")?.trim() ?? "";

    if (rhkId && !POLA_UUID.test(rhkId)) {
      return NextResponse.json({ galat: "Parameter rhkId tidak valid." }, { status: 400 });
    }
    if (rencanaId && !POLA_UUID.test(rencanaId)) {
      return NextResponse.json({ galat: "Parameter rencanaId tidak valid." }, { status: 400 });
    }
    if (periode && !(PERIODE_SEMUA as readonly string[]).includes(periode)) {
      return NextResponse.json({ galat: "Parameter periode tidak valid." }, { status: 400 });
    }
    let tahun: number | null = null;
    if (tahunRaw) {
      const n = Number(tahunRaw);
      if (!Number.isInteger(n) || n < 2020 || n > 2100) {
        return NextResponse.json({ galat: "Parameter tahun tidak valid." }, { status: 400 });
      }
      tahun = n;
    }

    let filterRhkIds: string[] | null = null;
    if (rencanaId && !rhkId) {
      const { data: rhks } = await supabase.from("rhk").select("id").eq("rencana_id", rencanaId);
      filterRhkIds = (rhks ?? []).map((r) => r.id as string);
      if (filterRhkIds.length === 0) return NextResponse.json({ items: [] });
    }

    let kueri = supabase
      .from("bukti_dukung")
      .select(
        "id, rhk_id, indikator_kunci, periode, tahun, nama, url, log_id, eksternal_id, diinput_portal_at, created_at, updated_at",
      )
      .order("created_at", { ascending: true });

    if (rhkId) kueri = kueri.eq("rhk_id", rhkId);
    else if (filterRhkIds) kueri = kueri.in("rhk_id", filterRhkIds);
    if (periode) kueri = kueri.eq("periode", periode);
    if (tahun !== null) kueri = kueri.eq("tahun", tahun);

    const { data, error } = await kueri;
    if (error) return NextResponse.json({ galat: "Gagal memuat daftar bukti dukung." }, { status: 500 });
    return NextResponse.json({ items: (data ?? []).map((r) => formatBaris(r as Record<string, unknown>)) });
  } finally {
    slot.lepas();
  }
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const slot = ambilSlotRateLimit(BATAS_EKSTENSI_RINGAN, `bd-post:${user.id}`);
  if (!slot.ok) {
    return NextResponse.json(
      { galat: slot.pesan },
      { status: 429, headers: { "Retry-After": String(slot.retryAfterDetik) } },
    );
  }

  try {
    const parsed = SkemaBuat.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      const isu = parsed.error.issues[0];
      return NextResponse.json(
        { galat: `Data bukti dukung tidak valid (${isu?.path.join(".") || "body"}: ${isu?.message}).` },
        { status: 400 },
      );
    }
    const m = parsed.data;
    const hasilUrl = normalisasiUrlBkn(m.url);
    if (!hasilUrl.ok) {
      return NextResponse.json({ galat: hasilUrl.pesan }, { status: 400 });
    }

    const { data: rhk } = await supabase
      .from("rhk")
      .select("id, rencana_skp!inner(status, tahun, portal)")
      .eq("id", m.rhkId)
      .maybeSingle();
    if (!rhk) return NextResponse.json({ galat: "RHK tidak ditemukan." }, { status: 404 });
    const rel = (rhk as { rencana_skp?: { status?: string; tahun?: number; portal?: string } | { status?: string; tahun?: number; portal?: string }[] }).rencana_skp;
    const meta = Array.isArray(rel) ? rel[0] : rel;
    if (!meta || meta.status !== "aktif" || meta.tahun !== m.tahun) {
      return NextResponse.json(
        { galat: "Bukti dukung hanya dapat ditambahkan pada RHK milik SKP aktif tahun yang sama." },
        { status: 400 },
      );
    }
    if (meta.portal !== "bkn" && !(PERIODE as readonly string[]).includes(m.periode)) {
      return NextResponse.json(
        { galat: "Periode ini hanya berlaku untuk Rencana SKP e-Kinerja BKN." },
        { status: 400 },
      );
    }

    if (m.logId) {
      const { data: logRow } = await supabase
        .from("logs")
        .select("id")
        .eq("id", m.logId)
        .eq("user_id", user.id)
        .maybeSingle();
      if (!logRow) {
        return NextResponse.json({ galat: "Log rujukan tidak ditemukan." }, { status: 400 });
      }
    }

    const { data, error } = await supabase
      .from("bukti_dukung")
      .insert({
        user_id: user.id,
        rhk_id: m.rhkId,
        indikator_kunci: m.indikatorKunci,
        periode: m.periode,
        tahun: m.tahun,
        nama: m.nama,
        url: hasilUrl.url,
        log_id: m.logId ?? null,
      })
      .select(
        "id, rhk_id, indikator_kunci, periode, tahun, nama, url, log_id, eksternal_id, diinput_portal_at, created_at, updated_at",
      )
      .single();

    if (error || !data) {
      return NextResponse.json({ galat: "Gagal menyimpan bukti dukung." }, { status: 500 });
    }
    const item = formatBaris(data as Record<string, unknown>);
    return NextResponse.json({ id: item.id, item });
  } finally {
    slot.lepas();
  }
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const slot = ambilSlotRateLimit(BATAS_EKSTENSI_RINGAN, `bd-patch:${user.id}`);
  if (!slot.ok) {
    return NextResponse.json(
      { galat: slot.pesan },
      { status: 429, headers: { "Retry-After": String(slot.retryAfterDetik) } },
    );
  }

  try {
    const parsed = SkemaUbah.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      const isu = parsed.error.issues[0];
      return NextResponse.json(
        { galat: `Perubahan bukti dukung tidak valid (${isu?.path.join(".") || "body"}: ${isu?.message}).` },
        { status: 400 },
      );
    }
    const m = parsed.data;
    const ubah: Record<string, unknown> = {};
    if (m.nama !== undefined) ubah.nama = m.nama;
    if (m.indikatorKunci !== undefined) ubah.indikator_kunci = m.indikatorKunci;
    if (m.url !== undefined) {
      const hasilUrl = normalisasiUrlBkn(m.url);
      if (!hasilUrl.ok) {
        return NextResponse.json({ galat: hasilUrl.pesan }, { status: 400 });
      }
      ubah.url = hasilUrl.url;
    }
    if (m.logId !== undefined) {
      if (m.logId) {
        const { data: logRow } = await supabase
          .from("logs")
          .select("id")
          .eq("id", m.logId)
          .eq("user_id", user.id)
          .maybeSingle();
        if (!logRow) {
          return NextResponse.json({ galat: "Log rujukan tidak ditemukan." }, { status: 400 });
        }
      }
      ubah.log_id = m.logId;
    }

    const { data, error } = await supabase
      .from("bukti_dukung")
      .update(ubah)
      .eq("id", m.id)
      .eq("user_id", user.id)
      .select(
        "id, rhk_id, indikator_kunci, periode, tahun, nama, url, log_id, eksternal_id, diinput_portal_at, created_at, updated_at",
      )
      .maybeSingle();

    if (error) return NextResponse.json({ galat: "Gagal memperbarui bukti dukung." }, { status: 500 });
    if (!data) return NextResponse.json({ galat: "Bukti dukung tidak ditemukan." }, { status: 404 });
    return NextResponse.json({ item: formatBaris(data as Record<string, unknown>) });
  } finally {
    slot.lepas();
  }
}

export async function DELETE(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const slot = ambilSlotRateLimit(BATAS_EKSTENSI_RINGAN, `bd-del:${user.id}`);
  if (!slot.ok) {
    return NextResponse.json(
      { galat: slot.pesan },
      { status: 429, headers: { "Retry-After": String(slot.retryAfterDetik) } },
    );
  }

  try {
    const spId = new URL(request.url).searchParams.get("id")?.trim() ?? "";
    let id = spId;
    if (!id) {
      const body = await request.json().catch(() => null);
      if (body && typeof body === "object" && typeof (body as { id?: unknown }).id === "string") {
        id = (body as { id: string }).id.trim();
      }
    }
    if (!POLA_UUID.test(id)) {
      return NextResponse.json({ galat: "ID bukti dukung tidak valid." }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("bukti_dukung")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id)
      .select("id")
      .maybeSingle();

    if (error) return NextResponse.json({ galat: "Gagal menghapus bukti dukung." }, { status: 500 });
    if (!data) return NextResponse.json({ galat: "Bukti dukung tidak ditemukan." }, { status: 404 });
    return NextResponse.json({ ok: true, id: data.id });
  } finally {
    slot.lepas();
  }
}
