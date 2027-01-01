import Link from "next/link";
import { notFound } from "next/navigation";
import { HalamanPublik } from "@/components/halaman-publik";
import { JsonLd } from "@/components/json-ld";
import { Tag } from "@/components/notion/ui";
import { FITUR } from "@/lib/fitur";
import { buatMetadataPublik, jsonLdBreadcrumb, jsonLdHowTo } from "@/lib/seo";

function PratinjauFitur({ slug }: { slug: string }) {
  if (slug === "catat") {
    return (
      <section aria-label="Pratinjau antarmuka" className="mt-8 rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
        <p className="text-[12px] font-semibold uppercase tracking-wide text-slate-600">Pratinjau kartu draf di aplikasi</p>
        <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-2.5 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Tag color="blue">U-1</Tag>
              <span className="text-[13px] font-semibold text-slate-900">Layanan Analis &amp; Tata Kelola</span>
            </div>
            <span className="text-[12px] font-medium text-slate-600">2 Dokumen · Nota Dinas</span>
          </div>
          <p className="text-[13px] text-slate-800">
            <strong>Hasil:</strong> Tersusun 2 dokumen telaahan staf usulan pemutakhiran SOP layanan unit sesuai arahan pimpinan.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[12px] text-slate-600">
            <span>Bukti: Naskah Telaahan &amp; Nota Dinas (menyesuaikan RHK ASN/Dosen Anda)</span>
            <span className="rounded-md bg-blue-600 px-2.5 py-1 font-medium text-white">Setujui &amp; Simpan</span>
          </div>
        </div>
      </section>
    );
  }
  if (slug === "realisasi") {
    return (
      <section aria-label="Pratinjau antarmuka" className="mt-8 rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
        <p className="text-[12px] font-semibold uppercase tracking-wide text-slate-600">Pratinjau kartu realisasi per RHK</p>
        <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-2.5 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Tag color="purple">TW3</Tag>
              <span className="text-[13px] font-semibold text-slate-900">U-1 Penyusunan Kajian &amp; Layanan Unit</span>
            </div>
            <Tag color="green">Lengkap</Tag>
          </div>
          <p className="text-[13px] leading-relaxed text-slate-700">
            Telah diselesaikan 18 dokumen telaahan staf, verifikasi layanan administrasi, dan pemutakhiran SOP unit sesuai target waktu;
            Sumber data: Naskah Telaahan, Nota Dinas, dan Arsip Persetujuan pada folder unit.
          </p>
          <div className="flex flex-wrap items-center gap-2 text-[12px] text-slate-600">
            <span>Dasar: 14 log harian</span>
            <span>·</span>
            <span>Siap disalin ke e-Kinerja</span>
          </div>
        </div>
      </section>
    );
  }
  if (slug === "telegram") {
    return (
      <section aria-label="Pratinjau antarmuka" className="mt-8 rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
        <p className="text-[12px] font-semibold uppercase tracking-wide text-slate-600">Pratinjau pesan suara dan balasan bot Telegram</p>
        <div className="space-y-2.5 rounded-lg border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="ml-auto max-w-[90%] rounded-xl rounded-br-sm bg-blue-600 px-3.5 py-2.5 text-[12px] text-white space-y-1">
            <div className="font-semibold">Pesan suara · 0:14</div>
            <p className="text-white">
              &ldquo;Baru selesai rapat koordinasi revisi SOP layanan bersama bidang teknis.&rdquo;
            </p>
          </div>
          <div className="max-w-[92%] rounded-xl rounded-bl-sm border border-slate-200 bg-slate-50 p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Tag color="blue">U-3</Tag>
                <span className="text-[13px] font-semibold text-slate-900">Rapat koordinasi pemutakhiran SOP</span>
              </div>
              <Tag color="green">Siap disetujui</Tag>
            </div>
            <p className="text-[12px] text-slate-600">1 Kegiatan · Bukti: Daftar Hadir, Notula Rapat</p>
          </div>
        </div>
      </section>
    );
  }
  if (slug === "mcp") {
    return (
      <section aria-label="Pratinjau antarmuka" className="mt-8 rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
        <p className="text-[12px] font-semibold uppercase tracking-wide text-slate-600">Pratinjau koneksi Server MCP</p>
        <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <code className="text-[12px] font-mono font-semibold text-slate-900">
              Endpoint: https://jejakkinerja.id/api/mcp
            </code>
            <div className="flex flex-wrap items-center gap-1.5">
              <Tag color="purple">OAuth 2.1 + PKCE</Tag>
              <Tag color="green">17 tools</Tag>
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 text-[12px]">
            <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-slate-700">
              <code className="font-mono font-semibold text-slate-900">cek_hari_kosong</code> · Menemukan 2 hari kerja belum terisi
            </div>
            <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-slate-700">
              <code className="font-mono font-semibold text-slate-900">susun_draf_log</code> · Menunggu <code className="font-mono">konfirmasiPengguna: true</code>
            </div>
          </div>
        </div>
      </section>
    );
  }
  if (slug === "ekstensi") {
    return (
      <section aria-label="Pratinjau antarmuka" className="mt-8 rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
        <p className="text-[12px] font-semibold uppercase tracking-wide text-slate-600">Pratinjau ekstensi multi-portal</p>
        <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-slate-900">Panel Jejak Kinerja v0.8.0</span>
            <div className="flex flex-wrap items-center gap-1.5">
              <Tag color="gray">OSDM</Tag>
              <Tag color="blue">e-Kinerja BKN</Tag>
            </div>
          </div>
          <p className="text-[13px] leading-relaxed text-slate-700">
            Formulir diisi hanya saat Anda menekan tombol isi di panel, dan Anda tetap menekan <strong>Simpan</strong> atau{" "}
            <strong>OK</strong> sendiri di portal. Untuk isian realisasi e-Kinerja BKN, sistem menjaga batas maksimal{" "}
            <strong>45 karakter</strong> agar sesuai dengan kolom portal.
          </p>
          <div className="grid gap-2 sm:grid-cols-2 text-[12px]">
            <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-slate-700">
              OSDM: log harian &amp; realisasi triwulanan/tahunan
            </div>
            <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-slate-700">
              e-Kinerja BKN: sinkron SKP &amp; RHK, Rencana Aksi, Realisasi, Bukti Dukung, Progress Harian
            </div>
          </div>
        </div>
      </section>
    );
  }
  return (
    <section aria-label="Pratinjau antarmuka" className="mt-8 rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
      <p className="text-[12px] font-semibold uppercase tracking-wide text-slate-600">Pratinjau salin berurutan ke portal</p>
      <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-2.5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[13px] font-semibold text-slate-900">Log 1 dari 8 · 2026-09-16</span>
          <Tag color="green">Siap tempel</Tag>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 text-[12px]">
          <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-slate-700">1. Salin Uraian Hasil</div>
          <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-slate-700">2. Salin Jumlah &amp; Satuan</div>
        </div>
      </div>
    </section>
  );
}

export const dynamicParams = false;

export function generateStaticParams() {
  return FITUR.map((f) => ({ slug: f.slug }));
}

const JUDUL_SEO_FITUR: Record<string, string> = {
  catat: "Catat Log Harian SKP dengan AI · Jejak Kinerja",
  realisasi: "Susun Narasi Realisasi SKP Per RHK · Jejak Kinerja",
  telegram: "Bot Telegram Pencatat Log SKP · Jejak Kinerja",
  ekstensi: "Ekstensi Chrome Portal OSDM & e-Kinerja BKN · Jejak Kinerja",
  mcp: "Server MCP SKP untuk Claude & ChatGPT · Jejak Kinerja",
};

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const f = FITUR.find((x) => x.slug === slug);
  return f
    ? buatMetadataPublik({
        judul: JUDUL_SEO_FITUR[f.slug] ?? `${f.nama} · Jejak Kinerja`,
        deskripsi: f.ringkasan,
        jalur: `/fitur/${f.slug}`,
      })
    : {};
}

export default async function HalamanFitur({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const f = FITUR.find((x) => x.slug === slug);
  if (!f) notFound();
  return (
    <HalamanPublik lebar="max-w-4xl">
      <JsonLd
        data={[
          jsonLdBreadcrumb([
            { nama: "Beranda", jalur: "/" },
            { nama: "Fitur", jalur: "/fitur" },
            { nama: f.nama, jalur: `/fitur/${f.slug}` },
          ]),
          jsonLdHowTo({
            nama: f.judul,
            deskripsi: f.ringkasan,
            jalur: `/fitur/${f.slug}`,
            langkah: f.langkah,
          }),
        ]}
      />
      <nav aria-label="Fitur" className="mb-6 flex flex-wrap gap-2 lg:hidden">
        {FITUR.map((x) => (
          <Link
            key={x.slug}
            href={`/fitur/${x.slug}`}
            aria-current={x.slug === slug ? "page" : undefined}
            className={`rounded-full border px-3 py-1 text-[13px] ${x.slug === slug ? "border-blue-600 bg-blue-50 font-medium text-blue-800" : "border-slate-200 text-slate-700 hover:bg-slate-50"}`}
          >
            {x.nama}
          </Link>
        ))}
      </nav>
      <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">{f.judul}</h1>
      <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-slate-600">{f.ringkasan}</p>

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {[f.sebelum, f.sesudah].map((c, i) => (
          <figure key={c.label} className={`rounded-lg border p-4 ${i ? "border-blue-200 bg-blue-50/60" : "border-slate-200 bg-slate-50"}`}>
            <figcaption className="text-[12px] font-semibold uppercase tracking-wide text-slate-600">{c.label}</figcaption>
            <p className="mt-2 whitespace-pre-line text-[14px] leading-relaxed text-slate-800">{c.isi}</p>
          </figure>
        ))}
      </div>

      <PratinjauFitur slug={f.slug} />

      <h2 className="mt-10 text-[20px] font-semibold text-slate-900">Cara memakai</h2>
      <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[14px] text-slate-700">
        {f.langkah.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ol>
      <ul className="mt-6 space-y-1 text-[13px] text-slate-600">
        {f.catatan.map((c) => (
          <li key={c}>• {c}</li>
        ))}
      </ul>

      <div className="mt-10 flex flex-wrap gap-3 text-[14px]">
        <Link href="/masuk" className="rounded-md bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700">
          Coba gratis (100 kredit)
        </Link>
        <Link href={`/bantuan/${f.bantuan}`} className="rounded-md border border-slate-200 px-4 py-2 font-medium text-slate-700 hover:bg-slate-50">
          Panduan lengkap
        </Link>
        {f.slug === "mcp" && (
          <Link href="/llms.txt" className="rounded-md border border-slate-200 px-4 py-2 font-medium text-slate-700 hover:bg-slate-50">
            Spesifikasi /llms.txt
          </Link>
        )}
      </div>
    </HalamanPublik>
  );
}
