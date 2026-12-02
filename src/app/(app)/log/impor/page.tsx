import { createClient } from "@/lib/supabase/server";
import { ambilKontakAdmin } from "@/lib/kontak-server";
import { PageHeader } from "@/components/notion/ui";
import type { RhkPilihan } from "@/lib/petakan-log";
import { ImporLog } from "./impor-log";

export const metadata = { title: "Impor Log · Jejak Kinerja" };

export default async function HalamanImporLog() {
  const supabase = await createClient();
  const [{ data }, kontakAdmin] = await Promise.all([
    supabase
      .from("rhk")
      .select("id, code, title, short_title, default_satuan, urutan, rencana_skp!inner(tahun, status)")
      .eq("rencana_skp.status", "aktif")
      .order("urutan"),
    ambilKontakAdmin(),
  ]);
  const rhkPerTahun: Record<number, RhkPilihan[]> = {};
  for (const r of data ?? []) {
    const tahun = (r.rencana_skp as unknown as { tahun: number }).tahun;
    (rhkPerTahun[tahun] ??= []).push({
      id: r.id,
      code: r.code,
      title: r.title,
      short_title: r.short_title,
      default_satuan: r.default_satuan,
    });
  }
  return (
    <div className="space-y-5">
      <PageHeader
        icon="📥"
        title="Impor Log"
        description="Pindahkan log yang sudah ada (ekspor e-Kinerja, Excel, atau ekspor CSV aplikasi ini) sekaligus. Periksa pratinjau sebelum menyimpan."
      />
      <ImporLog
        rhkPerTahun={rhkPerTahun}
        waAdmin={kontakAdmin.wa}
        telegramAdmin={kontakAdmin.telegram}
      />
    </div>
  );
}
