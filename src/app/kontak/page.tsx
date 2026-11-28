import Link from "next/link";
import { HalamanPublik } from "@/components/halaman-publik";
import { bacaKontakAdmin, tautanTelegram, tautanWa } from "@/lib/kontak";
import { FormLaporan } from "./form-laporan";

export const metadata = {
  title: "Kontak — Jejak Kinerja",
  description: "Hubungi CS Telegram atau WhatsApp Bisnis Jejak Kinerja untuk pertanyaan, pembelian kredit, atau laporan masalah.",
};

export default function HalamanKontak() {
  const { telegram, wa } = bacaKontakAdmin();
  const sapaan = "Halo CS Jejak Kinerja, saya ingin bertanya:";
  const linkTelegram = tautanTelegram(telegram, sapaan);
  const linkWa = tautanWa(wa, sapaan);

  return (
    <HalamanPublik>
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">Kontak CS</h1>
      <p className="mt-2 text-[14px] text-slate-600">
        Pertanyaan umum biasanya sudah terjawab di <Link href="/bantuan" className="font-medium text-blue-700 hover:underline">Pusat Bantuan</Link>{" "}
        atau <Link href="/bantuan/istilah" className="font-medium text-blue-700 hover:underline">Daftar Istilah Kinerja</Link>.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <section aria-labelledby="judul-telegram" className="rounded-lg border border-slate-200 p-5">
          <h2 id="judul-telegram" className="text-[16px] font-semibold text-slate-900">CS Telegram</h2>
          <p className="mt-1 text-[13px] text-slate-600">Untuk bantuan cepat, kendala penggunaan, atau konfirmasi pembelian kredit.</p>
          {linkTelegram ? (
            <a
              href={linkTelegram}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-block rounded-md bg-sky-700 px-4 py-2 text-[14px] font-medium text-white hover:bg-sky-800"
            >
              Chat CS di Telegram (@{telegram})
            </a>
          ) : (
            <p className="mt-3 text-[13px] text-slate-600">Username CS Telegram belum diatur.</p>
          )}
        </section>

        <section aria-labelledby="judul-wa" className="rounded-lg border border-slate-200 p-5">
          <h2 id="judul-wa" className="text-[16px] font-semibold text-slate-900">WhatsApp Bisnis CS</h2>
          <p className="mt-1 text-[13px] text-slate-600">Setiap hari kerja, respons bertahap sesuai antrean CS.</p>
          {linkWa ? (
            <a
              href={linkWa}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-block rounded-md bg-blue-600 px-4 py-2 text-[14px] font-medium text-white hover:bg-blue-700"
            >
              Chat CS di WhatsApp Bisnis
            </a>
          ) : (
            <p className="mt-3 text-[13px] text-slate-600">Nomor WhatsApp Bisnis CS belum diatur.</p>
          )}
        </section>
      </div>

      <section aria-labelledby="judul-lapor" className="mt-6 rounded-lg border border-slate-200 p-5">
        <h2 id="judul-lapor" className="text-[16px] font-semibold text-slate-900">Laporkan masalah</h2>
        <p className="mt-1 text-[13px] text-slate-600">
          Tulis apa yang terjadi lalu kirim lewat CS Telegram atau WhatsApp Bisnis; jangan sertakan NIP, kata sandi, atau kode masuk.
        </p>
        <FormLaporan telegram={telegram} wa={wa} />
      </section>
    </HalamanPublik>
  );
}
