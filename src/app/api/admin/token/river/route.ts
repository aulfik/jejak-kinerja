import { NextResponse } from "next/server";
import { z } from "zod";
import { wajibAdminApi } from "@/lib/admin-server";
import { uraiCsvRiverConsole } from "@/lib/token-admin";
import {
  buatEksporRiver,
  cekDanUnduhEksporRiver,
  daftarEksporRiver,
  tarikSaldoRiver,
  tarikTarifPublikRiver,
  tarikUsageLiveRiver,
} from "@/lib/river-console-server";

export async function GET() {
  const auth = await wajibAdminApi();
  if (!auth.ok) return auth.response;

  const [saldo, live, ekspor] = await Promise.all([
    tarikSaldoRiver(),
    tarikUsageLiveRiver(86_400, 3_600),
    daftarEksporRiver(),
  ]);

  return NextResponse.json({
    saldo,
    live,
    exports: ekspor.ok ? ekspor.exports : [],
    exportsGalat: ekspor.ok ? null : ekspor.galat,
  });
}

const SkemaAksiRiver = z.discriminatedUnion("aksi", [
  z.object({
    aksi: z.literal("sinkron_tarif"),
    hitungUlang: z.boolean().optional().default(true),
  }),
  z.object({
    aksi: z.literal("buat_ekspor"),
    dariTanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    sampaiTanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }),
  z.object({
    aksi: z.literal("tarik_ekspor"),
    exportId: z.string().uuid(),
    terapkanBiaya: z.boolean().optional().default(true),
  }),
]);

export async function POST(request: Request) {
  const auth = await wajibAdminApi();
  if (!auth.ok) return auth.response;

  const parsed = SkemaAksiRiver.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ galat: "Permintaan sinkronisasi River tidak valid." }, { status: 400 });
  }

  const d = parsed.data;
  if (d.aksi === "sinkron_tarif") {
    const resmi = await tarikTarifPublikRiver();
    if (!resmi.ok) {
      return NextResponse.json({ galat: resmi.galat }, { status: 502 });
    }

    let tersimpan = 0;
    for (const item of resmi.inference) {
      const { error } = await auth.supabase.rpc("panel_admin_simpan_tarif_model", {
        p_penyedia: "river",
        p_model: item.model,
        p_harga_input_1m: item.input,
        p_harga_cache_1m: item.cached_input,
        p_harga_output_1m: item.output,
        p_catatan: "Sinkron otomatis dari console.river.ai/api/public/pricing",
      });
      if (!error) tersimpan++;
    }

    let terubah = 0;
    if (d.hitungUlang) {
      const { data } = await auth.supabase.rpc("panel_admin_hitung_ulang_biaya_ai");
      terubah = Number(data ?? 0);
    }

    return NextResponse.json({ ok: true, tersimpan, terubah });
  }

  if (d.aksi === "buat_ekspor") {
    // Konversi tanggal WIB (UTC+7) ke rentang RFC 3339 UTC; bila hari ini, tahan hingga 11 menit yang lalu (aturan River >= 10m).
    const startIso = new Date(`${d.dariTanggal}T00:00:00+07:00`).toISOString();
    const akhirHariMs = new Date(`${d.sampaiTanggal}T23:59:59+07:00`).getTime() + 1000;
    const batasAmanMs = Date.now() - 11 * 60 * 1000;
    const endIso = new Date(Math.min(akhirHariMs, batasAmanMs)).toISOString();

    if (endIso <= startIso) {
      return NextResponse.json(
        { galat: "Rentang ekspor harus selesai minimal 11 menit yang lalu (aturan River Console)." },
        { status: 400 },
      );
    }

    const res = await buatEksporRiver(startIso, endIso);
    if (!res.ok) {
      return NextResponse.json({ galat: res.galat }, { status: 400 });
    }
    return NextResponse.json({ ok: true, ekspor: res.ekspor });
  }

  // tarik_ekspor
  const unduh = await cekDanUnduhEksporRiver(d.exportId);
  if (!unduh.ok) {
    return NextResponse.json({ galat: unduh.galat }, { status: 400 });
  }

  if (!unduh.csvTeks) {
    return NextResponse.json({ ok: true, ekspor: unduh.ekspor, siap: false });
  }

  const parsedCsv = uraiCsvRiverConsole(unduh.csvTeks);
  if (!parsedCsv.ok) {
    return NextResponse.json({ galat: parsedCsv.galat }, { status: 400 });
  }

  const { data: serverAgg } = await auth.supabase.rpc("panel_admin_ringkas_pemakaian_rentang", {
    p_penyedia: "river",
    p_dari: parsedCsv.data.dariTanggal,
    p_sampai: parsedCsv.data.sampaiTanggal,
  });

  let penerapan = { cocok: 0, diperbarui: 0 };
  if (d.terapkanBiaya) {
    const barisRated = parsedCsv.data.perRequest
      .filter((r) => r.requestId && r.costUsd !== null && (!r.billing || r.billing === "rated"))
      .slice(0, 5000);
    if (barisRated.length > 0) {
      const { data: terapkan } = await auth.supabase.rpc("panel_admin_terapkan_ekspor_river", {
        p_baris: barisRated,
      });
      if (terapkan && typeof terapkan === "object") {
        penerapan = terapkan as { cocok: number; diperbarui: number };
      }
    }
  }

  const serverUsd = Number((serverAgg as { biayaUsd?: number } | null)?.biayaUsd ?? 0);
  const selisihSaldoUsd = Number((serverUsd - parsedCsv.data.totalUsd).toFixed(6));

  return NextResponse.json({
    ok: true,
    siap: true,
    ekspor: unduh.ekspor,
    csv: parsedCsv.data,
    server: serverAgg,
    selisihSaldoUsd,
    penerapan,
  });
}
