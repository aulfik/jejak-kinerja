import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PageHeader, Callout } from "@/components/notion/ui";
import { TombolTahun } from "@/components/pilih-tahun";

/**
 * Layar saat tahun yang dibuka belum punya Rencana SKP. Pengguna baru diarahkan ke impor; pengguna lama
 * (punya Rencana tahun lain) diberi tahu bahwa kegiatan tetap bisa dicatat sebagai "menunggu RHK".
 */
export function RencanaBelumAda(props: {
  icon: string;
  judul: string;
  tahun: number;
  /** Tahun lain yang punya Rencana SKP, terbaru dulu. */
  tahunLain: number[];
  /** Jumlah log tahun ini yang menunggu RHK. */
  menunggu?: number;
  /** Teks tambahan khusus halaman. */
  keterangan?: string;
}) {
  const baru = props.tahunLain.length === 0;
  return (
    <div className="mx-auto max-w-2xl space-y-4 py-8">
      <PageHeader
        icon={props.icon}
        title={props.judul}
        description={
          baru
            ? "Masukkan Rencana SKP yang sudah disetujui atasan. Dari dokumen itu sistem mengenali RHK dan indikator Anda."
            : `Rencana SKP ${props.tahun} belum dimasukkan.`
        }
      />
      <Callout icon="💡" tone="blue">
        <p className="font-medium text-slate-800">
          {baru ? "Mulai dengan Mengimpor Dokumen" : `Masukkan Rencana SKP ${props.tahun}`}
        </p>
        <p className="mt-1 text-slate-600">
          {baru
            ? "Anda dapat mengunggah berkas PDF unduhan e-SKP BKN atau menempelkan teks Rencana SKP langsung."
            : `Selama Rencana SKP ${props.tahun} belum ada, kegiatan ${props.tahun} tetap bisa dicatat dan disimpan sebagai "menunggu RHK". Setelah Rencana SKP-nya dimasukkan, pilih RHK untuk log tersebut di halaman Log Harian.`}
          {props.keterangan ? ` ${props.keterangan}` : ""}
        </p>
        {!!props.menunggu && (
          <p className="mt-2 text-slate-700">
            Saat ini ada <strong>{props.menunggu}</strong> log {props.tahun} yang menunggu RHK.
          </p>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            href="/rencana/impor"
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-1.5 text-[13px] font-medium text-white transition-colors hover:bg-blue-700"
          >
            <span>{baru ? "Masukkan Rencana SKP" : `Masukkan Rencana SKP ${props.tahun}`}</span>
            <ArrowRight className="size-3.5" />
          </Link>
          {props.tahunLain.slice(0, 2).map((t) => (
            <TombolTahun key={t} tahun={t}>
              Buka SKP {t}
            </TombolTahun>
          ))}
        </div>
      </Callout>
    </div>
  );
}
