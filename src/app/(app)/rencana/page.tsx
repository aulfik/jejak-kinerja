import Link from "next/link";
import { redirect } from "next/navigation";
import { ambilRencanaAktifCached } from "@/lib/data";
import { serverSupabase } from "@/lib/sesi-server";
import { Button, Callout, PageHeader } from "@/components/notion/ui";
import { Upload, FileDown } from "lucide-react";
import { konteksTahun } from "@/lib/tahun-server";
import { RencanaBelumAda } from "@/components/rencana-belum-ada";
import { deteksiIngatanPerluDitinjau, type Ingatan } from "@/lib/ingatan";
import { DaftarRhk } from "./daftar-rhk";

export const metadata = { title: "Rencana SKP · Jejak Kinerja" };

export default async function HalamanRencana({
  searchParams,
}: {
  searchParams: Promise<{ tampilan?: string; cari?: string; jenis?: string; rencana?: string }>;
}) {
  const { tampilan, cari: cariParam, jenis: jenisParam, rencana: rencanaParam } = await searchParams;
  if (tampilan === "pohon") {
    redirect("/pohon");
  }

  const cari = (cariParam ?? "").trim().slice(0, 100);
  const jenis =
    jenisParam?.toLowerCase() === "utama"
      ? "Utama"
      : jenisParam?.toLowerCase() === "tambahan"
        ? "Tambahan"
        : "semua";
  const [supabase, { tahun, denganRencana, hariIni, rencanaId: rencanaCookie }] = await Promise.all([
    serverSupabase(),
    konteksTahun(),
  ]);
  const rencana = await ambilRencanaAktifCached(tahun, rencanaParam?.trim() || rencanaCookie);

  if (!rencana) {
    return <RencanaBelumAda icon="🎯" judul={`Rencana SKP ${tahun}`} tahun={tahun} tahunLain={denganRencana} />;
  }

  const adaTahunLebihLama = denganRencana.some((t) => t < rencana.tahun);
  const { data: ingatanRows } = adaTahunLebihLama
    ? await supabase
        .from("ingatan")
        .select("id, jenis, isi, sumber, skill, aktif, berlaku_sampai, updated_at")
    : { data: null };

  const jumlahTinjauIngatan =
    adaTahunLebihLama && ingatanRows?.length
      ? deteksiIngatanPerluDitinjau(ingatanRows as Ingatan[], {
          tahunBaru: rencana.tahun,
          hariIni,
          batasTinjauAt: rencana.created_at ?? null,
        }).length
      : 0;

  const daftarRhk = rencana.rhk;

  return (
    <div className="space-y-6">
      <PageHeader
        icon="🎯"
        title={`Rencana SKP ${rencana.tahun}`}
        description={`Versi ${rencana.versi} · Evaluasi ${rencana.periode_evaluasi ?? "Triwulanan"} · ${daftarRhk.length} Rencana Hasil Kerja (RHK)`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`/api/arsip?tahun=${rencana.tahun}&format=pdf`}
              download
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-[13px] font-medium text-slate-700 hover:bg-slate-50"
            >
              <FileDown className="size-3.5" />
              <span>Arsip PDF</span>
            </a>
            <a
              href={`/api/arsip?tahun=${rencana.tahun}&format=zip`}
              download
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-[13px] font-medium text-slate-700 hover:bg-slate-50"
            >
              <FileDown className="size-3.5" />
              <span>Arsip ZIP</span>
            </a>
            <Link href="/rencana/impor">
              <Button variant="hint" size="sm" className="h-8 gap-1.5 border border-slate-200 text-[13px]">
                <Upload className="size-3.5" />
                <span>Ganti / Revisi SKP</span>
              </Button>
            </Link>
          </div>
        }
      />

      {jumlahTinjauIngatan > 0 && (
        <Callout icon="🧠" tone="yellow">
          <p className="text-[13px] text-amber-950">
            Ada <strong>{jumlahTinjauIngatan} butir ingatan asisten</strong> yang mungkin masih merujuk kode RHK,
            semester, atau tahun sebelumnya.{" "}
            <Link href="/pengaturan/asisten#tinjau-ingatan" className="font-medium text-blue-700 hover:underline">
              Tinjau sekarang →
            </Link>
          </p>
        </Callout>
      )}

      <DaftarRhk key={rencana.tahun} daftarRhk={daftarRhk} cariAwal={cari} jenisAwal={jenis} />
    </div>
  );
}
