import Link from "next/link";
import { Search } from "lucide-react";
import { PageHeader, inputClass } from "@/components/notion/ui";
import { bersihkanCariAdmin } from "@/lib/admin";
import { ambilDaftarPenggunaAdmin } from "@/lib/admin-server";
import { TabelPenggunaAdmin } from "./tabel-pengguna";

export const metadata = { title: "Pengguna — Admin — Jejak Kinerja" };

export default async function HalamanAdminPengguna({
  searchParams,
}: {
  searchParams: Promise<{ cari?: string }>;
}) {
  const { cari: cariParam } = await searchParams;
  const cari = bersihkanCariAdmin(cariParam);
  const pengguna = await ambilDaftarPenggunaAdmin(cari, 50, 0);

  return (
    <div className="space-y-5">
      <PageHeader
        icon="👥"
        title="Pengguna & Kredit"
        description="Cari akun berdasarkan email, nama, atau instansi lalu lakukan koreksi saldo kredit bila diperlukan."
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <form action="/admin/pengguna" className="relative flex flex-1 max-w-md gap-2" role="search">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-2 size-4 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              name="cari"
              defaultValue={cari}
              placeholder="Cari email, nama, unit kerja, instansi…"
              aria-label="Cari pengguna"
              className={`${inputClass} h-8 pl-8 text-[13px]`}
            />
          </div>
          <button
            type="submit"
            className="h-8 rounded-md bg-slate-900 px-3 text-[13px] font-medium text-white hover:bg-slate-800"
          >
            Cari
          </button>
          {cari && (
            <Link
              href="/admin/pengguna"
              className="inline-flex h-8 items-center rounded-md border border-slate-200 px-2.5 text-[13px] text-slate-700 hover:bg-slate-50"
            >
              Reset
            </Link>
          )}
        </form>
        <p className="text-[13px] text-slate-600 tabular-nums">
          Menampilkan <strong>{pengguna.length}</strong> akun
        </p>
      </div>

      <TabelPenggunaAdmin pengguna={pengguna} />
    </div>
  );
}
