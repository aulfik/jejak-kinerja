import Link from "next/link";
import { ambilRencanaAktifCached } from "@/lib/data";
import { ambilProfilCached, serverSupabase } from "@/lib/sesi-server";
import { Button, Callout, PageHeader, Tag, inputClass } from "@/components/notion/ui";
import { Upload, Search, FileDown } from "lucide-react";
import { IsianFolder } from "@/components/isian-folder";
import { hariIniJakarta } from "@/lib/periode";
import type { LogPohon, RhkPohon } from "@/lib/pohon";
import { TabRencana } from "./tab-rencana";
import { PohonKinerja } from "./pohon-kinerja";
import { cocokTeks } from "@/lib/saring-log";
import { konteksTahun } from "@/lib/tahun-server";
import { RencanaBelumAda } from "@/components/rencana-belum-ada";
import { deteksiIngatanPerluDitinjau, type Ingatan } from "@/lib/ingatan";

export default async function HalamanRencana({
  searchParams,
}: {
  searchParams: Promise<{ tampilan?: string; cari?: string; jenis?: string }>;
}) {
  const { tampilan, cari: cariParam, jenis: jenisParam } = await searchParams;
  const cari = (cariParam ?? "").trim().slice(0, 100);
  const jenis = jenisParam === "Utama" || jenisParam === "Tambahan" ? jenisParam : null;
  const modePohon = tampilan === "pohon";
  const [supabase, { tahun, denganRencana, hariIni }] = await Promise.all([serverSupabase(), konteksTahun()]);
  const rencana = await ambilRencanaAktifCached(tahun);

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

  const header = (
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
          <Link href="/rencana/impor">
            <Button variant="hint" size="sm" className="h-8 gap-1.5 text-[13px] border border-slate-200">
              <Upload className="size-3.5" />
              <span>Ganti / Revisi SKP</span>
            </Button>
          </Link>
        </div>
      }
    />
  );

  const seruanTinjauIngatan =
    jumlahTinjauIngatan > 0 ? (
      <Callout icon="🧠" tone="yellow">
        <p className="text-[13px] text-amber-950">
          Ada <strong>{jumlahTinjauIngatan} butir ingatan asisten</strong> yang mungkin masih merujuk kode RHK, semester, atau tahun sebelumnya.{" "}
          <Link href="/pengaturan/asisten#tinjau-ingatan" className="font-medium text-blue-700 hover:underline">
            Tinjau sekarang →
          </Link>
        </p>
      </Callout>
    ) : null;

  if (modePohon) {
    const ids = daftarRhk.map((r) => r.id);
    const [{ data: logs }, { data: nonaktif }, { data: realisasi }, profil] = await Promise.all([
      supabase
        .from("logs")
        .select("id, tanggal, rhk_id, nama_aktivitas, deskripsi, kuantitas, satuan, dokumen_pendukung, link_bukti, is_holiday")
        .in("rhk_id", ids)
        .gte("tanggal", `${rencana.tahun}-01-01`)
        .lte("tanggal", `${rencana.tahun}-12-31`)
        .order("tanggal"),
      supabase.from("rhk_nonaktif").select("rhk_id, periode, alasan").in("rhk_id", ids),
      supabase.from("realisasi").select("rhk_id, periode, teks").in("rhk_id", ids).eq("tahun", rencana.tahun),
      ambilProfilCached(),
    ]);
    return (
      <div className="space-y-5">
        {header}
        {seruanTinjauIngatan}
        <TabRencana aktif="pohon" />
        <PohonKinerja
          tahun={rencana.tahun}
          rhk={daftarRhk as RhkPohon[]}
          logs={(logs ?? []) as LogPohon[]}
          nonaktif={nonaktif ?? []}
          realisasi={realisasi ?? []}
          hariIni={hariIniJakarta()}
          folderUtama={profil?.folder_drive_utama ?? null}
        />
      </div>
    );
  }

  const tampil = daftarRhk.filter(
    (r) =>
      (!jenis || r.jenis === jenis) &&
      cocokTeks(cari, r.code, r.title, r.short_title, r.target_deskripsi, r.default_satuan, r.penugasan_dari?.join(" ")),
  );
  const tautanJenis = (j: string | null) => {
    const q = new URLSearchParams();
    if (cari) q.set("cari", cari);
    if (j) q.set("jenis", j);
    return `/rencana${q.size ? `?${q}` : ""}`;
  };

  return (
    <div className="space-y-6">
      {header}
      {seruanTinjauIngatan}
      <TabRencana aktif="daftar" />

      {/* Cari dan saring RHK; formulir GET supaya pilihan tersimpan di URL. */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <form action="/rencana" className="relative max-w-sm flex-1" role="search">
          <Search className="pointer-events-none absolute left-2.5 top-2 size-4 text-slate-400" />
          <input
            type="search"
            name="cari"
            defaultValue={cari}
            placeholder="Cari kode, judul, atau target RHK…"
            aria-label="Cari RHK"
            className={`${inputClass} h-8 pl-8 text-[13px]`}
          />
          {jenis && <input type="hidden" name="jenis" value={jenis} />}
        </form>
        <div className="flex items-center gap-1 text-[13px]">
          {[null, "Utama", "Tambahan"].map((j) => (
            <Link
              key={j ?? "semua"}
              href={tautanJenis(j)}
              aria-current={jenis === j ? "page" : undefined}
              className={`rounded-full px-2.5 py-1 ${jenis === j ? "bg-blue-50 font-medium text-blue-800" : "text-slate-600 hover:bg-slate-100"}`}
            >
              {j ?? "Semua"}
            </Link>
          ))}
        </div>
      </div>

      {(cari || jenis) && (
        <p className="-mt-3 px-1 text-[13px] text-slate-500">
          Menampilkan <strong className="text-slate-800">{tampil.length}</strong> dari {daftarRhk.length} RHK
          {cari ? <> untuk &ldquo;{cari}&rdquo;</> : null}.{" "}
          <Link href="/rencana" className="text-blue-600 hover:underline">
            Hapus filter
          </Link>
        </p>
      )}

      <div className="space-y-3">
        {tampil.map((r) => (
          <div
            key={r.id}
            className="rounded-lg border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300"
          >
            <div className="flex flex-wrap items-baseline gap-2">
              <Tag color={r.jenis === "Tambahan" ? "orange" : "default"}>{r.code}</Tag>
              <span className="font-semibold text-[14px] text-slate-800">
                {r.short_title || r.title}
              </span>
            </div>

            {r.title && r.title !== r.short_title && (
              <p className="mt-1 text-[13px] text-slate-700">{r.title}</p>
            )}

            {r.target_deskripsi && (
              <p className="mt-1.5 text-[12px] text-slate-500 leading-relaxed">
                Target: {r.target_deskripsi}
              </p>
            )}

            {r.default_satuan && (
              <p className="mt-1 text-[11px] text-slate-500">
                Satuan bawaan: {r.default_satuan}
              </p>
            )}

            <div className="mt-2.5 border-t border-slate-100 pt-2.5">
              <IsianFolder
                awal={r.link_bukti}
                endpoint={`/api/rhk/${r.id}`}
                kunci="linkBukti"
                label={`Folder bukti ${r.code}`}
                petunjukKosong="Belum ada folder bukti. Log tanpa tautan akan memakai folder utama."
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
