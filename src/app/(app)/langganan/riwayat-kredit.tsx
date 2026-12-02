"use client";

import { useState } from "react";
import { LABEL_FITUR, LABEL_MUTASI } from "@/lib/kredit";

export interface ItemMutasiKredit {
  id: string;
  jumlah: number;
  jenis: string;
  fitur: string | null;
  keterangan: string | null;
  createdAt: string;
  waktuTeks: string;
  token?: {
    model: string;
    inputBaru: number;
    cacheRead: number;
    output: number;
  } | null;
}

export function RiwayatKredit({ daftar }: { daftar: ItemMutasiKredit[] }) {
  const [tampilToken, setTampilToken] = useState(false);

  if (daftar.length === 0) {
    return <p className="mt-1 text-[13px] text-slate-600">Belum ada riwayat.</p>;
  }

  return (
    <div className="mt-2 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="inline-flex cursor-pointer items-center gap-2 text-[12px] text-slate-600 select-none">
          <input
            type="checkbox"
            checked={tampilToken}
            onChange={(e) => setTampilToken(e.target.checked)}
            className="size-3.5 rounded border-slate-300"
          />
          <span>Tampilkan rincian token AI &amp; rumus konversi kredit</span>
        </label>
      </div>

      {tampilToken && (
        <p className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-[12px] text-slate-600">
          Rumus kredit: <code className="rounded bg-slate-100 px-1 text-slate-800">ceil((inputBaru × 0,25 + cache × 0,0625 + output) × pengali / 1.000)</code>.
          Pengali model: standar = 1, Haiku = 8, Sonnet/Opus = 25. Percobaan yang gagal atau dibuang tidak memotong kredit.
        </p>
      )}

      <ul className="divide-y divide-slate-100 text-[13px]">
        {daftar.map((m) => (
          <li key={m.id} className="flex items-start justify-between gap-3 py-1.5">
            <div className="min-w-0 text-slate-700">
              <span>
                {m.jenis === "pakai"
                  ? (LABEL_FITUR[m.fitur ?? ""] ?? LABEL_MUTASI.pakai)
                  : (m.keterangan ?? LABEL_MUTASI[m.jenis])}
              </span>
              <span className="ml-2 text-[12px] text-slate-600">{m.waktuTeks}</span>
              {tampilToken && m.token && (
                <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                  Model <span className="font-mono">{m.token.model}</span> · input baru{" "}
                  {m.token.inputBaru.toLocaleString("id-ID")} · cache{" "}
                  {m.token.cacheRead.toLocaleString("id-ID")} · output{" "}
                  {m.token.output.toLocaleString("id-ID")}
                </p>
              )}
            </div>
            <span className={`shrink-0 tabular-nums font-medium ${m.jumlah < 0 ? "text-slate-700" : "text-green-700"}`}>
              {m.jumlah > 0 ? "+" : ""}
              {m.jumlah.toLocaleString("id-ID")}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
