import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ambilRencanaAktif } from "@/lib/data";
import { konteksTahun } from "@/lib/tahun-server";
import { tanggalPanjang } from "@/lib/kalender";
import { tebakRhk, type LogMenunggu } from "@/lib/petakan-log";
import { PageHeader, Callout } from "@/components/notion/ui";
import { PetakanLog } from "./petakan-log";

const BATAS = 500;

export const metadata = { title: "Petakan RHK · Log Harian · Jejak Kinerja" };

export default async function HalamanPetakan({ searchParams }: { searchParams: Promise<{ tahun?: string }> }) {
  const supabase = await createClient();
  const { tahun: p } = await searchParams;
  const dariParam = Number(p);
  const tahun = Number.isInteger(dariParam) && dariParam >= 2000 && dariParam <= 2100 ? dariParam : (await konteksTahun()).tahun;

  const [rencana, { data, count }] = await Promise.all([
    ambilRencanaAktif(supabase, tahun),
    supabase
      .from("logs")
      .select("id, tanggal, nama_aktivitas, deskripsi, kuantitas, satuan", { count: "exact" })
      .eq("menunggu_rhk", true)
      .gte("tanggal", `${tahun}-01-01`)
      .lte("tanggal", `${tahun}-12-31`)
      .order("tanggal")
      .limit(BATAS),
  ]);
  const logs = (data ?? []) as LogMenunggu[];

  const header = (
    <PageHeader
      icon="🗂️"
      title={`Pilih RHK untuk log ${tahun}`}
      description={`Log ini dicatat sebelum Rencana SKP ${tahun} dimasukkan. Setelah diberi RHK, log ikut terhitung di Beranda dan Realisasi.`}
    />
  );

  if (!rencana?.rhk.length) {
    return (
      <div className="space-y-4">
        {header}
        <Callout icon="💡" tone="blue">
          <p>
            Rencana SKP {tahun} belum dimasukkan{logs.length ? `, sedangkan ${count ?? logs.length} log ${tahun} menunggu RHK` : ""}.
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
        logs={logs.map((l) => ({ ...l, tanggalLabel: tanggalPanjang(l.tanggal), tebakan: tebakRhk(l, rhk) }))}
      />
    </div>
  );
}
