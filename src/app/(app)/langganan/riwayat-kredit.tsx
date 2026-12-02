"use client";

import { useState } from "react";
import { LABEL_FITUR, LABEL_MUTASI, type HargaLayananKredit } from "@/lib/kredit";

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
    biayaDasarIdr: number | null;
    biayaLayananIdr: number | null;
  } | null;
}

export interface TarifPublikItem {
  penyedia: string;
  model: string;
  hargaInput1m: number;
  hargaCache1m: number;
  hargaOutput1m: number;
}

export function RiwayatKredit({
  daftar,
  hargaLayanan,
  tarifPublik,
}: {
  daftar: ItemMutasiKredit[];
  hargaLayanan: HargaLayananKredit;
  tarifPublik: TarifPublikItem[];
}) {
  const [tampilToken, setTampilToken] = useState(false);

  return (
    <div className="mt-2 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="inline-flex cursor-pointer items-center gap-2 text-[12px] text-slate-600 select-none">
          <input
            type="checkbox"
            checked={tampilToken}
            onChange={(e) => setTampilToken(e.target.checked)}
            className="size-3.5 rounded border-slate-300"
          />
          <span>Tampilkan rincian token AI, tarif resmi, &amp; biaya layanan</span>
        </label>
      </div>

      {tampilToken && (
        <div className="space-y-2.5 rounded-md border border-slate-200 bg-slate-50 p-3 text-[12px] text-slate-700">
          {hargaLayanan.mode === "tarif_plus_layanan" ? (
            <p>
              <strong>Rumus aktif:</strong> Biaya token dasar sesuai tarif resmi penyedia (kurs Rp{" "}
              {hargaLayanan.kursIdr.toLocaleString("id-ID")}/USD) +{" "}
              <strong>biaya layanan {hargaLayanan.markupPersen}%</strong>
              {hargaLayanan.biayaTetapIdr > 0 ? ` + Rp ${hargaLayanan.biayaTetapIdr.toLocaleString("id-ID")}/panggilan` : ""}
              , lalu dikonversi pada acuan <strong>Rp {hargaLayanan.nilaiPerKreditIdr.toLocaleString("id-ID")}/kredit</strong>{" "}
              (minimal {hargaLayanan.minimalKredit} kredit per panggilan berhasil). Percobaan yang gagal tidak memotong kredit.
            </p>
          ) : (
            <p>
              <strong>Rumus aktif:</strong>{" "}
              <code className="rounded bg-slate-100 px-1 text-slate-800">
                ceil((inputBaru × 0,25 + cache × 0,0625 + output) × pengali / 1.000)
              </code>{" "}
              (standar = 1, Haiku = 8, Sonnet/Opus = 25). Percobaan yang gagal tidak memotong kredit.
            </p>
          )}

          {tarifPublik.length > 0 && (
            <div className="overflow-x-auto rounded border border-slate-200 bg-white">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-slate-50 text-slate-600">
                  <tr className="border-b border-slate-200">
                    <th className="px-2.5 py-1.5">Model Aktif</th>
                    <th className="px-2.5 py-1.5 text-right">Input / 1M</th>
                    <th className="px-2.5 py-1.5 text-right">Cache / 1M</th>
                    <th className="px-2.5 py-1.5 text-right">Output / 1M</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {tarifPublik.slice(0, 8).map((t) => (
                    <tr key={`${t.penyedia}-${t.model}`}>
                      <td className="px-2.5 py-1 font-mono text-slate-800">
                        {t.model} <span className="font-sans text-slate-500">({t.penyedia})</span>
                      </td>
                      <td className="px-2.5 py-1 text-right">${Number(t.hargaInput1m).toFixed(4)}</td>
                      <td className="px-2.5 py-1 text-right text-emerald-700">${Number(t.hargaCache1m).toFixed(4)}</td>
                      <td className="px-2.5 py-1 text-right">${Number(t.hargaOutput1m).toFixed(4)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {daftar.length === 0 ? (
        <p className="mt-1 text-[13px] text-slate-600">Belum ada riwayat.</p>
      ) : (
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
                    <span className="font-mono">{m.token.model}</span> · in {m.token.inputBaru.toLocaleString("id-ID")} ·
                    cache {m.token.cacheRead.toLocaleString("id-ID")} · out {m.token.output.toLocaleString("id-ID")}
                    {m.token.biayaDasarIdr != null && m.token.biayaLayananIdr != null && (
                      <>
                        {" "}
                        · dasar Rp {m.token.biayaDasarIdr.toFixed(1)} + layanan Rp {m.token.biayaLayananIdr.toFixed(1)}
                      </>
                    )}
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
      )}
    </div>
  );
}
