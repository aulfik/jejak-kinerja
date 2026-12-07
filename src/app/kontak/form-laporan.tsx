"use client";

import { useState } from "react";
import { tautanEmail, tautanTelegram, tautanWa } from "@/lib/kontak";

const JENIS = ["Ada yang tidak berfungsi", "Hasil AI keliru", "Kredit atau pembayaran", "Usulan fitur", "Lainnya"];

/** Susun laporan lalu buka CS Telegram, WhatsApp Bisnis, atau GitHub Issues dengan isi yang sudah terisi (tanpa server). */
export function FormLaporan({
  telegram,
  wa,
  email,
  githubIsu,
}: {
  telegram?: string | null;
  wa: string | null;
  email?: string | null;
  githubIsu?: string | null;
}) {
  const [jenis, setJenis] = useState(JENIS[0]);
  const [halaman, setHalaman] = useState("");
  const [isi, setIsi] = useState("");
  const teks = `Laporan Jejak Kinerja\nJenis: ${jenis}${halaman.trim() ? `\nHalaman: ${halaman.trim()}` : ""}\n\n${isi.trim()}`;
  const siap = isi.trim().length >= 10;
  const linkTelegram = tautanTelegram(telegram, teks);
  const linkWa = tautanWa(wa, teks);
  const linkEmail = tautanEmail(
    email,
    `[${jenis}] ${halaman.trim() || "Laporan Jejak Kinerja"}`,
    teks,
  );
  const linkGithub =
    githubIsu && siap
      ? `${githubIsu}/new?title=${encodeURIComponent(`[${jenis}] ${halaman.trim() || "Laporan pengguna"}`)}&body=${encodeURIComponent(isi.trim())}`
      : githubIsu ?? null;

  return (
    <form
      className="mt-4 space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!siap) return;
        if (linkWa) window.open(linkWa, "_blank", "noopener,noreferrer");
        else if (linkTelegram) window.open(linkTelegram, "_blank", "noopener,noreferrer");
        else if (linkEmail) window.location.href = linkEmail;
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
        {linkEmail && (
          <button
            type="button"
            disabled={!siap}
            onClick={() => {
              if (siap) window.location.href = linkEmail;
            }}
            className={
              !linkTelegram && !linkWa
                ? "rounded-md bg-blue-600 px-4 py-2 text-[14px] font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                : "rounded-md border border-slate-200 bg-white px-4 py-2 text-[14px] font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            }
          >
            Kirim lewat Email
          </button>
        )}
        {linkTelegram && (
          <button
            type="button"
            disabled={!siap}
            onClick={() => {
              if (siap) window.open(linkTelegram, "_blank", "noopener,noreferrer");
            }}
            className="rounded-md bg-sky-700 px-4 py-2 text-[14px] font-medium text-white hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Kirim lewat Telegram
          </button>
        )}
        {linkWa && (
          <button
            type="submit"
            disabled={!siap}
            className="rounded-md bg-blue-600 px-4 py-2 text-[14px] font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Kirim lewat WhatsApp
          </button>
        )}
        {linkGithub && (
          <a
            href={linkGithub}
            target="_blank"
            rel="noopener noreferrer"
            aria-disabled={!siap}
            tabIndex={siap ? undefined : -1}
            onClick={(e) => {
              if (!siap) e.preventDefault();
            }}
            className={`rounded-md border border-slate-200 bg-white px-4 py-2 text-[14px] font-medium text-slate-700 hover:bg-slate-50 ${!siap ? "pointer-events-none opacity-50" : ""}`}
          >
            Buka di GitHub Issues
          </a>
        )}
      </div>
    </form>
  );
}
