"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Mic,
  Paperclip,
  Plug,
  Puzzle,
  Send,
  Sparkles,
} from "lucide-react";

type TabMcp = "umum" | "konfigurasi";

const URL_MCP_PRODUKSI = "https://jejakkinerja.id/api/mcp";

const TINGGI_GELOMBANG = [35, 65, 90, 50, 80, 45, 95, 60, 40, 75, 55, 35];

export function EkosistemFiturBeranda() {
  const [tabMcp, setTabMcp] = useState<TabMcp>("umum");
  const [tersalin, setTersalin] = useState(false);
  const timerSalinRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerSalinRef.current) {
        clearTimeout(timerSalinRef.current);
      }
    };
  }, []);

  const salinUrlMcp = async () => {
    try {
      await navigator.clipboard?.writeText(URL_MCP_PRODUKSI);
      setTersalin(true);
      if (timerSalinRef.current) {
        clearTimeout(timerSalinRef.current);
      }
      timerSalinRef.current = setTimeout(() => {
        setTersalin(false);
      }, 2000);
    } catch {
      setTersalin(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
      {/* Kartu 1: AI Penyusun SKP Tanpa Karangan */}
      <article
        id="ekosistem-ai"
        className="min-w-0 scroll-mt-20 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs md:col-span-2"
      >
        <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-[1.15fr_1fr]">
          <div className="min-w-0 space-y-4">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-[12px] font-medium text-blue-800">
              <Sparkles className="size-3.5 text-blue-600" aria-hidden="true" />
              <span>Asisten AI</span>
            </div>

            <div className="space-y-2">
              <h3 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                Cerita santai, dikte suara, atau lampiran bukti
              </h3>
              <p className="text-[14px] leading-relaxed text-slate-600">
                Ketik atau rekam cerita kegiatan Anda, lampirkan berkas ke Google Drive, lalu AI menyusun draf log dan narasi realisasi sesuai RHK tanpa mengarang angka.
              </p>
            </div>

            <div className="flex flex-wrap gap-2 text-[12px]">
              <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700">
                Anti-fabrikasi SOUL.md
              </span>
              <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700">
                Ingatan kerja gratis
              </span>
              <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700">
                Dukung kunci pribadi BYOK
              </span>
            </div>

            <div>
              <Link
                href="/fitur/catat"
                className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-blue-700 hover:text-blue-800"
              >
                <span>Lihat detail Catat</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div
            aria-hidden="true"
            className="min-w-0 space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
          >
            <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-2xs space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-slate-600">
                <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-slate-700">
                  <Mic className="size-3 text-blue-600" />
                  Dikte suara
                </span>
                <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-slate-700">
                  <Paperclip className="size-3 text-blue-600" />
                  Lampiran Drive
                </span>
              </div>
              <p className="text-[12px] leading-relaxed text-slate-700">
                &ldquo;Tadi pagi menyelesaikan 2 telaahan staf tata kelola layanan, nota dinas sudah dilampirkan.&rdquo;
              </p>
            </div>

            <div className="rounded-lg border border-blue-200 bg-white p-3 shadow-2xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-800">
                  [U-1] Telaahan Staf &amp; Kebijakan
                </span>
                <span className="text-[11px] font-medium text-slate-600">2 Dokumen</span>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-800">
                <CheckCircle2 className="size-3.5 text-emerald-600" />
                <span>Tanpa karangan · Siap setujui</span>
              </div>
            </div>
          </div>
        </div>
      </article>

      {/* Kartu 2: Bot Telegram */}
      <article
        id="ekosistem-telegram"
        className="flex min-w-0 scroll-mt-20 flex-col justify-between gap-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <div className="space-y-4">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-[12px] font-medium text-sky-800">
            <Send className="size-3.5 text-sky-600" aria-hidden="true" />
            <span>Bot Telegram</span>
          </div>

          <div className="space-y-2">
            <h3 className="text-lg font-bold tracking-tight text-slate-900">
              Catat kegiatan langsung dari HP
            </h3>
            <p className="text-[14px] leading-relaxed text-slate-600">
              Baru selesai rapat atau tugas lapangan? Kirim pesan teks, foto, atau pesan suara ke bot Telegram resmi dan draf log langsung masuk ke akun Anda.
            </p>
          </div>

          <div
            aria-hidden="true"
            className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
          >
            <div className="ml-auto max-w-[90%] space-y-1.5 rounded-xl rounded-br-sm bg-blue-600 p-3 text-white">
              <div className="flex items-center gap-2 text-[11px] font-medium">
                <Mic className="size-3.5 shrink-0" />
                <div className="flex flex-1 items-center gap-0.5 h-4">
                  {TINGGI_GELOMBANG.map((tinggi, idx) => (
                    <span
                      key={idx}
                      className="w-1 rounded-full bg-white/85"
                      style={{ height: `${tinggi}%` }}
                    />
                  ))}
                </div>
                <span className="shrink-0 tabular-nums">Pesan suara · 0:14</span>
              </div>
              <p className="text-[11px] leading-relaxed text-white/95">
                &ldquo;Baru selesai rapat revisi SOP dengan bidang teknis&rdquo;
              </p>
            </div>

            <div className="max-w-[90%] space-y-2 rounded-xl rounded-bl-sm border border-slate-200 bg-white p-3 text-slate-800 shadow-2xs">
              <p className="text-[12px] font-semibold text-slate-900">
                Draf log U-3 siap disimpan
              </p>
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                <span className="rounded-md bg-blue-600 px-2.5 py-1 font-medium text-white">
                  Simpan ke log
                </span>
                <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700">
                  Ubah
                </span>
              </div>
            </div>
          </div>
        </div>

        <div>
          <Link
            href="/fitur/telegram"
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-blue-700 hover:text-blue-800"
          >
            <span>Lihat detail Telegram</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </article>

      {/* Kartu 3: Ekstensi Chrome e-SKP */}
      <article
        id="ekosistem-ekstensi"
        className="flex min-w-0 scroll-mt-20 flex-col justify-between gap-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <div className="space-y-4">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[12px] font-medium text-emerald-800">
            <Puzzle className="size-3.5 text-emerald-600" aria-hidden="true" />
            <span>Ekstensi Chrome</span>
          </div>

          <div className="space-y-2">
            <h3 className="text-lg font-bold tracking-tight text-slate-900">
              Isi formulir e-Kinerja sekali klik
            </h3>
            <p className="text-[14px] leading-relaxed text-slate-600">
              Panel ekstensi mengisi kolom aktivitas, kuantitas, dan bukti dukung di portal e-Kinerja dari data Anda. Anda tetap memeriksa lalu menekan Simpan sendiri.
            </p>
          </div>

          <div
            aria-hidden="true"
            className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
          >
            <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-2xs space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-slate-800">Portal e-Kinerja · Ekstensi aktif</span>
                <span className="rounded bg-blue-50 px-1.5 py-0.5 font-medium text-blue-800">
                  Isi form
                </span>
              </div>
              <p className="truncate text-[12px] font-medium text-slate-700">
                [U-1] Telaahan staf layanan · 2 Dokumen
              </p>
              <div className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-800">
                <CheckCircle2 className="size-3.5 text-emerald-600" />
                <span>Kolom terisi · Siap simpan</span>
              </div>
            </div>
          </div>

          <p className="text-[12px] text-slate-600">
            Tanpa ekstensi, fitur Salin Berurutan tetap gratis dipakai.
          </p>
        </div>

        <div>
          <Link
            href="/fitur/ekstensi"
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-blue-700 hover:text-blue-800"
          >
            <span>Lihat detail Ekstensi</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </article>

      {/* Kartu 4: Server MCP */}
      <article
        id="ekosistem-mcp"
        className="min-w-0 scroll-mt-20 space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs md:col-span-2"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-violet-50 px-3 py-1 text-[12px] font-medium text-violet-800">
              <Plug className="size-3.5 text-violet-600" aria-hidden="true" />
              <span>Server MCP</span>
            </div>
            <h3 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
              Hubungkan ke Claude, ChatGPT, atau asisten AI Anda
            </h3>
          </div>

          <div
            role="tablist"
            aria-label="Pilih tampilan Server MCP"
            className="inline-flex shrink-0 self-start rounded-lg border border-slate-200 bg-slate-50 p-1"
          >
            <button
              id="tab-mcp-umum"
              type="button"
              role="tab"
              aria-selected={tabMcp === "umum"}
              aria-controls="panel-mcp-umum"
              onClick={() => setTabMcp("umum")}
              className={`rounded-md px-3 py-1 text-[12px] transition-colors ${
                tabMcp === "umum"
                  ? "bg-white font-semibold text-slate-900 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Cara kerja
            </button>
            <button
              id="tab-mcp-konfigurasi"
              type="button"
              role="tab"
              aria-selected={tabMcp === "konfigurasi"}
              aria-controls="panel-mcp-konfigurasi"
              onClick={() => setTabMcp("konfigurasi")}
              className={`rounded-md px-3 py-1 text-[12px] transition-colors ${
                tabMcp === "konfigurasi"
                  ? "bg-white font-semibold text-slate-900 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Konfigurasi
            </button>
          </div>
        </div>

        {tabMcp === "umum" ? (
          <div
            id="panel-mcp-umum"
            role="tabpanel"
            aria-labelledby="tab-mcp-umum"
            className="grid grid-cols-1 items-center gap-5 md:grid-cols-2"
          >
            <div className="min-w-0 space-y-3">
              <p className="text-[14px] leading-relaxed text-slate-600">
                Hubungkan akun Jejak Kinerja sekali lewat login OAuth tanpa memasang skrip tambahan. Minta asisten AI Anda memeriksa hari kerja kosong, mencari log lama, atau menyiapkan draf log baru.
              </p>
              <ul className="space-y-2 text-[13px] text-slate-700">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
                  <span>Isolasi data per akun dengan Row Level Security</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
                  <span>Menyimpan log tetap wajib konfirmasi langsung Anda</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
                  <span>Membaca RHK, log, dan ekspor CSV tanpa memotong kredit</span>
                </li>
              </ul>
            </div>

            <div
              aria-hidden="true"
              className="min-w-0 space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
            >
              <div className="ml-auto max-w-[90%] rounded-xl rounded-br-sm bg-blue-600 px-3.5 py-2.5 text-[12px] leading-relaxed text-white">
                &ldquo;Cek hari kerja Oktober yang belum ada log, lalu buatkan draf rapat SOP tadi pagi.&rdquo;
              </div>
              <div className="max-w-[92%] rounded-xl rounded-bl-sm border border-slate-200 bg-white px-3.5 py-2.5 text-[12px] leading-relaxed text-slate-800 shadow-2xs">
                &ldquo;Ada 2 hari kerja kosong (12 &amp; 14 Okt). Draf log U-3 sudah disusun, lanjut simpan ke Jejak Kinerja?&rdquo;
              </div>
            </div>
          </div>
        ) : (
          <div
            id="panel-mcp-konfigurasi"
            role="tabpanel"
            aria-labelledby="tab-mcp-konfigurasi"
            className="grid grid-cols-1 gap-4 md:grid-cols-2"
          >
            <div className="min-w-0 space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-slate-800">
                  Endpoint Remote MCP (Streamable HTTP)
                </span>
                <button
                  type="button"
                  onClick={salinUrlMcp}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                >
                  {tersalin ? (
                    <>
                      <Check className="size-3 text-emerald-600" aria-hidden="true" />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="size-3 text-slate-600" aria-hidden="true" />
                      <span>Salin URL</span>
                    </>
                  )}
                </button>
              </div>
              <code className="block break-all rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-[12px] text-slate-800">
                {URL_MCP_PRODUKSI}
              </code>
              <p className="text-[12px] leading-relaxed text-slate-600">
                Mendukung OAuth 2.1 + PKCE (RFC 9728 / 8414), Bearer Token (<code className="font-mono">jk_mcp_...</code>), dan Stdio wrapper lokal.
              </p>
            </div>

            <div className="min-w-0 space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-[13px] text-slate-700">
              <p className="text-[12px] font-semibold text-slate-800">Ringkasan Kapabilitas</p>
              <ul className="space-y-1.5 text-[12px] leading-relaxed">
                <li>• 14 tools (baca, susun draf, dan mutasi terverifikasi)</li>
                <li>
                  • Resources: <code className="font-mono">jejak://soul</code>,{" "}
                  <code className="font-mono">jejak://rencana</code>,{" "}
                  <code className="font-mono">jejak://ingatan</code>
                </li>
                <li>
                  • Aturan keselamatan: <code className="font-mono">konfirmasiPengguna: true</code>
                </li>
              </ul>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-[13px] font-semibold">
          <Link
            href="/fitur/mcp"
            className="inline-flex items-center gap-1.5 text-blue-700 hover:text-blue-800"
          >
            <span>Lihat detail MCP</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
          <Link
            href="/llms.txt"
            className="inline-flex items-center gap-1.5 text-slate-700 hover:text-slate-900"
          >
            <span>Spesifikasi /llms.txt</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </article>
    </div>
  );
}
