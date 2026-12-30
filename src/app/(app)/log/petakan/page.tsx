import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ambilRencanaAktif } from "@/lib/data";
import { konteksTahun } from "@/lib/tahun-server";
import { tanggalPanjang } from "@/lib/kalender";
import { tebakRhk, type LogMenunggu } from "@/lib/petakan-log";
import { PageHeader, Callout } from "@/components/notion/ui";
import { PetakanLog } from "./petakan-log";

const BATAS = 500;

export const metadata = { title: "Pilih & Tinjau RHK · Log Harian · Jejak Kinerja" };

type LogPetakanRow = LogMenunggu & {
  rhk_id: string | null;
  menunggu_rhk: boolean;
};

export default async function HalamanPetakan({
  searchParams,
}: {
  searchParams: Promise<{ tahun?: string; rencana?: string }>;
}) {
  const supabase = await createClient();
  const { tahun: p, rencana: rencanaParam } = await searchParams;
  const dariParam = Number(p);
  const ctxTahun = await konteksTahun();
  const tahun = Number.isInteger(dariParam) && dariParam >= 2000 && dariParam <= 2100 ? dariParam : ctxTahun.tahun;
  const rencanaId = rencanaParam?.trim() || (tahun === ctxTahun.tahun ? ctxTahun.rencanaId : null);

  const [rencana, { data, count }] = await Promise.all([
    ambilRencanaAktif(supabase, tahun, undefined, rencanaId ? { rencanaId } : undefined),
    supabase
      .from("logs")
      .select("id, tanggal, rhk_id, menunggu_rhk, nama_aktivitas, deskripsi, kuantitas, satuan", { count: "exact" })
      .eq("is_holiday", false)
      .gte("tanggal", `${tahun}-01-01`)
      .lte("tanggal", `${tahun}-12-31`)
      .order("tanggal", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(BATAS),
  ]);
  const logs = (data ?? []) as LogPetakanRow[];
  const jumlahMenunggu = logs.filter((l) => l.menunggu_rhk || !l.rhk_id).length;

  const header = (
    <PageHeader
      icon="🗂️"
      title={`Pilih & Tinjau RHK (${tahun})`}
      description={`Hubungkan log yang masih menunggu RHK atau tinjau dan perbarui pasangan RHK pada log harian ${tahun}. Perubahan ikut terhitung di Beranda dan Realisasi.`}
    />
  );

  if (!rencana?.rhk.length) {
    return (
      <div className="space-y-4">
        {header}
        <Callout icon="💡" tone="blue">
          <p>
            Rencana SKP {tahun} belum dimasukkan{jumlahMenunggu ? `, sedangkan ${jumlahMenunggu} log ${tahun} menunggu RHK` : ""}.
            RHK baru bisa dipilih setelah Rencana SKP-nya ada.
          </p>
          <Link href="/rencana/impor" className="mt-1 inline-block text-[12px] font-medium text-blue-700 hover:underline">
            Masukkan Rencana SKP {tahun} →
          </Link>
        </Callout>
      </div>
    );
  }

  const rhk = rencana.rhk.map((r) => ({
    id: r.id,
    code: r.code,
    title: r.title,
    short_title: r.short_title,
    default_satuan: r.default_satuan,
  }));

  return (
    <div className="space-y-4">
      {header}
      <PetakanLog
        tahun={tahun}
        rhk={rhk}
        total={count ?? logs.length}
        jumlahMenunggu={jumlahMenunggu}
        logs={logs.map((l) => ({
          ...l,
          tanggalLabel: tanggalPanjang(l.tanggal),
          tebakan: !l.rhk_id ? tebakRhk(l, rhk) : null,
        }))}
      />
    </div>
  );
}
