"use client";

import React from "react";
import Link from "next/link";
import { Coins, FolderOpen, KeyRound, Puzzle, Send, Calendar, Webhook, Cpu } from "lucide-react";
import { Button, PageHeader, Tag } from "@/components/notion/ui";
import { useDemo } from "@/components/demo/demo-provider";
import { KREDIT_AWAL, PAKET_KREDIT, rupiah } from "@/lib/kredit";

export default function HalamanIntegrasiDemo() {
  const { tampilkanBatasan } = useDemo();

  const bukaPenjelas = (judul: string, detail: string) => {
    tampilkanBatasan(judul, detail);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon="🔌"
        title="Integrasi & Kredit (Pratinjau Demo)"
        description="Lihat bagaimana Jejak Kinerja terhubung dengan ekstensi portal e-Kinerja, Telegram, Google Drive, iCal, MCP, dan BYOK."
      />

      <div data-tur-demo="ekstensi-integrasi" className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <Puzzle className="size-4 text-blue-600" />
              <h2 className="text-[15px] font-semibold text-slate-900">Ekstensi Pengisi Portal e-Kinerja</h2>
            </div>
            <Tag color="green">Aktif untuk pembeli paket</Tag>
          </div>
          <p className="text-[13px] text-slate-600">
            Mengisi formulir log harian dan realisasi langsung di portal e-Kinerja tanpa salin satu per satu. Ekstensi
            tetap bersifat baca-saja saat kirim: Anda sendiri yang memeriksa dan menekan Simpan.
          </p>
          <Button
            variant="blue"
            size="sm"
            onClick={() =>
              bukaPenjelas(
                "Ekstensi aktif setelah membeli paket kredit",
                "Setiap akun yang membeli Paket Dasar atau Paket Hemat otomatis memperoleh akses ekstensi Chrome pengisi portal e-Kinerja. Tanpa ekstensi, fitur Salin Berurutan tetap bisa dipakai gratis.",
              )
            }
          >
            Lihat cara pasang ekstensi
          </Button>
        </section>

        <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <Send className="size-4 text-sky-600" />
              <h2 className="text-[15px] font-semibold text-slate-900">Bot Telegram Pencatat Log</h2>
            </div>
            <Tag color="blue">Tersedia di cloud</Tag>
          </div>
          <p className="text-[13px] text-slate-600">
            Tautkan akun lewat kode sekali pakai, lalu kirim cerita kegiatan harian langsung dari chat Telegram untuk
            disusun menjadi draf log SKP.
          </p>
          <Button
            variant="hint"
            size="sm"
            onClick={() =>
              bukaPenjelas(
                "Tautkan Bot Telegram di akun terdaftar",
                "Buat kode tautan sekali pakai di halaman Integrasi setelah masuk akun untuk mencatat kegiatan lewat Telegram.",
              )
            }
          >
            Buat kode tautan
          </Button>
        </section>

        <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <FolderOpen className="size-4 text-emerald-600" />
              <h2 className="text-[15px] font-semibold text-slate-900">Google Drive Bukti Dukung</h2>
            </div>
            <Tag color="default">Izin terbatas drive.file</Tag>
          </div>
          <p className="text-[13px] text-slate-600">
            Aplikasi tidak menyimpan berkas fisik bukti di server; hanya mencatat nama berkas dan tautan folder/file
            Google Drive milik Anda.
          </p>
          <Button
            variant="hint"
            size="sm"
            onClick={() =>
              bukaPenjelas(
                "Tautan Google Drive memerlukan akun aktif",
                "Setelah masuk, Anda dapat memilih folder Drive utama atau mengunggah bukti dukung langsung dari aplikasi.",
              )
            }
          >
            Hubungkan Google Drive
          </Button>
        </section>

        <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <KeyRound className="size-4 text-amber-600" />
              <h2 className="text-[15px] font-semibold text-slate-900">Kunci API Pribadi (BYOK) &amp; MCP</h2>
            </div>
            <Tag color="default">Opsional</Tag>
          </div>
          <p className="text-[13px] text-slate-600">
            Ingin memakai kuota AI sendiri di cloud? Pasang kunci API Anthropic, OpenAI, atau endpoint kompatibel
            OpenAI di Pengaturan Asisten. Tersedia juga Server MCP (<Cpu className="inline size-3.5" />), Kalender iCal (
            <Calendar className="inline size-3.5" />), dan Webhook (<Webhook className="inline size-3.5" />).
          </p>
          <Button
            variant="hint"
            size="sm"
            onClick={() =>
              bukaPenjelas(
                "Pengaturan kunci API & token MCP tersedia setelah masuk",
                "Anda dapat mengelola kunci API pribadi (BYOK), token MCP OAuth/Bearer, serta webhook dari menu Integrasi dan Pengaturan Asisten.",
              )
            }
          >
            Kelola BYOK &amp; MCP
          </Button>
        </section>
      </div>

      <section className="space-y-4 rounded-lg border border-blue-200 bg-blue-50/50 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Coins className="size-5 text-blue-700" />
            <h2 className="text-[15px] font-bold text-slate-900">Mulai Gratis, Tambah Kredit Sesuai Kebutuhan</h2>
          </div>
          <Link
            href="/masuk"
            className="inline-flex h-8 items-center rounded-md bg-blue-600 px-3.5 text-[13px] font-semibold text-white hover:bg-blue-700"
          >
            Daftar gratis ({KREDIT_AWAL} kredit awal)
          </Link>
        </div>

        <p className="text-[13px] text-slate-700">
          Setiap akun baru mendapat <strong>{KREDIT_AWAL} kredit gratis</strong> tanpa kartu kredit. Paket kredit tidak
          hangus dan tidak ada biaya bulanan.
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {PAKET_KREDIT.map((p) => (
            <div key={p.nama} className="rounded-md border border-slate-200 bg-white p-3.5">
              <p className="text-[13px] font-semibold text-slate-900">{p.nama}</p>
              <p className="text-[18px] font-bold tabular-nums text-slate-900">
                {p.kredit.toLocaleString("id-ID")} kredit
              </p>
              <p className="text-[12px] text-slate-600">{rupiah(p.harga)} · tidak hangus · akses ekstensi aktif</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
