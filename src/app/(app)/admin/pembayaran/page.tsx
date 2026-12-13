import { PageHeader, Tag } from "@/components/notion/ui";
import { ambilDaftarPembayaranAdmin, ambilDaftarPembayaranTertundaAdmin } from "@/lib/admin-server";
import { LABEL_METODE_BAYAR, type MetodeBayar } from "@/lib/admin";
import { rupiah } from "@/lib/kredit";
import { DaftarPembayaranTertunda } from "./daftar-tertunda";
import { FormPembayaranAdmin } from "./form-pembayaran";

export const metadata = { title: "Pembayaran · Admin · Jejak Kinerja" };

function waktuLengkap(iso: string): string {
  return new Date(iso).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  });
}

export default async function HalamanAdminPembayaran() {
  const [pembayaran, tertunda] = await Promise.all([
    ambilDaftarPembayaranAdmin(50),
    ambilDaftarPembayaranTertundaAdmin(50),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        icon="💳"
        title="Pembayaran & Kuitansi"
        description="Catat pembayaran paket kredit setelah bukti transfer atau QRIS diverifikasi. Kredit dan nomor kuitansi JK/YYYY/XXXX langsung diterbitkan."
      />

      {tertunda.length > 0 && (
        <section aria-labelledby="judul-bayar-tertunda" className="rounded-lg border border-amber-200 bg-amber-50/40 p-5 space-y-3">
          <h2 id="judul-bayar-tertunda" className="text-[15px] font-semibold text-slate-900">
            Pembayaran Tertunda · Menunggu Akun ({tertunda.length})
          </h2>
          <p className="text-[12px] text-slate-600">
            Transaksi Mayar sudah lunas, namun email pembeli belum terdaftar di Jejak Kinerja. Jika pembeli memakai email
            berbeda saat checkout, masukkan email akun terdaftarnya lalu klik Klaim ke Akun.
          </p>
          <DaftarPembayaranTertunda items={tertunda} />
        </section>
      )}

      <section aria-labelledby="judul-catat-bayar" className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <h2 id="judul-catat-bayar" className="text-[15px] font-semibold text-slate-800">Catat Pembayaran Paket</h2>
        <FormPembayaranAdmin />
      </section>

      <section aria-labelledby="judul-riwayat-bayar" className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <h2 id="judul-riwayat-bayar" className="text-[15px] font-semibold text-slate-800">
          Riwayat Pembayaran ({pembayaran.length})
        </h2>
        {pembayaran.length === 0 ? (
          <p className="text-[13px] text-slate-600">Belum ada pembayaran tercatat.</p>
        ) : (
          <div tabIndex={0} role="region" aria-label="Tabel riwayat pembayaran" className="overflow-x-auto rounded focus-visible:outline-2 focus-visible:outline-blue-500">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-slate-200 text-[12px] font-medium text-slate-600">
                  <th className="py-2 pr-3">Nomor</th>
                  <th className="py-2 pr-3">Pengguna</th>
                  <th className="py-2 pr-3">Paket</th>
                  <th className="py-2 pr-3 text-right">Kredit</th>
                  <th className="py-2 pr-3 text-right">Nominal</th>
                  <th className="hidden py-2 pr-3 sm:table-cell">Metode</th>
                  <th className="hidden py-2 sm:table-cell">Tanggal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pembayaran.map((b) => (
                  <tr key={b.id}>
                    <td className="py-2 pr-3 font-mono text-[12px] font-semibold text-slate-900">{b.nomor}</td>
                    <td className="py-2 pr-3">
                      <div className="text-slate-900">{b.email}</div>
                      {b.nama && <div className="text-[12px] text-slate-600">{b.nama}</div>}
                    </td>
                    <td className="py-2 pr-3">
                      <Tag color="blue">{b.paket}</Tag>
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums font-medium text-green-700">
                      +{b.kredit.toLocaleString("id-ID")}
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums text-slate-900">{rupiah(b.nominal)}</td>
                    <td className="py-2 pr-3 text-[12px] text-slate-600 hidden sm:table-cell">
                      {LABEL_METODE_BAYAR[b.metode as MetodeBayar] ?? b.metode}
                      {b.referensi ? ` · ${b.referensi}` : ""}
                    </td>
                    <td className="py-2 text-[12px] text-slate-600 hidden sm:table-cell">{waktuLengkap(b.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
