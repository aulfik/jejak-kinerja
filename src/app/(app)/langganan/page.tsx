import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/notion/ui";
import { ambilKredit } from "@/lib/kredit-server";
import { LABEL_FITUR, LABEL_MUTASI, rupiah } from "@/lib/kredit";
import { DaftarPaket } from "@/components/kredit-habis";
import { ambilKontakAdmin } from "@/lib/kontak-server";
import { FileDown } from "lucide-react";
import { NavPengaturan } from "../pengaturan/nav-pengaturan";

export const metadata = { title: "Kredit & Paket · Jejak Kinerja" };

const waktu = (t: string) =>
  new Date(t).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });

export default async function HalamanLangganan() {
  const supabase = await createClient();
  const [kredit, { data: mutasi }, { data: bayar }, kontakAdmin] = await Promise.all([
    ambilKredit(supabase),
    supabase
      .from("kredit_mutasi")
      .select("id, jumlah, jenis, fitur, keterangan, created_at")
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("pembayaran")
      .select("id, nomor, paket, kredit, nominal, created_at")
      .order("created_at", { ascending: false }),
    ambilKontakAdmin(),
  ]);
  const saldo = kredit?.saldo ?? 0;

  return (
    <div className="mx-auto max-w-2xl space-y-6 py-2">
      <NavPengaturan />
      <PageHeader
        icon="🪙"
        title="Kredit & Paket"
        description="Fitur AI memakai kredit sesuai pemakaiannya. Kredit tidak hangus dan tidak ada langganan berulang."
      />

      <section id="kredit" aria-labelledby="judul-saldo" className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="judul-saldo" className="text-[15px] font-semibold text-slate-800">
            Saldo
          </h2>
          <p className="text-[13px] text-slate-600">
            <strong className={`text-[24px] tabular-nums ${saldo <= 0 ? "text-red-700" : "text-slate-900"}`}>
              {saldo.toLocaleString("id-ID")}
            </strong>{" "}
            kredit
          </p>
        </div>
        <p className="text-[13px] text-slate-600">
          Perkiraan pemakaian: satu catatan 1–3 kredit, realisasi satu RHK ±8 kredit, impor Rencana SKP ±18 kredit. Melihat,
          mengubah, mengekspor, dan menghapus data tidak memakai kredit.
        </p>
        <DaftarPaket waAdmin={kontakAdmin.wa} telegramAdmin={kontakAdmin.telegram} />
        <p className="text-[12px] text-slate-600">
          Setelah pembayaran diterima, admin menambahkan kredit ke akun Anda dan kuitansinya muncul di bawah.
        </p>
      </section>

      <section aria-labelledby="judul-bayar" className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 id="judul-bayar" className="text-[15px] font-semibold text-slate-800">
          Pembayaran
        </h2>
        {bayar?.length ? (
          <ul className="mt-2 divide-y divide-slate-100 text-[13px]">
            {bayar.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="min-w-0">
                  <span className="font-medium text-slate-800">{b.paket}</span>{" "}
                  <span className="text-slate-600">
                    · {b.kredit.toLocaleString("id-ID")} kredit · {rupiah(b.nominal)}
                  </span>
                  <span className="block text-[12px] text-slate-600">
                    {b.nomor} · {waktu(b.created_at)}
                  </span>
                </span>
                <a
                  href={`/api/kuitansi/${b.id}`}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[12px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  <FileDown className="size-3.5" />
                  Kuitansi PDF
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-[13px] text-slate-600">Belum ada pembayaran.</p>
        )}
      </section>

      <section aria-labelledby="judul-riwayat" className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 id="judul-riwayat" className="text-[15px] font-semibold text-slate-800">
          Riwayat kredit
        </h2>
        {mutasi?.length ? (
          <ul className="mt-1 divide-y divide-slate-100 text-[13px]">
            {mutasi.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 py-1.5">
                <span className="min-w-0 text-slate-700">
                  {m.jenis === "pakai" ? (LABEL_FITUR[m.fitur ?? ""] ?? LABEL_MUTASI.pakai) : (m.keterangan ?? LABEL_MUTASI[m.jenis])}
                  <span className="ml-2 text-[12px] text-slate-600">{waktu(m.created_at)}</span>
                </span>
                <span className={`shrink-0 tabular-nums font-medium ${m.jumlah < 0 ? "text-slate-700" : "text-green-700"}`}>
                  {m.jumlah > 0 ? "+" : ""}
                  {m.jumlah.toLocaleString("id-ID")}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-[13px] text-slate-600">Belum ada riwayat.</p>
        )}
      </section>
    </div>
  );
}
