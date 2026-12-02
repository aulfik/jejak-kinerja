import "server-only";
import { serverSupabase } from "@/lib/sesi-server";
import type { DataTokenAdmin } from "@/lib/token-admin";

export async function ambilDataTokenAdmin(hari = 30): Promise<DataTokenAdmin> {
  const supabase = await serverSupabase();
  const { data, error } = await supabase.rpc("panel_admin_token_ringkas", { p_hari: hari });
  if (error || !data) {
    throw new Error(error?.message || "Gagal memuat data dashboard token AI.");
  }
  return data as DataTokenAdmin;
}
