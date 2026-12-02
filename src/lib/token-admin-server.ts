import "server-only";
import { serverSupabase } from "@/lib/sesi-server";
import { HARGA_LAYANAN_BAWAAN, uraiHargaLayanan, type HargaLayananKredit } from "@/lib/kredit";
import type { DataTokenAdmin } from "@/lib/token-admin";
import {
  daftarEksporRiver,
  tarikSaldoRiver,
  tarikUsageLiveRiver,
  type EksporRiverItem,
  type RingkasLiveRiver,
  type SaldoWalletRiver,
} from "@/lib/river-console-server";

export interface SnapshotRiverConsole {
  saldo: SaldoWalletRiver | { ok: false; galat: string };
  live: RingkasLiveRiver | { ok: false; galat: string };
  exports: EksporRiverItem[];
  exportsGalat: string | null;
}

export async function ambilHargaLayananServer(): Promise<HargaLayananKredit> {
  const supabase = await serverSupabase();
  const { data } = await supabase
    .from("pengaturan_aplikasi")
    .select("nilai")
    .eq("kunci", "harga_layanan_kredit")
    .maybeSingle();
  return data?.nilai ? uraiHargaLayanan(data.nilai) : HARGA_LAYANAN_BAWAAN;
}

export async function ambilDataTokenAdmin(hari = 30): Promise<DataTokenAdmin> {
  const supabase = await serverSupabase();
  const { data, error } = await supabase.rpc("panel_admin_token_ringkas", { p_hari: hari });
  if (error || !data) {
    throw new Error(error?.message || "Gagal memuat data dashboard token AI.");
  }
  return data as DataTokenAdmin;
}

export async function ambilSnapshotRiverConsole(): Promise<SnapshotRiverConsole> {
  const [saldo, live, ekspor] = await Promise.all([
    tarikSaldoRiver(),
    tarikUsageLiveRiver(86_400, 3_600),
    daftarEksporRiver(),
  ]);

  return {
    saldo,
    live,
    exports: ekspor.ok ? ekspor.exports : [],
    exportsGalat: ekspor.ok ? null : ekspor.galat,
  };
}
