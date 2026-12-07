import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { HalamanPublik } from "@/components/halaman-publik";
import { JsonLd } from "@/components/json-ld";
import { TautanSosial } from "@/components/tautan-sosial";
import {
  bacaEmailKontak,
  daftarLabelKanalAktif,
  tautanEmail,
  tautanTelegram,
  tautanWa,
} from "@/lib/kontak";
import { ambilKontakAdmin } from "@/lib/kontak-server";
import { buatMetadataPublik, jsonLdBreadcrumb, jsonLdContactPage } from "@/lib/seo";
import { bacaTautanSosial, tautanGithubIsu } from "@/lib/sosial";
import { FormLaporan } from "./form-laporan";

export const metadata = buatMetadataPublik({
  judul: "Kontak · Jejak Kinerja",
  deskripsi:
    "Hubungi pengelola Jejak Kinerja melalui email resmi (halo@jejakkinerja.id), GitHub Issues, atau formulir laporan untuk pertanyaan, pembelian kredit, dan bantuan.",
  jalur: "/kontak",
});

export const revalidate = 60;

export default async function HalamanKontak() {
  const { telegram, wa } = await ambilKontakAdmin();
  const emailKontak = bacaEmailKontak();
  const sosial = bacaTautanSosial();
  const githubIsu = tautanGithubIsu(sosial);
  const sapaan = "Halo Pengelola Jejak Kinerja, saya ingin bertanya:";
  const linkTelegram = tautanTelegram(telegram, sapaan);
  const linkWa = tautanWa(wa, sapaan);
  const linkEmail = tautanEmail(emailKontak, "Pertanyaan tentang Jejak Kinerja");
  const kanalAktif = daftarLabelKanalAktif({ telegram, wa, email: emailKontak });
  const jumlahKartu = [linkTelegram, linkWa, emailKontak && linkEmail, githubIsu].filter(Boolean).length;
  const kolomGrid = jumlahKartu >= 3 ? "sm:grid-cols-2 lg:grid-cols-3" : "sm:grid-cols-2";

  return (
    <HalamanPublik>
      <JsonLd
        data={[
          jsonLdBreadcrumb([
            { nama: "Beranda", jalur: "/" },
            { nama: "Kontak", jalur: "/kontak" },
          ]),
          jsonLdContactPage(emailKontak),
        ]}
      />
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">Kontak &amp; Komunitas</h1>
      <p className="mt-2 text-[14px] text-slate-600">
        Pertanyaan umum biasanya sudah terjawab di{" "}
        <Link href="/bantuan" className="font-medium text-blue-700 hover:underline">
          Pusat Bantuan
        </Link>{" "}
        atau{" "}
        <Link href="/bantuan/istilah" className="font-medium text-blue-700 hover:underline">
          Daftar Istilah Kinerja
        </Link>
        .
      </p>

      {jumlahKartu > 0 && (
        <div className={`mt-8 grid gap-4 ${kolomGrid}`}>
          {emailKontak && linkEmail && (
            <section aria-labelledby="judul-email" className="rounded-lg border border-slate-200 p-5">
              <h2 id="judul-email" className="text-[16px] font-semibold text-slate-900">
                Email Resmi
              </h2>
              <p className="mt-1 text-[13px] text-slate-600">
                Untuk bantuan penggunaan, pemesanan atau konfirmasi paket kredit, pengajuan refund, dan korespondensi tertulis.
              </p>
              <a
                href={linkEmail}
                className="mt-3 inline-block rounded-md bg-blue-600 px-4 py-2 text-[14px] font-medium text-white hover:bg-blue-700"
              >
                {emailKontak}
              </a>
            </section>
          )}

          {linkTelegram && (
            <section aria-labelledby="judul-telegram" className="rounded-lg border border-slate-200 p-5">
              <h2 id="judul-telegram" className="text-[16px] font-semibold text-slate-900">
                CS Telegram
              </h2>
              <p className="mt-1 text-[13px] text-slate-600">
                Untuk bantuan cepat, kendala penggunaan, atau konfirmasi pembelian kredit.
              </p>
              <a
                href={linkTelegram}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-block rounded-md bg-sky-700 px-4 py-2 text-[14px] font-medium text-white hover:bg-sky-800"
              >
                Chat CS di Telegram (@{telegram})
              </a>
            </section>
          )}

          {linkWa && (
            <section aria-labelledby="judul-wa" className="rounded-lg border border-slate-200 p-5">
              <h2 id="judul-wa" className="text-[16px] font-semibold text-slate-900">
                WhatsApp Bisnis CS
              </h2>
              <p className="mt-1 text-[13px] text-slate-600">
                Setiap hari kerja, respons bertahap sesuai antrean layanan.
              </p>
              <a
                href={linkWa}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-block rounded-md bg-blue-600 px-4 py-2 text-[14px] font-medium text-white hover:bg-blue-700"
              >
                Chat CS di WhatsApp Bisnis
              </a>
            </section>
          )}

          {githubIsu && (
            <section aria-labelledby="judul-github-isu" className="rounded-lg border border-slate-200 p-5">
              <h2 id="judul-github-isu" className="text-[16px] font-semibold text-slate-900">
                GitHub Issues
              </h2>
              <p className="mt-1 text-[13px] text-slate-600">
                Untuk pelaporan bug terbuka, usulan fitur, dan diskusi teknis implementasi.
              </p>
              <a
                href={githubIsu}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-4 py-2 text-[14px] font-medium text-slate-700 hover:bg-slate-50"
              >
                <span>Buka GitHub Issues</span>
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </a>
            </section>
          )}
        </div>
      )}

      {sosial.length > 0 && (
        <section aria-labelledby="judul-sosial" className="mt-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 id="judul-sosial" className="text-[18px] font-semibold text-slate-900">
                Repositori &amp; Media Sosial
              </h2>
              <p className="mt-1 text-[13px] text-slate-600">
                Temukan kode sumber, panduan penggunaan, dan pengumuman rilis terbaru.
              </p>
            </div>
            {githubIsu && (
              <a
                href={githubIsu}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-[13px] font-medium text-slate-700 hover:bg-slate-50"
              >
                <span>Laporkan Bug di GitHub</span>
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
          <TautanSosial items={sosial} varian="kartu" className="mt-4" />
        </section>
      )}

      <section aria-labelledby="judul-lapor" className="mt-8 rounded-lg border border-slate-200 p-5">
        <h2 id="judul-lapor" className="text-[16px] font-semibold text-slate-900">
          Laporkan masalah
        </h2>
        <p className="mt-1 text-[13px] text-slate-600">
          Tulis apa yang terjadi lalu kirim lewat{" "}
          {kanalAktif.length > 0 ? kanalAktif.join(", ") : "GitHub Issues"}; jangan sertakan NIP, kata sandi, atau kode masuk.
        </p>
        <FormLaporan telegram={telegram} wa={wa} email={emailKontak} githubIsu={githubIsu} />
      </section>
    </HalamanPublik>
  );
}
