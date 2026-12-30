import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { PERIODE, PERIODE_SEMUA } from "@/lib/periode";
import { BATAS_KARAKTER_PORTAL_BKN, kinerjaHarianAktif } from "@/lib/portal";
import { ambilSlotRateLimit, BATAS_EKSTENSI_RINGAN } from "@/lib/rate-limit";

const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SkemaBuat = z.object({
  rhkId: z.string().uuid(),
  indikatorKunci: z.string().trim().max(120).optional().default(""),
  periode: z.enum(PERIODE_SEMUA),
  tahun: z.number().int().min(2020).max(2100),
  urutan: z.number().int().min(1).max(500).optional(),
  deskripsi: z.string().trim().min(1).max(BATAS_KARAKTER_PORTAL_BKN.rencanaAksi),
  target: z.string().trim().max(BATAS_KARAKTER_PORTAL_BKN.targetRencanaAksi).optional().default(""),
  isTrajectory: z.boolean().optional(),
  targetAngka: z.number().finite().min(0).max(1_000_000_000_000).optional(),
  targetSatuan: z.string().trim().max(25).optional(),
});

const SkemaUbah = z
  .object({
    id: z.string().uuid(),
    deskripsi: z.string().trim().min(1).max(BATAS_KARAKTER_PORTAL_BKN.rencanaAksi).optional(),
    target: z.string().trim().max(BATAS_KARAKTER_PORTAL_BKN.targetRencanaAksi).optional(),
    urutan: z.number().int().min(1).max(500).optional(),
    indikatorKunci: z.string().trim().max(120).optional(),
    isTrajectory: z.boolean().nullable().optional(),
    targetAngka: z.number().finite().min(0).max(1_000_000_000_000).nullable().optional(),
    targetSatuan: z.string().trim().max(25).nullable().optional(),
  })
  .refine(
    (v) =>
      v.deskripsi !== undefined ||
      v.target !== undefined ||
      v.urutan !== undefined ||
      v.indikatorKunci !== undefined ||
      v.isTrajectory !== undefined ||
      v.targetAngka !== undefined ||
      v.targetSatuan !== undefined,
    { message: "Tidak ada perubahan yang dikirim." },
  );

const PESAN_FLAG_KH_NONAKTIF =
  'Kolom Progress Harian hanya berlaku untuk instansi dengan flag is_kinerja_harian == "1".';

const SELECT_KOLOM_RENCANA_AKSI =
  "id, rhk_id, indikator_kunci, periode, tahun, urutan, deskripsi, target, is_trajectory, target_angka, target_satuan, eksternal_id, diinput_portal_at, created_at, updated_at";

function formatBaris(row: Record<string, unknown>) {
  return {
    id: row.id as string,
    rhkId: row.rhk_id as string,
    indikatorKunci: (row.indikator_kunci as string | null) ?? "",
    periode: row.periode as string,
    tahun: Number(row.tahun),
    urutan: Number(row.urutan ?? 1),
    deskripsi: row.deskripsi as string,
    target: (row.target as string | null) ?? "",
    isTrajectory:
      row.is_trajectory === null || row.is_trajectory === undefined ? null : Boolean(row.is_trajectory),
    targetAngka:
      row.target_angka === null || row.target_angka === undefined ? null : Number(row.target_angka),
    targetSatuan: (row.target_satuan as string | null) ?? null,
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

  const slot = ambilSlotRateLimit(BATAS_EKSTENSI_RINGAN, `ra-get:${user.id}`);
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
      const { data: rhks } = await supabase
        .from("rhk")
        .select("id")
        .eq("rencana_id", rencanaId);
      filterRhkIds = (rhks ?? []).map((r) => r.id as string);
      if (filterRhkIds.length === 0) return NextResponse.json({ items: [] });
    }

    let kueri = supabase
      .from("rencana_aksi")
      .select(SELECT_KOLOM_RENCANA_AKSI)
      .order("urutan", { ascending: true })
      .order("created_at", { ascending: true });

    if (rhkId) kueri = kueri.eq("rhk_id", rhkId);
    else if (filterRhkIds) kueri = kueri.in("rhk_id", filterRhkIds);
    if (periode) kueri = kueri.eq("periode", periode);
    if (tahun !== null) kueri = kueri.eq("tahun", tahun);

    const { data, error } = await kueri;
    if (error) return NextResponse.json({ galat: "Gagal memuat daftar rencana aksi." }, { status: 500 });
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

  const slot = ambilSlotRateLimit(BATAS_EKSTENSI_RINGAN, `ra-post:${user.id}`);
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
        { galat: `Data rencana aksi tidak valid (${isu?.path.join(".") || "body"}: ${isu?.message}).` },
        { status: 400 },
      );
    }
    const m = parsed.data;

    const { data: rhk } = await supabase
      .from("rhk")
      .select("id, rencana_skp!inner(status, tahun, portal, dokumen)")
      .eq("id", m.rhkId)
      .maybeSingle();
    if (!rhk) return NextResponse.json({ galat: "RHK tidak ditemukan." }, { status: 404 });
    const rel = (
      rhk as {
        rencana_skp?:
          | { status?: string; tahun?: number; portal?: string; dokumen?: unknown }
          | { status?: string; tahun?: number; portal?: string; dokumen?: unknown }[];
      }
    ).rencana_skp;
    const meta = Array.isArray(rel) ? rel[0] : rel;
    if (!meta || meta.status !== "aktif" || meta.tahun !== m.tahun) {
      return NextResponse.json(
        { galat: "Rencana aksi hanya dapat ditambahkan pada RHK milik SKP aktif tahun yang sama." },
        { status: 400 },
      );
    }
    if (meta.portal !== "bkn" && !(PERIODE as readonly string[]).includes(m.periode)) {
      return NextResponse.json(
        { galat: "Periode ini hanya berlaku untuk Rencana SKP e-Kinerja BKN." },
        { status: 400 },
      );
    }
    const kirimFieldKh =
      m.isTrajectory !== undefined || m.targetAngka !== undefined || m.targetSatuan !== undefined;
    if (kirimFieldKh && !kinerjaHarianAktif(meta.dokumen)) {
      return NextResponse.json({ galat: PESAN_FLAG_KH_NONAKTIF }, { status: 400 });
    }

    let urutan = m.urutan;
    if (urutan === undefined) {
      const { data: terakhir } = await supabase
        .from("rencana_aksi")
        .select("urutan")
        .eq("rhk_id", m.rhkId)
        .eq("indikator_kunci", m.indikatorKunci)
        .eq("periode", m.periode)
        .eq("tahun", m.tahun)
        .order("urutan", { ascending: false })
        .limit(1);
      urutan = ((terakhir?.[0]?.urutan as number | undefined) ?? 0) + 1;
    }

    const { data, error } = await supabase
      .from("rencana_aksi")
      .insert({
        user_id: user.id,
        rhk_id: m.rhkId,
        indikator_kunci: m.indikatorKunci,
        periode: m.periode,
        tahun: m.tahun,
        urutan,
        deskripsi: m.deskripsi,
        target: m.target,
        ...(m.isTrajectory !== undefined ? { is_trajectory: m.isTrajectory } : {}),
        ...(m.targetAngka !== undefined ? { target_angka: m.targetAngka } : {}),
        ...(m.targetSatuan !== undefined ? { target_satuan: m.targetSatuan } : {}),
      })
      .select(SELECT_KOLOM_RENCANA_AKSI)
      .single();

    if (error?.code === "23505") {
      return NextResponse.json(
        { galat: "Nomor urutan rencana aksi sudah dipakai pada indikator dan periode ini." },
        { status: 409 },
      );
    }
    if (error || !data) {
      return NextResponse.json({ galat: "Gagal menyimpan rencana aksi." }, { status: 500 });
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

  const slot = ambilSlotRateLimit(BATAS_EKSTENSI_RINGAN, `ra-patch:${user.id}`);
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
        { galat: `Perubahan rencana aksi tidak valid (${isu?.path.join(".") || "body"}: ${isu?.message}).` },
        { status: 400 },
      );
    }
    const m = parsed.data;
    const kirimFieldKh =
      m.isTrajectory !== undefined || m.targetAngka !== undefined || m.targetSatuan !== undefined;
    if (kirimFieldKh) {
      const { data: targetRa } = await supabase
        .from("rencana_aksi")
        .select("rhk_id")
        .eq("id", m.id)
        .eq("user_id", user.id)
        .maybeSingle();
      if (!targetRa) return NextResponse.json({ galat: "Rencana aksi tidak ditemukan." }, { status: 404 });
      const { data: rhkTarget } = await supabase
        .from("rhk")
        .select("rencana_skp!inner(dokumen)")
        .eq("id", (targetRa as { rhk_id: string }).rhk_id)
        .maybeSingle();
      const rel = (rhkTarget as { rencana_skp?: { dokumen?: unknown } | { dokumen?: unknown }[] } | null)
        ?.rencana_skp;
      const meta = Array.isArray(rel) ? rel[0] : rel;
      if (!kinerjaHarianAktif(meta?.dokumen)) {
        return NextResponse.json({ galat: PESAN_FLAG_KH_NONAKTIF }, { status: 400 });
      }
    }

    const ubah: Record<string, unknown> = {};
    if (m.deskripsi !== undefined) ubah.deskripsi = m.deskripsi;
    if (m.target !== undefined) ubah.target = m.target;
    if (m.urutan !== undefined) ubah.urutan = m.urutan;
    if (m.indikatorKunci !== undefined) ubah.indikator_kunci = m.indikatorKunci;
    if (m.isTrajectory !== undefined) ubah.is_trajectory = m.isTrajectory;
    if (m.targetAngka !== undefined) ubah.target_angka = m.targetAngka;
    if (m.targetSatuan !== undefined) ubah.target_satuan = m.targetSatuan;

    const { data, error } = await supabase
      .from("rencana_aksi")
      .update(ubah)
      .eq("id", m.id)
      .eq("user_id", user.id)
      .select(SELECT_KOLOM_RENCANA_AKSI)
      .maybeSingle();

    if (error?.code === "23505") {
      return NextResponse.json(
        { galat: "Nomor urutan rencana aksi bentrok dengan butir lain." },
        { status: 409 },
      );
    }
    if (error) return NextResponse.json({ galat: "Gagal memperbarui rencana aksi." }, { status: 500 });
    if (!data) return NextResponse.json({ galat: "Rencana aksi tidak ditemukan." }, { status: 404 });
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

  const slot = ambilSlotRateLimit(BATAS_EKSTENSI_RINGAN, `ra-del:${user.id}`);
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
      return NextResponse.json({ galat: "ID rencana aksi tidak valid." }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("rencana_aksi")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id)
      .select("id")
      .maybeSingle();

    if (error) return NextResponse.json({ galat: "Gagal menghapus rencana aksi." }, { status: 500 });
    if (!data) return NextResponse.json({ galat: "Rencana aksi tidak ditemukan." }, { status: 404 });
    return NextResponse.json({ ok: true, id: data.id });
  } finally {
    slot.lepas();
  }
}
