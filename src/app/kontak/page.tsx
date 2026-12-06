import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { HalamanPublik } from "@/components/halaman-publik";
import { JsonLd } from "@/components/json-ld";
import { TautanSosial } from "@/components/tautan-sosial";
import { bacaEmailKontak, tautanEmail, tautanTelegram, tautanWa } from "@/lib/kontak";
import { ambilKontakAdmin } from "@/lib/kontak-server";
import { buatMetadataPublik, jsonLdBreadcrumb, jsonLdContactPage } from "@/lib/seo";
import { bacaTautanSosial, tautanGithubIsu } from "@/lib/sosial";
import { FormLaporan } from "./form-laporan";

export const metadata = buatMetadataPublik({
  judul: "Kontak · Jejak Kinerja",
  deskripsi: "Hubungi CS Telegram, WhatsApp Bisnis, Email resmi (halo@jejakkinerja.id), GitHub, atau media sosial Jejak Kinerja untuk pertanyaan, masukan, atau laporan masalah.",
  jalur: "/kontak",
});

export const revalidate = 60;

export default async function HalamanKontak() {
  const { telegram, wa } = await ambilKontakAdmin();
  const emailKontak = bacaEmailKontak();
  const sosial = bacaTautanSosial();
  const githubIsu = tautanGithubIsu(sosial);
  const sapaan = "Halo CS Jejak Kinerja, saya ingin bertanya:";
  const linkTelegram = tautanTelegram(telegram, sapaan);
  const linkWa = tautanWa(wa, sapaan);
  const linkEmail = tautanEmail(emailKontak, "Pertanyaan tentang Jejak Kinerja");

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
        Pertanyaan umum biasanya sudah terjawab di <Link href="/bantuan" className="font-medium text-blue-700 hover:underline">Pusat Bantuan</Link>{" "}
        atau <Link href="/bantuan/istilah" className="font-medium text-blue-700 hover:underline">Daftar Istilah Kinerja</Link>.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
            <p className="mt-3 text-[13px] text-slate-600">
              Kanal CS Telegram langsung belum diaktifkan. Gunakan formulir di bawah atau{" "}
              {githubIsu ? (
                <a href={githubIsu} target="_blank" rel="noopener noreferrer" className="font-medium text-blue-700 hover:underline">
                  buka isu di GitHub
                </a>
              ) : (
                "kanal komunitas yang tersedia"
              )}
              .
            </p>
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
            <p className="mt-3 text-[13px] text-slate-600">
              Nomor WhatsApp Bisnis belum dipasang pada instansi ini. Anda tetap dapat mengikuti pembaruan lewat kanal di bawah.
            </p>
          )}
        </section>

        <section aria-labelledby="judul-email" className="rounded-lg border border-slate-200 p-5">
          <h2 id="judul-email" className="text-[16px] font-semibold text-slate-900">Email Resmi</h2>
          <p className="mt-1 text-[13px] text-slate-600">
            Untuk pertanyaan umum, masukan, kerja sama kampus atau instansi, dan korespondensi tertulis.
          </p>
          {emailKontak && linkEmail ? (
            <a
              href={linkEmail}
              className="mt-3 inline-block rounded-md border border-blue-200 bg-blue-50 px-4 py-2 text-[14px] font-medium text-blue-800 hover:bg-blue-100"
            >
              {emailKontak}
            </a>
          ) : (
            <p className="mt-3 text-[13px] text-slate-600">
              Alamat email kontak tidak ditampilkan pada instansi ini.
            </p>
          )}
        </section>
      </div>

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
        <h2 id="judul-lapor" className="text-[16px] font-semibold text-slate-900">Laporkan masalah</h2>
        <p className="mt-1 text-[13px] text-slate-600">
          Tulis apa yang terjadi lalu kirim lewat CS Telegram, WhatsApp Bisnis, atau email resmi; jangan sertakan NIP, kata sandi, atau kode masuk.
        </p>
        <FormLaporan telegram={telegram} wa={wa} email={emailKontak} githubIsu={githubIsu} />
      </section>
    </HalamanPublik>
  );
}
