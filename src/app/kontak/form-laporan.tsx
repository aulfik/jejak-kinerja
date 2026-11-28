"use client";

import { useState } from "react";
import { tautanTelegram, tautanWa } from "@/lib/kontak";

const JENIS = ["Ada yang tidak berfungsi", "Hasil AI keliru", "Kredit atau pembayaran", "Usulan fitur", "Lainnya"];

/** Susun laporan lalu buka CS Telegram atau WhatsApp Bisnis dengan isi yang sudah terisi (tanpa server). */
export function FormLaporan({ telegram, wa }: { telegram?: string | null; wa: string | null }) {
  const [jenis, setJenis] = useState(JENIS[0]);
  const [halaman, setHalaman] = useState("");
  const [isi, setIsi] = useState("");
  const teks = `Laporan Jejak Kinerja\nJenis: ${jenis}${halaman.trim() ? `\nHalaman: ${halaman.trim()}` : ""}\n\n${isi.trim()}`;
  const siap = isi.trim().length >= 10;
  const linkTelegram = tautanTelegram(telegram, teks);
  const linkWa = tautanWa(wa, teks);

  return (
    <form
      className="mt-4 space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (linkWa && siap) window.open(linkWa, "_blank", "noopener,noreferrer");
      }}
    >
      <label className="block text-[13px] font-medium text-slate-700">
        Jenis
        <select value={jenis} onChange={(e) => setJenis(e.target.value)} className="mt-1 block h-9 w-full rounded-md border border-slate-200 bg-white px-2.5 text-[14px]">
          {JENIS.map((j) => (
            <option key={j}>{j}</option>
          ))}
        </select>
      </label>
      <label className="block text-[13px] font-medium text-slate-700">
        Halaman (opsional)
        <input
          value={halaman}
          onChange={(e) => setHalaman(e.target.value)}
          placeholder="mis. Realisasi TW3"
          className="mt-1 block h-9 w-full rounded-md border border-slate-200 px-2.5 text-[14px]"
        />
      </label>
      <label className="block text-[13px] font-medium text-slate-700">
        Apa yang terjadi?
        <textarea
          value={isi}
          onChange={(e) => setIsi(e.target.value)}
          rows={5}
          maxLength={2000}
          required
          placeholder="Langkah yang Anda lakukan, apa yang diharapkan, dan apa yang terjadi."
          className="mt-1 block w-full rounded-md border border-slate-200 p-2.5 text-[14px]"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={!linkTelegram || !siap}
          onClick={() => {
            if (linkTelegram && siap) window.open(linkTelegram, "_blank", "noopener,noreferrer");
          }}
          className="rounded-md bg-sky-700 px-4 py-2 text-[14px] font-medium text-white hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Kirim lewat Telegram
        </button>
        <button
          type="submit"
          disabled={!linkWa || !siap}
          className="rounded-md bg-blue-600 px-4 py-2 text-[14px] font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Kirim lewat WhatsApp
        </button>
      </div>
      {!linkTelegram && !linkWa && (
        <p className="text-[12px] text-slate-600">
          Pengiriman belum tersedia karena CS Telegram dan WhatsApp Bisnis belum diatur.
        </p>
      )}
    </form>
  );
}
