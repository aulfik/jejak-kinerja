import { NextResponse } from "next/server";
import { z } from "zod";
import { autentikasiEkstensi } from "@/lib/ekstensi";
import { PERIODE_SEMUA } from "@/lib/periode";
import { BATAS_KARAKTER_PORTAL_BKN, normalisasiUrlBkn } from "@/lib/portal";
import { ambilSlotRateLimit, BATAS_EKSTENSI_IMPOR } from "@/lib/rate-limit";

const ItemBuktiDukung = z.object({
  rhkId: z.string().uuid(),
  indikatorKunci: z.string().trim().max(120).optional().default(""),
  nama: z.string().trim().min(1).max(BATAS_KARAKTER_PORTAL_BKN.namaBuktiDukung),
  url: z.string().trim().min(1).max(BATAS_KARAKTER_PORTAL_BKN.urlBuktiDukung),
  logId: z.string().uuid().nullable().optional().default(null),
  eksternalId: z.string().trim().max(64).nullable().optional().default(null),
});

const Masukan = z.object({
  tahun: z.number().int().min(2020).max(2100),
  periode: z.enum(PERIODE_SEMUA),
  items: z.array(ItemBuktiDukung).min(1).max(200),
});

/** Impor atau sinkronisasi tautan Bukti Dukung dari e-Kinerja BKN dengan deduplikasi `eksternal_id`. */
export async function POST(request: Request) {
  const auth = await autentikasiEkstensi(request);
  if (!auth.ok) return NextResponse.json({ galat: auth.galat, kode: auth.kode }, { status: auth.status });
  const { supabase, user } = auth;

  const slot = ambilSlotRateLimit(BATAS_EKSTENSI_IMPOR, `ext-impor-bd:${user.id}`);
  if (!slot.ok) {
    return NextResponse.json(
      { galat: slot.pesan },
      { status: 429, headers: { "Retry-After": String(slot.retryAfterDetik) } },
    );
  }

  try {
    const parsed = Masukan.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      const isu = parsed.error.issues[0];
      return NextResponse.json(
        { galat: `Data bukti dukung tidak valid (${isu?.path.join(".")}: ${isu?.message}).` },
        { status: 400 },
      );
    }
    const { tahun, periode, items } = parsed.data;

    const ternormalisasi: Array<z.infer<typeof ItemBuktiDukung> & { urlNormal: string }> = [];
    for (const item of items) {
      const hasilUrl = normalisasiUrlBkn(item.url);
      if (!hasilUrl.ok) {
        return NextResponse.json({ galat: `${item.nama}: ${hasilUrl.pesan}` }, { status: 400 });
      }
      ternormalisasi.push({ ...item, urlNormal: hasilUrl.url });
    }

    const ids = [...new Set(ternormalisasi.map((x) => x.rhkId))];
    const { data: sah } = await supabase
      .from("rhk")
      .select("id, rencana_skp!inner(tahun, status)")
      .in("id", ids)
      .eq("rencana_skp.status", "aktif")
      .eq("rencana_skp.tahun", tahun);
    const idSah = new Set((sah ?? []).map((r) => r.id as string));
    if (ids.some((id) => !idSah.has(id))) {
      return NextResponse.json(
        { galat: `RHK tidak ditemukan pada Rencana SKP aktif ${tahun}.` },
        { status: 404 },
      );
    }

    const eksIds = [...new Set(ternormalisasi.map((x) => x.eksternalId).filter((v): v is string => Boolean(v)))];
    const petaEks = new Map<string, string>();
    if (eksIds.length) {
      const { data: ada } = await supabase
        .from("bukti_dukung")
        .select("id, eksternal_id")
        .eq("user_id", user.id)
        .in("eksternal_id", eksIds);
      for (const r of ada ?? []) {
        if (r.eksternal_id) petaEks.set(r.eksternal_id as string, r.id as string);
      }
    }

    const { data: adaTanpaEks } = await supabase
      .from("bukti_dukung")
      .select("id, rhk_id, indikator_kunci, url")
      .in("rhk_id", ids)
      .eq("periode", periode)
      .eq("tahun", tahun);
    const petaUrl = new Map<string, string>();
    for (const r of adaTanpaEks ?? []) {
      petaUrl.set(`${r.rhk_id}::${(r.indikator_kunci as string | null) ?? ""}::${r.url}`, r.id as string);
    }

    let ditambahkan = 0;
    let diperbarui = 0;
    const sekarang = new Date().toISOString();

    for (const item of ternormalisasi) {
      const kunciUrl = `${item.rhkId}::${item.indikatorKunci}::${item.urlNormal}`;
      const idEksisting = (item.eksternalId && petaEks.get(item.eksternalId)) || petaUrl.get(kunciUrl) || null;
      if (idEksisting) {
        const { error } = await supabase
          .from("bukti_dukung")
          .update({
            rhk_id: item.rhkId,
            indikator_kunci: item.indikatorKunci,
            periode,
            tahun,
            nama: item.nama,
            url: item.urlNormal,
            ...(item.logId ? { log_id: item.logId } : {}),
            ...(item.eksternalId ? { eksternal_id: item.eksternalId } : {}),
            diinput_portal_at: sekarang,
          })
          .eq("id", idEksisting)
          .eq("user_id", user.id);
        if (error) {
          console.error("perbarui bukti dukung ekstensi gagal", error);
          return NextResponse.json({ galat: "Gagal memperbarui bukti dukung." }, { status: 500 });
        }
        diperbarui += 1;
        continue;
      }

      const { data: baru, error } = await supabase
        .from("bukti_dukung")
        .insert({
          user_id: user.id,
          rhk_id: item.rhkId,
          indikator_kunci: item.indikatorKunci,
          periode,
          tahun,
          nama: item.nama,
          url: item.urlNormal,
          log_id: item.logId ?? null,
          eksternal_id: item.eksternalId ?? null,
          diinput_portal_at: sekarang,
        })
        .select("id")
        .single();
      if (error || !baru) {
        console.error("simpan bukti dukung ekstensi gagal", error);
        return NextResponse.json({ galat: "Gagal menyimpan bukti dukung." }, { status: 500 });
      }
      if (item.eksternalId) petaEks.set(item.eksternalId, baru.id as string);
      petaUrl.set(kunciUrl, baru.id as string);
      ditambahkan += 1;
    }

    return NextResponse.json({
      tersimpan: ditambahkan + diperbarui,
      ditambahkan,
      diperbarui,
      periode,
      tahun,
    });
  } finally {
    slot.lepas();
  }
}
