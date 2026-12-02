import { NextResponse } from "next/server";
import { z } from "zod";
import { wajibAdminApi } from "@/lib/admin-server";
import { PENYEDIA_TARIF, uraiCsvRiverConsole } from "@/lib/token-admin";

export async function GET(request: Request) {
  const auth = await wajibAdminApi();
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const hariRaw = Number(url.searchParams.get("hari") ?? 30);
  const hari = Number.isInteger(hariRaw) ? Math.min(Math.max(hariRaw, 7), 90) : 30;

  const { data, error } = await auth.supabase.rpc("panel_admin_token_ringkas", { p_hari: hari });
  if (error || !data) {
    return NextResponse.json({ galat: error?.message || "Gagal memuat data token AI." }, { status: 500 });
  }

  return NextResponse.json(data);
}

const SkemaRekonsiliasiCsv = z.object({
  penyedia: z.enum(PENYEDIA_TARIF).default("river"),
  csv: z.string().trim().min(10, "Isi CSV tidak boleh kosong.").max(2_000_000, "Ukuran CSV maksimal 2 MB."),
  dariTanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  sampaiTanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export async function POST(request: Request) {
  const auth = await wajibAdminApi();
  if (!auth.ok) return auth.response;

  const parsed = SkemaRekonsiliasiCsv.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ galat: parsed.error.issues[0]?.message ?? "Data CSV tidak valid." }, { status: 400 });
  }

  const hasilCsv = uraiCsvRiverConsole(parsed.data.csv);
  if (!hasilCsv.ok) {
    return NextResponse.json({ galat: hasilCsv.galat }, { status: 400 });
  }

  const dari = parsed.data.dariTanggal ?? hasilCsv.data.dariTanggal;
  const sampai = parsed.data.sampaiTanggal ?? hasilCsv.data.sampaiTanggal;

  const { data: serverAgg, error } = await auth.supabase.rpc("panel_admin_ringkas_pemakaian_rentang", {
    p_penyedia: parsed.data.penyedia,
    p_dari: dari,
    p_sampai: sampai,
  });

  if (error || !serverAgg) {
    return NextResponse.json({ galat: error?.message || "Gagal membandingkan data server." }, { status: 500 });
  }

  const serverUsd = Number((serverAgg as { biayaUsd?: number }).biayaUsd ?? 0);
  // Positif berarti biaya server > tagihan CSV (koreksi tambah saldo); negatif berarti CSV > server (koreksi kurang saldo).
  const selisihSaldoUsd = Number((serverUsd - hasilCsv.data.totalUsd).toFixed(6));

  return NextResponse.json({
    rentang: { dari, sampai },
    csv: hasilCsv.data,
    server: serverAgg,
    selisihSaldoUsd,
  });
}
