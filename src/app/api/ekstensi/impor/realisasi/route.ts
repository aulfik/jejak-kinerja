import { NextResponse } from "next/server";
import { z } from "zod";
import { autentikasiEkstensi } from "@/lib/ekstensi";
import { PERIODE } from "@/lib/periode";

const ItemRealisasi = z.object({
  rhkId: z.string().uuid(),
  teks: z.string().trim().min(1).max(10000),
});

const Masukan = z.object({
  tahun: z.number().int().min(2020).max(2100),
  periode: z.enum(PERIODE),
  items: z.array(ItemRealisasi).min(1).max(100),
});

/**
 * Impor atau perbarui narasi Realisasi TW dari tabel/modal portal OSDM ke Jejak Kinerja.
 * Seluruh rhkId diverifikasi kepemilikannya melalui RLS sebelum upsert.
 */
export async function POST(request: Request) {
  const auth = await autentikasiEkstensi(request);
  if (!auth.ok) return NextResponse.json({ galat: auth.galat, kode: auth.kode }, { status: auth.status });
  const { supabase, user } = auth;

  const masukan = Masukan.safeParse(await request.json().catch(() => null));
  if (!masukan.success) {
    const isu = masukan.error.issues[0];
    return NextResponse.json({ galat: `Data realisasi tidak valid (${isu?.path.join(".")}: ${isu?.message}).` }, { status: 400 });
  }
  const { tahun, periode, items } = masukan.data;

  const ids = [...new Set(items.map((x) => x.rhkId))];
  const { data: sah } = await supabase
    .from("rhk")
    .select("id, rencana_skp!inner(tahun, status)")
    .in("id", ids)
    .eq("rencana_skp.status", "aktif")
    .eq("rencana_skp.tahun", tahun);

  const idSah = new Set((sah ?? []).map((r) => r.id as string));
  const tidakSah = ids.filter((id) => !idSah.has(id));
  if (tidakSah.length) {
    return NextResponse.json({ galat: `RHK tidak ditemukan pada Rencana SKP aktif ${tahun}.` }, { status: 404 });
  }

  // Deduplikasi bila satu rhkId dikirim lebih dari sekali pada payload yang sama.
  const unik = new Map<string, string>();
  for (const item of items) unik.set(item.rhkId, item.teks);

  const { error } = await supabase.from("realisasi").upsert(
    Array.from(unik.entries()).map(([rhk_id, teks]) => ({
      user_id: user.id,
      rhk_id,
      periode,
      tahun,
      teks,
    })),
    { onConflict: "rhk_id,periode,tahun" },
  );
  if (error) {
    console.error("impor ekstensi realisasi gagal", error);
    return NextResponse.json({ galat: "Gagal menyimpan realisasi." }, { status: 500 });
  }

  return NextResponse.json({ tersimpan: unik.size, periode, tahun });
}
