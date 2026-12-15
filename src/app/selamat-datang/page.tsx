import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Sparkles, CheckCircle2, ShieldCheck, HelpCircle, MessageSquare, Compass } from "lucide-react";
import { bacaEmailKontak, buatTombolKontakHero, daftarLabelKanalAktif, tautanTelegram, tautanWa } from "@/lib/kontak";
import { ambilKontakAdmin } from "@/lib/kontak-server";
import { adaTautanBayarLangsung, KREDIT_AWAL, PAKET_KREDIT, rupiah, tautanBayarPaket } from "@/lib/kredit";
import { TombolTema } from "@/components/pilih-tema";
import { LogoJejakKinerja } from "@/components/logo";
import { KakiPublik } from "@/components/halaman-publik";
import { JsonLd } from "@/components/json-ld";
import {
  buatMetadataPublik,
  jsonLdFaqPage,
  jsonLdSoftwareApplication,
  jsonLdWebSite,
} from "@/lib/seo";
import { ContohPeranPublik } from "./contoh-peran";
import { EkosistemFiturBeranda } from "./ekosistem-fitur";
import { MenuMobile } from "./menu-mobile";
import { BannerKeluhan } from "./banner-keluhan";

const DemoOtomatisBeranda = dynamic(
  () => import("./demo-otomatis").then((m) => m.DemoOtomatisBeranda),
  {
    loading: () => (
      <div
        role="status"
        aria-label="Memuat simulasi interaktif"
        className="jk-shimmer h-[420px] w-full rounded-xl border border-slate-200"
      />
    ),
  },
);

const FAQ_BERANDA = [
  {
    tanya: "Apakah data kinerja saya aman?",
    jawab:
      "Setiap data tersimpan pada basis data terisolasi Row Level Security (RLS) sehingga hanya akun Anda yang dapat mengaksesnya. Kami juga tidak menyimpan berkas fisik dokumen bukti Anda di server; aplikasi hanya mencatat nama berkas dan tautan dokumen Google Drive pribadi milik Anda.",
  },
  {
    tanya: "Apakah Jejak Kinerja ini aplikasi resmi pemerintah?",
    jawab:
      "Bukan. Jejak Kinerja adalah alat bantu produktivitas independen untuk mempermudah ASN (pelaksana, pejabat fungsional, tenaga kependidikan, maupun dosen). Aplikasi ini tidak berafiliasi resmi dengan BKN, KemenPANRB, Kemdiktisaintek, maupun instansi/kampus mana pun. Pelaporan resmi tetap Anda salin dan kirimkan ke portal e-Kinerja BKN (formulir e-SKP) atau sistem internal instansi Anda.",
  },
  {
    tanya: "Apakah AI bisa salah dalam menyusun narasi?",
    jawab:
      "Bisa. Sistem kami dirancang dengan aturan ketat untuk tidak pernah mengarang fakta atau angka di luar catatan log Anda. Namun, sebagai pegawai pemilik kinerja, Anda tetap memiliki kewajiban memeriksa kembali draf narasi sebelum menyalinnya ke portal e-Kinerja resmi.",
  },
  {
    tanya: "Bagaimana keamanan saat memakai Bot Telegram atau Server MCP?",
    jawab:
      "Koneksi Bot Telegram memakai kode tautan satu kali, sedangkan Server MCP memakai OAuth 2.1 + PKCE atau token yang dapat dicabut kapan saja dari menu Integrasi. Seluruh permintaan tetap tunduk pada isolasi Row Level Security (RLS) per akun, dan penyimpanan log lewat MCP wajib persetujuan langsung Anda.",
  },
] as const;

export const metadata = buatMetadataPublik({
  judul: "Jejak Kinerja · Asisten Log SKP & Realisasi ASN dan Dosen",
  deskripsi:
    "Ceritakan kegiatan harian seperti mengetik pesan santai. AI menyusun log harian SKP dan draf narasi realisasi per RHK yang siap disalin ke portal e-Kinerja.",
  jalur: "/",
});

export const revalidate = 60;

export default async function HalamanSelamatDatang() {
  const { telegram: telegramAdmin, wa: waAdmin } = await ambilKontakAdmin();
  const emailKontak = bacaEmailKontak();
  const kanalAktif = daftarLabelKanalAktif({ telegram: telegramAdmin, wa: waAdmin, email: emailKontak });
  const teksKanalBeli = kanalAktif.length > 0 ? kanalAktif.join(" atau ") : "halaman Kontak";
  const adaBayarLangsung = adaTautanBayarLangsung();
  const pesanTanya = "Halo Pengelola Jejak Kinerja, saya ingin bertanya tentang aplikasi ini:";
  const linkTelegram = tautanTelegram(telegramAdmin, pesanTanya);
  const linkWa = tautanWa(waAdmin, pesanTanya);
  const tombolKontak = buatTombolKontakHero({ linkTelegram, linkWa });

  return (
    <div className="min-h-screen bg-white text-slate-800 antialiased selection:bg-blue-100">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-5 py-3">
          <Link href="/" className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40">
            <LogoJejakKinerja ukuran="md" />
          </Link>
          <div className="flex items-center gap-2">
            <nav aria-label="Menu utama" className="hidden items-center gap-1 text-[13px] sm:flex">
              <Link href="/fitur/catat" className="rounded-md px-2.5 py-1.5 text-slate-700 hover:bg-slate-50">
                Fitur
              </Link>
              <Link href="/demo" className="rounded-md px-2.5 py-1.5 text-slate-700 hover:bg-slate-50">
                Demo
              </Link>
              <Link href="/bantuan" className="rounded-md px-2.5 py-1.5 text-slate-700 hover:bg-slate-50">
                Bantuan
              </Link>
              <Link href="/tentang" className="hidden rounded-md px-2.5 py-1.5 text-slate-700 hover:bg-slate-50 md:inline-block">
                Tentang
              </Link>
              <Link href="/kontak" className="hidden rounded-md px-2.5 py-1.5 text-slate-700 hover:bg-slate-50 md:inline-block">
                Kontak
              </Link>
            </nav>
            <TombolTema />
            <MenuMobile />
            <Link
              href="/masuk"
              className="hidden rounded-md border border-slate-200 px-3.5 py-1.5 text-[13px] font-medium text-slate-700 hover:bg-slate-50 transition-colors sm:inline-block"
            >
              Masuk
            </Link>
            <Link
              href="/masuk"
              className="rounded-md bg-blue-600 px-3.5 py-1.5 text-[13px] font-medium text-white shadow-xs hover:bg-blue-700 transition-colors"
            >
              Coba gratis
            </Link>
          </div>
        </div>
      </header>

      <main>
      <JsonLd data={[jsonLdWebSite(), jsonLdSoftwareApplication(), jsonLdFaqPage(FAQ_BERANDA)]} />
      {/* Hero Section */}
      <section className="px-5 pt-10 pb-8 sm:pt-16 sm:pb-12 text-center">
        <div className="mx-auto max-w-3xl space-y-6">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-[12px] font-medium text-blue-800">
            <Sparkles className="size-3.5 text-blue-600" />
            <span>Asisten ASN (PNS, PPPK, Pejabat Fungsional &amp; Dosen)</span>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.15]">
            Ceritakan kegiatan harian Anda. <br className="hidden sm:inline" />
            <span className="text-blue-600">AI susun log SKP &amp; realisasi</span> yang siap disalin.
          </h1>

          <p className="mx-auto max-w-2xl text-[15px] leading-relaxed text-slate-600 sm:text-lg">
            Tidak perlu bingung merangkai kata atau mengingat kegiatan berbulan-bulan lalu. Ceritakan kegiatan Anda dengan bahasa santai, sistem kami mengelompokkannya ke RHK yang tepat tanpa mengarang fakta, angka, atau bukti.
          </p>

          <div className="flex flex-col items-center justify-center gap-3 pt-4 sm:flex-row sm:flex-wrap">
            <Link
              href="/masuk"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-6 py-3.5 text-[15px] font-semibold text-white shadow-sm hover:bg-blue-700 transition-colors sm:w-auto"
            >
              <span>Coba gratis sekarang</span>
              <ArrowRight className="size-4" />
            </Link>
            <Link
              href="/demo"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50/70 px-5 py-3.5 text-[15px] font-semibold text-blue-800 hover:bg-blue-100 transition-colors sm:w-auto"
            >
              <Compass className="size-4 text-blue-600" />
              <span>Lihat demo interaktif</span>
            </Link>
            {tombolKontak.map((t) => {
              const ikonClass =
                t.ikon === "telegram" ? "text-sky-600" : t.ikon === "wa" ? "text-emerald-600" : "text-blue-600";
              const cls =
                "inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-5 py-3.5 text-[15px] font-medium text-slate-700 hover:bg-slate-50 transition-colors sm:w-auto";
              if (t.eksternal) {
                return (
                  <a key={t.href} href={t.href} target="_blank" rel="noopener noreferrer" className={cls}>
                    <MessageSquare className={`size-4 ${ikonClass}`} />
                    <span>{t.label}</span>
                  </a>
                );
              }
              return (
                <Link key={t.href} href={t.href} className={cls}>
                  <MessageSquare className={`size-4 ${ikonClass}`} />
                  <span>{t.label}</span>
                </Link>
              );
            })}
          </div>

          <p className="text-[12px] text-slate-600">
            {KREDIT_AWAL} kredit gratis untuk akun baru · Tanpa kartu kredit · Tanpa langganan
          </p>

          <nav
            aria-label="Kanal utama Jejak Kinerja"
            className="hidden flex-wrap items-center justify-center gap-2 pt-1 text-[12px] sm:flex"
          >
            <a
              href="#ekosistem-ai"
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-medium text-slate-700 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-800 transition-colors"
            >
              AI Tanpa Karangan
            </a>
            <a
              href="#ekosistem-telegram"
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-medium text-slate-700 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-800 transition-colors"
            >
              Bot Telegram
            </a>
            <a
              href="#ekosistem-ekstensi"
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-medium text-slate-700 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-800 transition-colors"
            >
              Ekstensi Chrome
            </a>
            <a
              href="#ekosistem-mcp"
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-medium text-slate-700 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-800 transition-colors"
            >
              Server MCP
            </a>
          </nav>
        </div>
      </section>

      <BannerKeluhan />

      {/* Video demo 5 tahap */}
      <section
        aria-label="Video demo 5 tahap Jejak Kinerja"
        className="jk-latar-titik overflow-x-clip border-t border-slate-200/80 bg-slate-50/50 px-4 py-8 sm:px-6 sm:py-12"
      >
        <div className="mx-auto max-w-4xl">
          <DemoOtomatisBeranda />
        </div>
      </section>

      {/* Sebelum vs Sesudah (Contoh Nyata) */}
      <section className="border-t border-slate-100 bg-slate-50/60 px-5 py-14 sm:py-20">
        <div className="mx-auto max-w-4xl space-y-8">
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Dari cerita singkat menjadi draf e-SKP rapi
            </h2>
            <p className="text-[14px] text-slate-600 max-w-xl mx-auto">
              Contoh bagaimana cerita santai Anda diubah menjadi entri log harian baku sesuai format PermenPANRB No. 6/2022 untuk disalin ke portal e-Kinerja BKN (formulir e-SKP).
            </p>
          </div>

          <ContohPeranPublik />
        </div>
      </section>

      {/* Ekosistem 4 Kanal (AI, Telegram, Ekstensi & MCP) */}
      <section
        aria-labelledby="judul-ekosistem"
        className="overflow-x-clip border-t border-slate-100 bg-white px-5 py-12 sm:py-16"
      >
        <div className="mx-auto max-w-4xl space-y-6">
          <div className="text-center space-y-2">
            <h2
              id="judul-ekosistem"
              className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl"
            >
              Satu akun, empat cara mencatat kinerja
            </h2>
            <p className="mx-auto max-w-2xl text-[14px] text-slate-600">
              Catat dari web, kirim pesan suara lewat Telegram, hubungkan ke Claude atau ChatGPT via MCP, lalu pindahkan ke portal e-Kinerja dengan Ekstensi Chrome.
            </p>
          </div>

          <EkosistemFiturBeranda />
        </div>
      </section>

      {/* Alur 4 Langkah Sederhana */}
      <section className="border-t border-slate-100 px-5 py-14 sm:py-20">
        <div className="mx-auto max-w-4xl space-y-10">
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Alur kerja dalam 4 langkah
            </h2>
            <p className="text-[14px] text-slate-600 max-w-xl mx-auto">
              Dari penyusunan Rencana SKP tahunan hingga realisasi triwulan dan tahunan.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 p-5 space-y-2.5">
              <div className="flex size-9 items-center justify-center rounded-lg bg-blue-100 text-sm font-bold text-blue-800">
                1
              </div>
              <h3 className="font-semibold text-slate-900 text-[15px]">Unggah Rencana SKP</h3>
              <p className="text-[13px] text-slate-600 leading-relaxed">
                Unggah berkas PDF Rencana SKP tahunan Anda atau tempel teksnya. AI mengekstrak semua RHK secara otomatis.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 p-5 space-y-2.5">
              <div className="flex size-9 items-center justify-center rounded-lg bg-blue-100 text-sm font-bold text-blue-800">
                2
              </div>
              <h3 className="font-semibold text-slate-900 text-[15px]">Catat lewat chat</h3>
              <p className="text-[13px] text-slate-600 leading-relaxed">
                Ketik kegiatan harian Anda seperti mengobrol biasa. AI menyusun draf log, volume, dan bukti dukungnya.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 p-5 space-y-2.5">
              <div className="flex size-9 items-center justify-center rounded-lg bg-blue-100 text-sm font-bold text-blue-800">
                3
              </div>
              <h3 className="font-semibold text-slate-900 text-[15px]">Susun narasi realisasi</h3>
              <p className="text-[13px] text-slate-600 leading-relaxed">
                Di akhir triwulan, klik satu tombol. AI merangkum puluhan log menjadi narasi realisasi padat per RHK.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 p-5 space-y-2.5">
              <div className="flex size-9 items-center justify-center rounded-lg bg-blue-100 text-sm font-bold text-blue-800">
                4
              </div>
              <h3 className="font-semibold text-slate-900 text-[15px]">Salin atau isi ke portal e-Kinerja</h3>
              <p className="text-[13px] text-slate-600 leading-relaxed">
                Gunakan Salin Berurutan gratis atau ekstensi Chrome untuk memindahkan entri log dan narasi realisasi ke portal e-Kinerja.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Harga: kredit sesuai pemakaian AI (keputusan 10 November 2026) */}
      <section id="harga" className="border-t border-slate-100 bg-slate-50/70 px-5 py-14 sm:py-20">
        <div className="mx-auto max-w-4xl space-y-10">
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Bayar sesuai pemakaian</h2>
            <p className="text-[14px] text-slate-600">
              Fitur AI memakai kredit sesuai pemakaian, tanpa langganan dan tidak hangus. Melihat, mengubah, dan mengekspor data selalu gratis.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3 items-stretch">
            <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Mulai gratis</h3>
                  <p className="text-[13px] text-slate-600 mt-0.5">Untuk mencoba seluruh alur</p>
                </div>
                <div>
                  <div className="text-2xl font-extrabold text-slate-900">Rp0</div>
                  <div className="text-[13px] text-slate-600">{KREDIT_AWAL} kredit, sekali per akun</div>
                </div>
                <ul className="space-y-2.5 text-[13px] text-slate-700">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 size-4 text-emerald-600 shrink-0" />
                    <span>Perkiraan cukup untuk 1 impor Rencana SKP, ±15 catatan, dan 1–2 RHK realisasi</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 size-4 text-emerald-600 shrink-0" />
                    <span>Ekspor CSV dan Salin Berurutan tanpa kredit</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 size-4 text-emerald-600 shrink-0" />
                    <span>Ekstensi portal: butuh paket berbayar; Salin Berurutan tetap gratis</span>
                  </li>
                </ul>
              </div>
              <div className="pt-6">
                <Link
                  href="/masuk"
                  className="block w-full text-center rounded-lg border border-slate-200 bg-slate-50 py-2.5 text-[14px] font-semibold text-slate-800 hover:bg-slate-100 transition-colors"
                >
                  Coba gratis sekarang
                </Link>
              </div>
            </div>

            {PAKET_KREDIT.map((p, i) => {
              const linkBayar = tautanBayarPaket(p.nama);
              return (
                <div
                  key={p.nama}
                  className={`relative flex flex-col justify-between rounded-xl bg-white p-6 ${i === PAKET_KREDIT.length - 1 ? "border-2 border-blue-600 shadow-md" : "border border-slate-200 shadow-xs"}`}
                >
                  {i === PAKET_KREDIT.length - 1 && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-blue-600 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
                      Paling hemat
                    </div>
                  )}
                  <div className="space-y-4 pt-1">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">{p.nama}</h3>
                      <p className="text-[13px] text-slate-600 mt-0.5">{p.kredit.toLocaleString("id-ID")} kredit, sekali beli</p>
                    </div>
                    <div className="text-3xl font-extrabold text-slate-900">{rupiah(p.harga)}</div>
                    <ul className="space-y-2.5 text-[13px] text-slate-700">
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="size-4 text-blue-600 shrink-0" />
                        <span>Untuk semua fitur AI: catat, realisasi, impor, dan revisi</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="size-4 text-blue-600 shrink-0" />
                        <span>Ekstensi pengisi portal e-Kinerja langsung aktif</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="size-4 text-blue-600 shrink-0" />
                        <span>Kuitansi pembayaran PDF (penerbit perorangan)</span>
                      </li>
                    </ul>
                  </div>
                  <div className="pt-6">
                    {linkBayar ? (
                      <a
                        href={linkBayar}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex w-full items-center justify-center gap-1.5 rounded-lg py-2.5 text-[14px] font-semibold transition-colors ${i === PAKET_KREDIT.length - 1 ? "bg-blue-600 text-white shadow-xs hover:bg-blue-700" : "border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100"}`}
                      >
                        <span>Beli sekarang</span>
                        <ArrowUpRight className="size-4" aria-hidden="true" />
                      </a>
                    ) : (
                      <Link
                        href="/masuk"
                        className={`block w-full text-center rounded-lg py-2.5 text-[14px] font-semibold transition-colors ${i === PAKET_KREDIT.length - 1 ? "bg-blue-600 text-white shadow-xs hover:bg-blue-700" : "border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100"}`}
                      >
                        Daftar lalu beli
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-center text-[12px] text-slate-600">
            Perkiraan pemakaian pada model standar: satu catatan 1–3 kredit, realisasi satu RHK ±8 kredit, impor Rencana SKP ±18 kredit.{" "}
            {adaBayarLangsung ? (
              <>
                Pembelian paket diproses langsung melalui tautan pembayaran Mayar (QRIS, Virtual Account, e-wallet) menggunakan alamat email akun Jejak Kinerja Anda, atau melalui {teksKanalBeli} (lihat{" "}
              </>
            ) : (
              <>Pembelian paket saat ini diproses melalui {teksKanalBeli} (lihat{" "}</>
            )}
            <Link href="/kontak" className="font-medium text-blue-700 underline underline-offset-2 hover:text-blue-800">
              halaman Kontak
            </Link>
            ). Kredit yang belum dipakai dapat diajukan pengembalian dana dalam 7 hari (lihat{" "}
            <Link href="/syarat" className="font-medium text-blue-700 underline underline-offset-2 hover:text-blue-800">
              Syarat Layanan
            </Link>
            ).
          </p>
          <p className="text-center text-[12px] text-slate-600">
            Jejak Kinerja bersifat open-source (AGPL-3.0). Anda dapat memasangnya sendiri atau memakai kunci API AI pribadi (Anthropic, OpenAI, atau endpoint kompatibel OpenAI termasuk River AI) di layanan cloud tanpa memotong kredit; paket kredit ditujukan bagi pengguna layanan AI terkelola dan akses ekstensi portal.
          </p>
        </div>
      </section>

      {/* Pertanyaan yang Sering Diajukan (FAQ) */}
      <section className="px-5 py-14 sm:py-20">
        <div className="mx-auto max-w-3xl space-y-8">
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Pertanyaan yang sering diajukan (FAQ)
            </h2>
            <p className="text-[14px] text-slate-600">
              Jawaban terbuka dan transparan mengenai operasional dan keamanan data Anda.
            </p>
          </div>

          <div className="space-y-4">
            {FAQ_BERANDA.map((item, idx) => (
              <div key={item.tanya} className="rounded-lg border border-slate-200 bg-white p-5 space-y-1.5">
                <h3 className="flex items-center gap-2 font-semibold text-slate-900 text-[15px]">
                  {idx === 0 || idx === 3 ? (
                    <ShieldCheck className="size-4 text-blue-600 shrink-0" />
                  ) : (
                    <HelpCircle className="size-4 text-blue-600 shrink-0" />
                  )}
                  <span>{item.tanya}</span>
                </h3>
                <p className="text-[13px] leading-relaxed text-slate-600 pl-6">{item.jawab}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      </main>

      <KakiPublik />
    </div>
  );
}
