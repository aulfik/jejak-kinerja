import { NextResponse } from "next/server";
import { z } from "zod";
import { autentikasiEkstensi } from "@/lib/ekstensi";
import { ambilSlotRateLimit, BATAS_EKSTENSI_IMPOR } from "@/lib/rate-limit";
import { PERIODE, PERIODE_SEMUA } from "@/lib/periode";
import { BATAS_KARAKTER_PORTAL_BKN } from "@/lib/portal";

const ItemRealisasi = z
  .object({
    rhkId: z.string().uuid(),
    indikatorKunci: z.string().trim().max(120).optional().default(""),
    teks: z.string().trim().min(1).max(10000).optional(),
    sumberData: z.string().trim().max(BATAS_KARAKTER_PORTAL_BKN.sumberData).nullable().optional(),
    umpanBalikAtasan: z.string().trim().max(2000).nullable().optional(),
    linkBukti: z.string().trim().url().startsWith("https://").max(500).nullable().optional(),
  })
  .refine(
    (v) =>
      v.teks !== undefined ||
      v.sumberData !== undefined ||
      v.umpanBalikAtasan !== undefined ||
      v.linkBukti !== undefined,
    {
      message: "Pilih minimal narasi realisasi, sumber data, umpan balik, atau tautan bukti.",
    },
  );

const Masukan = z.object({
  tahun: z.number().int().min(2020).max(2100),
  periode: z.enum(PERIODE_SEMUA),
  items: z.array(ItemRealisasi).min(1).max(200),
});

/**
 * Impor atau perbarui Realisasi dari portal OSDM maupun e-Kinerja BKN ke Jejak Kinerja.
 * Seluruh rhkId diverifikasi kepemilikannya melalui RLS sebelum upsert.
 */
export async function POST(request: Request) {
  const auth = await autentikasiEkstensi(request);
  if (!auth.ok) return NextResponse.json({ galat: auth.galat, kode: auth.kode }, { status: auth.status });
  const { supabase, user } = auth;

  const slot = ambilSlotRateLimit(BATAS_EKSTENSI_IMPOR, `ext-impor-realisasi:${user.id}`);
  if (!slot.ok) {
    return NextResponse.json(
      { galat: slot.pesan },
      { status: 429, headers: { "Retry-After": String(slot.retryAfterDetik) } },
    );
  }

  try {
    const masukan = Masukan.safeParse(await request.json().catch(() => null));
    if (!masukan.success) {
      const isu = masukan.error.issues[0];
      return NextResponse.json(
        { galat: `Data realisasi tidak valid (${isu?.path.join(".")}: ${isu?.message}).` },
        { status: 400 },
      );
    }
    const { tahun, periode, items } = masukan.data;

    const ids = [...new Set(items.map((x) => x.rhkId))];
    const { data: sah } = await supabase
      .from("rhk")
      .select("id, rencana_skp!inner(tahun, status, portal)")
      .in("id", ids)
      .eq("rencana_skp.status", "aktif")
      .eq("rencana_skp.tahun", tahun);

    const petaPortal = new Map<string, string>();
    for (const r of sah ?? []) {
      const rel = (r as { rencana_skp?: { portal?: string } | { portal?: string }[] }).rencana_skp;
      const meta = Array.isArray(rel) ? rel[0] : rel;
      petaPortal.set(r.id as string, meta?.portal === "bkn" ? "bkn" : "osdm");
    }

    const tidakSah = ids.filter((id) => !petaPortal.has(id));
    if (tidakSah.length) {
      return NextResponse.json(
        { galat: `RHK tidak ditemukan pada Rencana SKP aktif ${tahun}.` },
        { status: 404 },
      );
    }

    const periodeStandar = (PERIODE as readonly string[]).includes(periode);
    for (const item of items) {
      const portal = petaPortal.get(item.rhkId);
      if (portal !== "bkn" && !periodeStandar) {
        return NextResponse.json(
          { galat: `Periode ${periode} hanya berlaku untuk Rencana SKP e-Kinerja BKN.` },
          { status: 400 },
        );
      }
      if (portal === "bkn" && item.teks !== undefined && item.teks.length > BATAS_KARAKTER_PORTAL_BKN.realisasi) {
        return NextResponse.json(
          {
            galat: `Realisasi e-Kinerja BKN maksimal ${BATAS_KARAKTER_PORTAL_BKN.realisasi} karakter (ditemukan ${item.teks.length} karakter).`,
          },
          { status: 400 },
        );
      }
    }

    // Deduplikasi memakai kunci komposit (rhkId, indikatorKunci).
    const unikRealisasi = new Map<
      string,
      {
        user_id: string;
        rhk_id: string;
        indikator_kunci: string;
        periode: string;
        tahun: number;
        teks: string;
        sumber_data?: string | null;
        umpan_balik_atasan?: string | null;
      }
    >();
    const unikLink = new Map<string, string | null>();
    for (const item of items) {
      if (item.teks !== undefined || item.sumberData !== undefined || item.umpanBalikAtasan !== undefined) {
        const kunci = `${item.rhkId}::${item.indikatorKunci}`;
        const prev = unikRealisasi.get(kunci);
        unikRealisasi.set(kunci, {
          user_id: user.id,
          rhk_id: item.rhkId,
          indikator_kunci: item.indikatorKunci,
          periode,
          tahun,
          teks: item.teks ?? prev?.teks ?? "",
          ...(item.sumberData !== undefined ? { sumber_data: item.sumberData } : prev?.sumber_data !== undefined ? { sumber_data: prev.sumber_data } : {}),
          ...(item.umpanBalikAtasan !== undefined
            ? { umpan_balik_atasan: item.umpanBalikAtasan }
            : prev?.umpan_balik_atasan !== undefined
              ? { umpan_balik_atasan: prev.umpan_balik_atasan }
              : {}),
        });
      }
      if (item.linkBukti !== undefined) unikLink.set(item.rhkId, item.linkBukti);
    }

    if (unikRealisasi.size) {
      const baris = Array.from(unikRealisasi.values());
      let { error } = await supabase
        .from("realisasi")
        .upsert(baris, { onConflict: "rhk_id,indikator_kunci,periode,tahun" });
      if (error?.code === "42703") {
        const dasar = baris.map(({ user_id, rhk_id, indikator_kunci, periode: p, tahun: t, teks }) => ({
          user_id,
          rhk_id,
          indikator_kunci,
          periode: p,
          tahun: t,
          teks,
        }));
        ({ error } = await supabase
          .from("realisasi")
          .upsert(dasar, { onConflict: "rhk_id,indikator_kunci,periode,tahun" }));
      }
      if (error) {
        console.error("impor ekstensi realisasi gagal", error);
        return NextResponse.json({ galat: "Gagal menyimpan realisasi." }, { status: 500 });
      }
    }

    for (const [rhkId, linkBukti] of unikLink.entries()) {
      const { error: errLink } = await supabase.from("rhk").update({ link_bukti: linkBukti }).eq("id", rhkId);
      if (errLink) {
        console.error("impor ekstensi link_bukti gagal", errLink);
        return NextResponse.json({ galat: "Gagal menyimpan tautan bukti RHK." }, { status: 500 });
      }
    }

    const idUnik = new Set([
      ...Array.from(unikRealisasi.values()).map((x) => `${x.rhk_id}::${x.indikator_kunci}`),
      ...Array.from(unikLink.keys()).map((id) => `${id}::`),
    ]);
    return NextResponse.json({ tersimpan: idUnik.size, periode, tahun });
  } finally {
    slot.lepas();
  }
}
