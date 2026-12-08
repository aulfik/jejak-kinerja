import { Coins } from "lucide-react";
import { PAKET_KREDIT, rupiah, tautanBayarPaket } from "@/lib/kredit";
import { bacaEmailKontak, tautanBeliEmail, tautanTelegram, tautanWa } from "@/lib/kontak";
import { TombolBayarMayar } from "./tombol-bayar-mayar";

function pesanBeliPaket(paket?: string): string {
  return paket
    ? `Halo Pengelola Jejak Kinerja, saya ingin membeli ${paket}.`
    : "Halo Pengelola Jejak Kinerja, saya ingin menambah kredit.";
}

/** Tautan WhatsApp Bisnis CS untuk membeli paket kredit. */
export function tautanBeliKredit(waAdmin: string | null, paket?: string): string | null {
  return tautanWa(waAdmin, pesanBeliPaket(paket));
}

/** Tautan CS Telegram untuk membeli paket kredit. */
export function tautanBeliTelegram(telegramAdmin: string | null, paket?: string): string | null {
  return tautanTelegram(telegramAdmin, pesanBeliPaket(paket));
}

/** Daftar paket kredit dengan tombol beli lewat kanal yang aktif (Email, CS Telegram, WhatsApp Bisnis). */
export function DaftarPaket({
  waAdmin,
  telegramAdmin = null,
  emailAdmin,
  pakaiCheckoutApi = false,
}: {
  waAdmin: string | null;
  telegramAdmin?: string | null;
  emailAdmin?: string | null;
  pakaiCheckoutApi?: boolean;
}) {
  const emailAktif = emailAdmin === undefined ? bacaEmailKontak() : emailAdmin;
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {PAKET_KREDIT.map((p) => {
        const keterangan = `${p.nama} (${p.kredit.toLocaleString("id-ID")} kredit, ${rupiah(p.harga)})`;
        const linkBayar = tautanBayarPaket(p.nama);
        const adaMayar = Boolean(linkBayar || pakaiCheckoutApi);
        const linkTg = tautanBeliTelegram(telegramAdmin, keterangan);
        const linkWa = tautanBeliKredit(waAdmin, keterangan);
        const linkEmail = tautanBeliEmail(emailAktif, keterangan);
        const adaKanalLain = Boolean(adaMayar || linkTg || linkWa);
        return (
          <li key={p.nama} className="rounded-md border border-slate-200 bg-white p-3">
            <p className="text-[13px] font-semibold text-slate-800">{p.nama}</p>
            <p className="text-[18px] font-bold text-slate-900 tabular-nums">{p.kredit.toLocaleString("id-ID")} kredit</p>
            <p className="text-[12px] text-slate-600">{rupiah(p.harga)} · tidak hangus</p>
            {(adaMayar || linkTg || linkWa || linkEmail) && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {pakaiCheckoutApi ? (
                  <TombolBayarMayar paket={p.nama} fallbackUrl={linkBayar} />
                ) : (
                  linkBayar && (
                    <a
                      href={linkBayar}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block rounded-md bg-blue-600 px-3 py-1.5 text-[12px] font-medium text-white hover:bg-blue-700"
                    >
                      Bayar via Mayar
                    </a>
                  )
                )}
                {linkTg && (
                  <a
                    href={linkTg}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block rounded-md bg-sky-700 px-3 py-1.5 text-[12px] font-medium text-white hover:bg-sky-800"
                  >
                    Beli lewat Telegram
                  </a>
                )}
                {linkWa && (
                  <a
                    href={linkWa}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block rounded-md bg-blue-600 px-3 py-1.5 text-[12px] font-medium text-white hover:bg-blue-700"
                  >
                    Beli lewat WhatsApp
                  </a>
                )}
                {linkEmail && (
                  <a
                    href={linkEmail}
                    className={`inline-block rounded-md px-3 py-1.5 text-[12px] font-medium ${
                      !adaKanalLain
                        ? "bg-blue-600 text-white hover:bg-blue-700"
                        : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {adaMayar ? "Konfirmasi lewat Email" : "Beli lewat Email"}
                  </a>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Kotak yang tampil saat kredit tidak cukup untuk langkah AI. */
export function KreditHabis({
  pesan,
  waAdmin,
  telegramAdmin = null,
  emailAdmin,
}: {
  pesan: string;
  waAdmin: string | null;
  telegramAdmin?: string | null;
  emailAdmin?: string | null;
}) {
  return (
    <div role="alert" className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4">
      <div className="flex items-start gap-2.5">
        <Coins className="mt-0.5 size-5 shrink-0 text-amber-700" />
        <div>
          <p className="text-[14px] font-semibold text-slate-900">Kredit tidak cukup</p>
          <p className="text-[13px] text-slate-700">{pesan}</p>
          <p className="mt-1 text-[12px] text-slate-600">
            Kredit dipotong sesuai pemakaian AI. Data Anda tetap bisa dibuka, diubah, dan diekspor tanpa kredit.
          </p>
        </div>
      </div>
      <DaftarPaket waAdmin={waAdmin} telegramAdmin={telegramAdmin} emailAdmin={emailAdmin} />
      <a href="/langganan" data-tanpa-penjaga className="inline-block text-[12px] font-medium text-blue-700 hover:underline">
        Lihat saldo, pembayaran, dan riwayat kredit →
      </a>
    </div>
  );
}
