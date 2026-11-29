import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/notion/ui";
import { labelMetodeMasuk } from "@/lib/profil";
import { FileDown, LogOut } from "lucide-react";
import { HapusAkun } from "../hapus-akun";

export const metadata = { title: "Akun — Pengaturan — Jejak Kinerja" };

const waktu = (t?: string | null) =>
  t ? new Date(t).toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Jakarta" }) : "-";

export default async function HalamanAkun() {
  const supabase = await createClient();
  const [
    {
      data: { user },
    },
    { data: rencanaRows },
    { data: logRows },
  ] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from("rencana_skp").select("tahun").eq("status", "aktif"),
    supabase.from("logs").select("tanggal").order("tanggal", { ascending: false }).limit(200),
  ]);
  const metode = [...new Set((user?.identities ?? []).map((i) => i.provider))].map(labelMetodeMasuk);

  const tahunSet = new Set<number>();
  for (const r of rencanaRows ?? []) if (typeof r.tahun === "number") tahunSet.add(r.tahun);
  for (const l of logRows ?? []) {
    const t = Number(String(l.tanggal).slice(0, 4));
    if (Number.isInteger(t) && t >= 2000 && t <= 2100) tahunSet.add(t);
  }
  const daftarTahun = [...tahunSet].sort((a, b) => b - a);

  return (
    <>
      <PageHeader icon="🔑" title="Akun" description="Email, cara masuk, sesi, dan penghapusan akun." />

      <section aria-labelledby="judul-akun" className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <h2 id="judul-akun" className="text-[15px] font-semibold text-slate-800">Informasi Akun</h2>
        <dl className="grid grid-cols-1 gap-3 text-[13px] sm:grid-cols-2">
          <div>
            <dt className="text-[11px] uppercase tracking-wider text-slate-500">Email</dt>
            <dd className="font-medium text-slate-700 break-all">{user?.email ?? "-"}</dd>
          </div>
          <div>
            <dt className="text-[11px] uppercase tracking-wider text-slate-500">Metode masuk</dt>
            <dd className="font-medium text-slate-700">{metode.length ? metode.join(", ") : "Kode lewat email"}</dd>
          </div>
          <div>
            <dt className="text-[11px] uppercase tracking-wider text-slate-500">Terakhir masuk</dt>
            <dd className="font-medium text-slate-700">{waktu(user?.last_sign_in_at)}</dd>
          </div>
          <div>
            <dt className="text-[11px] uppercase tracking-wider text-slate-500">Terdaftar sejak</dt>
            <dd className="font-medium text-slate-700">{waktu(user?.created_at)}</dd>
          </div>
        </dl>
        <p className="text-[12px] text-slate-500">
          Jejak Kinerja tidak memakai kata sandi. Masuk dengan Google atau kode yang dikirim ke email; keduanya
          menuju akun yang sama bila emailnya sama.
        </p>
      </section>

      <section aria-labelledby="judul-sesi" className="rounded-lg border border-slate-200 bg-white p-5 space-y-2">
        <h2 id="judul-sesi" className="text-[15px] font-semibold text-slate-800">Sesi</h2>
        <p className="text-[13px] text-slate-600">
          Keluar dari semua perangkat bila Anda pernah masuk di komputer bersama atau ponsel Anda hilang. Anda perlu
          masuk lagi di perangkat ini.
        </p>
        <form action="/auth/keluar?semua=1" method="post">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 text-[13px] font-medium text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="size-3.5" />
            Keluar dari semua perangkat
          </button>
        </form>
      </section>

      <section aria-labelledby="judul-arsip" className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <div>
          <h2 id="judul-arsip" className="text-[15px] font-semibold text-slate-800">Arsip &amp; Cadangan Data</h2>
          <p className="mt-1 text-[13px] text-slate-600">
            Unduh salinan lengkap data kinerja per tahun dalam format PDF, CSV log harian, atau JSON tanpa memotong kredit AI.
          </p>
        </div>
        {daftarTahun.length === 0 ? (
          <p className="text-[13px] text-slate-600">Belum ada Rencana SKP atau log tersimpan untuk diunduh.</p>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-md border border-slate-200">
            {daftarTahun.map((th) => (
              <li key={th} className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 text-[13px]">
                <span className="font-semibold text-slate-800 tabular-nums">Tahun {th}</span>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={`/api/arsip?tahun=${th}&format=pdf`}
                    download
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[12px] font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <FileDown className="size-3.5" />
                    Arsip PDF
                  </a>
                  <a
                    href={`/api/arsip?tahun=${th}&format=zip`}
                    download
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[12px] font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <FileDown className="size-3.5" />
                    Bundel ZIP
                  </a>
                  <a
                    href={`/api/log/ekspor?tahun=${th}`}
                    download
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[12px] font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Log CSV
                  </a>
                  <a
                    href={`/api/arsip?tahun=${th}&format=json`}
                    download
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[12px] font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cadangan JSON
                  </a>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <HapusAkun />
    </>
  );
}
