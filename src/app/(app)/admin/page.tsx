import Link from "next/link";
import { PageHeader, Tag } from "@/components/notion/ui";
import { ambilDaftarPembayaranAdmin, ambilRingkasanAdmin } from "@/lib/admin-server";
import { rupiah } from "@/lib/kredit";
import { LABEL_METODE_BAYAR, type MetodeBayar } from "@/lib/admin";

export const metadata = { title: "Admin — Jejak Kinerja" };

function waktuSingkat(iso: string): string {
  return new Date(iso).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  });
}

export default async function HalamanAdminIkhtisar() {
  const [ringkas, pembayaran] = await Promise.all([ambilRingkasanAdmin(), ambilDaftarPembayaranAdmin(5)]);

  return (
    <div className="space-y-6">
      <PageHeader
        icon="🛡️"
        title="Panel Admin"
        description="Ikhtisar operasional pengguna, pendapatan paket kredit, serta agregat pemakaian token AI. Isi log dan chat pribadi pengguna tetap terlindungi RLS."
      />

      {/* 4 Kartu Metrik Ringkas */}
      <section aria-label="Metrik operasional" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-1">
          <p className="text-[12px] font-medium text-slate-600">Total Pengguna</p>
          <p className="text-[24px] font-bold text-slate-900 tabular-nums">
            {ringkas.totalPengguna.toLocaleString("id-ID")}
          </p>
          <p className="text-[12px] text-slate-600 tabular-nums">
            {ringkas.penggunaAktif30Hari.toLocaleString("id-ID")} aktif 30 hari terakhir
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-1">
          <p className="text-[12px] font-medium text-slate-600">Total Pendapatan</p>
          <p className="text-[24px] font-bold text-slate-900 tabular-nums">{rupiah(ringkas.totalPendapatan)}</p>
          <p className="text-[12px] text-slate-600 tabular-nums">
            {ringkas.totalPembayaran.toLocaleString("id-ID")} transaksi tercatat
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-1">
          <p className="text-[12px] font-medium text-slate-600">Interaksi AI Bulan Ini</p>
          <p className="text-[24px] font-bold text-slate-900 tabular-nums">
            {ringkas.interaksiBulanIni.toLocaleString("id-ID")}
          </p>
          <p className="text-[12px] text-slate-600 tabular-nums">
            {(ringkas.tokenMasukBulanIni + ringkas.tokenKeluarBulanIni).toLocaleString("id-ID")} token total
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-1">
          <p className="text-[12px] font-medium text-slate-600">Kredit Beredar</p>
          <p className="text-[24px] font-bold text-slate-900 tabular-nums">
            {ringkas.kreditBeredar.toLocaleString("id-ID")}
          </p>
          <p className="text-[12px] text-slate-600">Akumulasi saldo seluruh akun</p>
        </div>
      </section>

      {/* Rekap Pemakaian AI per Fitur */}
      <section aria-labelledby="judul-ai-fitur" className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <div>
          <h2 id="judul-ai-fitur" className="text-[15px] font-semibold text-slate-800">Pemakaian AI per Fitur &amp; Model</h2>
          <p className="mt-0.5 text-[13px] text-slate-600">Agregat pemakaian model bahasa (tidak termasuk penahanan sementara).</p>
        </div>
        {ringkas.pemakaianPerFitur.length === 0 ? (
          <p className="text-[13px] text-slate-600">Belum ada catatan pemakaian AI.</p>
        ) : (
          <div tabIndex={0} role="region" aria-label="Tabel pemakaian AI per fitur" className="overflow-x-auto rounded focus-visible:outline-2 focus-visible:outline-blue-500">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-slate-200 text-[12px] font-medium text-slate-600">
                  <th className="py-2 pr-3">Fitur</th>
                  <th className="py-2 pr-3">Model</th>
                  <th className="py-2 pr-3 text-right">Permintaan</th>
                  <th className="py-2 pr-3 text-right">Panggilan</th>
                  <th className="py-2 pr-3 text-right">Token Masuk</th>
                  <th className="py-2 text-right">Token Keluar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ringkas.pemakaianPerFitur.map((row) => (
                  <tr key={`${row.fitur}-${row.model}`}>
                    <td className="py-2 pr-3 font-medium text-slate-800">{row.fitur}</td>
                    <td className="py-2 pr-3 font-mono text-[12px] text-slate-600">{row.model}</td>
                    <td className="py-2 pr-3 text-right tabular-nums text-slate-700">
                      {row.permintaan.toLocaleString("id-ID")}
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums text-slate-700">
                      {row.panggilan.toLocaleString("id-ID")}
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums text-slate-700">
                      {row.tokenMasuk.toLocaleString("id-ID")}
                    </td>
                    <td className="py-2 text-right tabular-nums font-medium text-slate-900">
                      {row.tokenKeluar.toLocaleString("id-ID")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 5 Pembayaran Terbaru */}
      <section aria-labelledby="judul-bayar-baru" className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="judul-bayar-baru" className="text-[15px] font-semibold text-slate-800">Pembayaran Terbaru</h2>
          <Link href="/admin/pembayaran" className="text-[13px] font-medium text-blue-700 hover:underline">
            Kelola &amp; Catat Pembayaran →
          </Link>
        </div>
        {pembayaran.length === 0 ? (
          <p className="text-[13px] text-slate-600">Belum ada transaksi pembayaran tercatat.</p>
        ) : (
          <ul className="divide-y divide-slate-100 text-[13px]">
            {pembayaran.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[12px] font-semibold text-slate-800">{b.nomor}</span>
                    <Tag color="blue">{b.paket}</Tag>
                    <span className="text-slate-700 truncate">{b.email}</span>
                  </div>
                  <p className="mt-0.5 text-[12px] text-slate-600">
                    {waktuSingkat(b.createdAt)} · {LABEL_METODE_BAYAR[b.metode as MetodeBayar] ?? b.metode}
                    {b.referensi ? ` · ref. ${b.referensi}` : ""}
                  </p>
                </div>
                <div className="text-right tabular-nums">
                  <p className="font-semibold text-slate-900">{rupiah(b.nominal)}</p>
                  <p className="text-[12px] text-green-700">+{b.kredit.toLocaleString("id-ID")} kredit</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
