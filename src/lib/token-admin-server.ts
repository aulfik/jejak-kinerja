import "server-only";
import { kirimAlertAdmin } from "@/lib/alert-admin";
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

  if (saldo.ok && (saldo.status !== "active" || saldo.balanceUsd <= 1)) {
    void kirimAlertAdmin({
      kunci: "river_saldo_kritis",
      judul: "Saldo River AI Kritis",
      detail: `Status wallet: ${saldo.status}, saldo: $${saldo.balanceUsd.toFixed(4)} (tersedia: $${saldo.availableUsd.toFixed(4)}).`,
      cooldownMs: 6 * 3600_000,
    });
  }

  return {
    saldo,
    live,
    exports: ekspor.ok ? ekspor.exports : [],
    exportsGalat: ekspor.ok ? null : ekspor.galat,
  };
}
