import { NextResponse } from "next/server";
import { z } from "zod";
import { autentikasiEkstensi } from "@/lib/ekstensi";
import { PERIODE_SEMUA } from "@/lib/periode";
import { BATAS_KARAKTER_PORTAL_BKN } from "@/lib/portal";
import { ambilSlotRateLimit, BATAS_EKSTENSI_IMPOR } from "@/lib/rate-limit";

const ItemRencanaAksi = z.object({
  rhkId: z.string().uuid(),
  indikatorKunci: z.string().trim().max(120).optional().default(""),
  urutan: z.number().int().min(1).max(500).optional(),
  deskripsi: z.string().trim().min(1).max(BATAS_KARAKTER_PORTAL_BKN.rencanaAksi),
  target: z.string().trim().max(BATAS_KARAKTER_PORTAL_BKN.targetRencanaAksi).optional().default(""),
  eksternalId: z.string().trim().max(64).nullable().optional().default(null),
});

const Masukan = z.object({
  tahun: z.number().int().min(2020).max(2100),
  periode: z.enum(PERIODE_SEMUA),
  items: z.array(ItemRencanaAksi).min(1).max(200),
});

/** Impor atau sinkronisasi butir Rencana Aksi dari e-Kinerja BKN dengan deduplikasi `eksternal_id`. */
export async function POST(request: Request) {
  const auth = await autentikasiEkstensi(request);
  if (!auth.ok) return NextResponse.json({ galat: auth.galat, kode: auth.kode }, { status: auth.status });
  const { supabase, user } = auth;

  const slot = ambilSlotRateLimit(BATAS_EKSTENSI_IMPOR, `ext-impor-ra:${user.id}`);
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
        { galat: `Data rencana aksi tidak valid (${isu?.path.join(".")}: ${isu?.message}).` },
        { status: 400 },
      );
    }
    const { tahun, periode, items } = parsed.data;

    const ids = [...new Set(items.map((x) => x.rhkId))];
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

    const eksIds = [...new Set(items.map((x) => x.eksternalId).filter((v): v is string => Boolean(v)))];
    const petaEks = new Map<string, string>();
    if (eksIds.length) {
      const { data: ada } = await supabase
        .from("rencana_aksi")
        .select("id, eksternal_id")
        .eq("user_id", user.id)
        .in("eksternal_id", eksIds);
      for (const r of ada ?? []) {
        if (r.eksternal_id) petaEks.set(r.eksternal_id as string, r.id as string);
      }
    }

    // Lacak urutan tertinggi per (rhkId, indikatorKunci) agar tidak bentrok constraint unik.
    const { data: existingRows } = await supabase
      .from("rencana_aksi")
      .select("rhk_id, indikator_kunci, urutan")
      .in("rhk_id", ids)
      .eq("periode", periode)
      .eq("tahun", tahun);
    const maxUrutan = new Map<string, number>();
    for (const r of existingRows ?? []) {
      const k = `${r.rhk_id}::${(r.indikator_kunci as string | null) ?? ""}`;
      const u = Number(r.urutan ?? 0);
      if (u > (maxUrutan.get(k) ?? 0)) maxUrutan.set(k, u);
    }

    let ditambahkan = 0;
    let diperbarui = 0;
    const sekarang = new Date().toISOString();

    for (const item of items) {
      const kunciUrutan = `${item.rhkId}::${item.indikatorKunci}`;
      if (item.eksternalId && petaEks.has(item.eksternalId)) {
        const idLama = petaEks.get(item.eksternalId)!;
        const { error } = await supabase
          .from("rencana_aksi")
          .update({
            rhk_id: item.rhkId,
            indikator_kunci: item.indikatorKunci,
            periode,
            tahun,
            deskripsi: item.deskripsi,
            target: item.target,
            diinput_portal_at: sekarang,
          })
          .eq("id", idLama)
          .eq("user_id", user.id);
        if (error) {
          console.error("perbarui rencana aksi ekstensi gagal", error);
          return NextResponse.json({ galat: "Gagal memperbarui rencana aksi." }, { status: 500 });
        }
        diperbarui += 1;
        continue;
      }

      if (item.eksternalId) {
        const urutan = item.urutan ?? (maxUrutan.get(kunciUrutan) ?? 0) + 1;
        maxUrutan.set(kunciUrutan, Math.max(maxUrutan.get(kunciUrutan) ?? 0, urutan));
        const { data: baru, error } = await supabase
          .from("rencana_aksi")
          .insert({
            user_id: user.id,
            rhk_id: item.rhkId,
            indikator_kunci: item.indikatorKunci,
            periode,
            tahun,
            urutan,
            deskripsi: item.deskripsi,
            target: item.target,
            eksternal_id: item.eksternalId,
            diinput_portal_at: sekarang,
          })
          .select("id")
          .single();
        if (error?.code === "23505") {
          // Urutan bentrok: coba sekali dengan urutan berikutnya.
          const urutanAman = (maxUrutan.get(kunciUrutan) ?? 0) + 1;
          maxUrutan.set(kunciUrutan, urutanAman);
          const ulang = await supabase
            .from("rencana_aksi")
            .insert({
              user_id: user.id,
              rhk_id: item.rhkId,
              indikator_kunci: item.indikatorKunci,
              periode,
              tahun,
              urutan: urutanAman,
              deskripsi: item.deskripsi,
              target: item.target,
              eksternal_id: item.eksternalId,
              diinput_portal_at: sekarang,
            })
            .select("id")
            .single();
          if (ulang.error || !ulang.data) {
            return NextResponse.json({ galat: "Gagal menyimpan rencana aksi." }, { status: 500 });
          }
          petaEks.set(item.eksternalId, ulang.data.id as string);
          ditambahkan += 1;
          continue;
        }
        if (error || !baru) {
          console.error("simpan rencana aksi ekstensi gagal", error);
          return NextResponse.json({ galat: "Gagal menyimpan rencana aksi." }, { status: 500 });
        }
        petaEks.set(item.eksternalId, baru.id as string);
        ditambahkan += 1;
        continue;
      }

      const urutan = item.urutan ?? (maxUrutan.get(kunciUrutan) ?? 0) + 1;
      maxUrutan.set(kunciUrutan, Math.max(maxUrutan.get(kunciUrutan) ?? 0, urutan));
      const { error } = await supabase.from("rencana_aksi").upsert(
        {
          user_id: user.id,
          rhk_id: item.rhkId,
          indikator_kunci: item.indikatorKunci,
          periode,
          tahun,
          urutan,
          deskripsi: item.deskripsi,
          target: item.target,
          diinput_portal_at: sekarang,
        },
        { onConflict: "rhk_id,indikator_kunci,periode,tahun,urutan" },
      );
      if (error) {
        console.error("upsert rencana aksi ekstensi gagal", error);
        return NextResponse.json({ galat: "Gagal menyimpan rencana aksi." }, { status: 500 });
      }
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
