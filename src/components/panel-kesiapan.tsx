"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, CircleAlert, ClipboardCheck, FileDown } from "lucide-react";
import { Tag } from "@/components/notion/ui";
import type { RingkasanKesiapan, StatusRhkKesiapan } from "@/lib/kesiapan";

export interface PanelKesiapanProps {
  ringkasan: RingkasanKesiapan;
  ringkas?: boolean;
  tautanModeKesiapan?: string;
}

function tindakLanjutRhk(r: StatusRhkKesiapan, ringkasan: RingkasanKesiapan) {
  if (r.nonaktif || r.siap) {
    return { label: "Siap", href: null };
  }
  const twQuery = ringkasan.periode === "Tahunan" ? "tw=semua" : `tw=${ringkasan.periode}`;
  if (!r.logOk) {
    return { label: "Catat log", href: "/catat" };
  }
  if (!r.buktiOk) {
    return { label: "Lengkapi bukti", href: `/log?${twQuery}&rhk=${r.id}&jenis=TanpaBukti` };
  }
  return { label: "Susun narasi", href: `#rhk-${r.code}` };
}

export function PanelKesiapan({
  ringkasan,
  ringkas = false,
  tautanModeKesiapan,
}: PanelKesiapanProps) {
  const [hanyaGap, setHanyaGap] = useState(false);

  if (ringkas) {
    const tujuan = tautanModeKesiapan ?? `/realisasi?periode=${ringkasan.periode}&mode=kesiapan`;
    return (
      <section
        aria-label="Ringkasan kesiapan evaluasi"
        className="rounded-lg border border-slate-200 bg-white p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="size-4 text-blue-600 shrink-0" aria-hidden="true" />
            <h2 className="text-[14px] font-semibold text-slate-900">
              Kesiapan {ringkasan.adalahAkhirTahun ? "Akhir Tahun" : "Triwulan"} · {ringkasan.labelPeriode}{" "}
              {ringkasan.tahun}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <Tag color={ringkasan.gap.totalGap === 0 ? "green" : "yellow"}>
              {ringkasan.gap.totalGap === 0 ? "Siap evaluasi" : `${ringkasan.gap.totalGap} gap`}
            </Tag>
            <Link
              href={tujuan}
              className="text-[12px] font-medium text-blue-700 hover:underline"
            >
              Buka Mode Kesiapan →
            </Link>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full transition-all ${
                ringkasan.gap.totalGap === 0 ? "bg-green-600" : "bg-amber-500"
              }`}
              style={{ width: `${ringkasan.persenSiap}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-slate-600">
            <span>
              <strong className="font-semibold text-slate-800 tabular-nums">
                {ringkasan.rhkSiap}/{ringkasan.totalRhk} RHK siap
              </strong>{" "}
              ({ringkasan.persenSiap}%)
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <span>
                Log:{" "}
                <strong className={ringkasan.gap.rhkTanpaLog === 0 ? "text-green-700" : "text-amber-800"}>
                  {ringkasan.gap.rhkTanpaLog === 0 ? "✓" : `${ringkasan.gap.rhkTanpaLog} kosong`}
                </strong>
              </span>
              <span>
                Narasi:{" "}
                <strong className={ringkasan.gap.rhkTanpaNarasi === 0 ? "text-green-700" : "text-amber-800"}>
                  {ringkasan.gap.rhkTanpaNarasi === 0 ? "✓" : `${ringkasan.gap.rhkTanpaNarasi} belum`}
                </strong>
              </span>
              <span>
                Bukti:{" "}
                <strong className={ringkasan.gap.logTanpaBukti === 0 ? "text-green-700" : "text-amber-800"}>
                  {ringkasan.gap.logTanpaBukti === 0 ? "✓" : `${ringkasan.gap.logTanpaBukti} kurang`}
                </strong>
              </span>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const daftarTampil = hanyaGap
    ? ringkasan.daftarRhk.filter((r) => !r.siap)
    : ringkasan.daftarRhk;
  const jumlahRhkGap = ringkasan.daftarRhk.filter((r) => !r.siap).length;

  return (
    <section
      aria-label="Dashboard mode kesiapan evaluasi"
      className="rounded-lg border border-slate-200 bg-white p-5 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <ClipboardCheck className="size-4 text-blue-600 shrink-0" aria-hidden="true" />
            <h2 className="text-[16px] font-semibold text-slate-900">
              Mode Kesiapan {ringkasan.adalahAkhirTahun ? "Akhir Tahun" : "Triwulan"} · {ringkasan.labelPeriode}{" "}
              {ringkasan.tahun}
            </h2>
            <Tag color={ringkasan.gap.totalGap === 0 ? "green" : "yellow"}>
              {ringkasan.gap.totalGap === 0 ? "Siap evaluasi" : `${ringkasan.gap.totalGap} gap tersisa`}
            </Tag>
            {ringkasan.statusWaktu.mendekatiEvaluasi && ringkasan.statusWaktu.label && (
              <Tag color="blue">{ringkasan.statusWaktu.label}</Tag>
            )}
          </div>
          <p className="text-[12.5px] text-slate-600">
            Periksa kelengkapan log harian, narasi realisasi, bukti dukung, dan checklist sebelum pengisian atau
            persetujuan SKP di portal.
          </p>
        </div>

        <div className="text-right">
          <span className="text-[20px] font-bold text-slate-900 tabular-nums">{ringkasan.persenSiap}%</span>
          <span className="block text-[11px] text-slate-500">kesiapan RHK</span>
        </div>
      </div>

      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full transition-all ${
            ringkasan.gap.totalGap === 0 ? "bg-green-600" : "bg-amber-500"
          }`}
          style={{ width: `${ringkasan.persenSiap}%` }}
        />
      </div>

      {/* 4 Kartu Ringkasan */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3">
          <p className="text-[11px] uppercase tracking-wider text-slate-500">RHK siap</p>
          <p className="mt-1 text-[18px] font-bold text-slate-900 tabular-nums">
            {ringkasan.rhkSiap} / {ringkasan.totalRhk}
          </p>
          <p className="text-[11px] text-slate-600">
            {ringkasan.rhkNonaktif > 0 ? `Termasuk ${ringkasan.rhkNonaktif} nonaktif` : `${ringkasan.persenSiap}% siap`}
          </p>
        </div>

        <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3">
          <p className="text-[11px] uppercase tracking-wider text-slate-500">Belum ada log</p>
          <p className="mt-1 text-[18px] font-bold text-slate-900 tabular-nums">
            {ringkasan.gap.rhkTanpaLog} RHK
          </p>
          <p className="text-[11px] text-slate-600">RHK aktif tanpa catatan</p>
        </div>

        <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3">
          <p className="text-[11px] uppercase tracking-wider text-slate-500">Belum ada narasi</p>
          <p className="mt-1 text-[18px] font-bold text-slate-900 tabular-nums">
            {ringkasan.gap.rhkTanpaNarasi} RHK
          </p>
          <p className="text-[11px] text-slate-600">Realisasi belum disimpan</p>
        </div>

        <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3">
          <p className="text-[11px] uppercase tracking-wider text-slate-500">Bukti &amp; kualitas</p>
          <p className="mt-1 text-[18px] font-bold text-slate-900 tabular-nums">
            {ringkasan.gap.logTanpaBukti + ringkasan.gap.logMenungguRhk + ringkasan.gap.logDuplikat} temuan
          </p>
          <p className="text-[11px] text-slate-600">
            {ringkasan.gap.logTanpaBukti} tanpa bukti · {ringkasan.gap.logMenungguRhk} tunggu RHK ·{" "}
            {ringkasan.gap.logDuplikat} duplikat
          </p>
        </div>
      </div>

      {/* Matriks Kesiapan per RHK */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[14px] font-semibold text-slate-900">Matriks Kesiapan per RHK</h3>
          <div className="flex items-center gap-1.5 text-[12px]">
            <button
              type="button"
              onClick={() => setHanyaGap(false)}
              className={`rounded-full px-2.5 py-1 transition-colors ${
                !hanyaGap ? "bg-blue-50 font-medium text-blue-800" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              Semua RHK ({ringkasan.daftarRhk.length})
            </button>
            <button
              type="button"
              onClick={() => setHanyaGap(true)}
              className={`rounded-full px-2.5 py-1 transition-colors ${
                hanyaGap ? "bg-amber-50 font-medium text-amber-900" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              Hanya yang ada gap ({jumlahRhkGap})
            </button>
          </div>
        </div>

        {daftarTampil.length === 0 ? (
          <p className="rounded-md border border-green-200 bg-green-50/70 px-3 py-2.5 text-[12.5px] text-green-900">
            Semua RHK pada periode ini sudah siap dievaluasi.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-md border border-slate-200">
            <table className="w-full min-w-[540px] border-collapse text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="px-3 py-2 font-medium">RHK</th>
                  <th className="px-3 py-2 font-medium">Log</th>
                  <th className="px-3 py-2 font-medium">Narasi</th>
                  <th className="px-3 py-2 font-medium">Bukti</th>
                  <th className="px-3 py-2 font-medium text-right">Tindak lanjut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {daftarTampil.map((r) => {
                  const aksi = tindakLanjutRhk(r, ringkasan);
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/60">
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2">
                          <Tag color={r.jenis === "Utama" ? "green" : "orange"}>{r.code}</Tag>
                          <span className="font-medium text-slate-800">{r.shortTitle}</span>
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        {r.nonaktif ? (
                          <Tag color="gray">Nonaktif</Tag>
                        ) : r.logOk ? (
                          <Tag color="green">✓ {r.jumlahLog}</Tag>
                        ) : (
                          <Tag color="red">Belum</Tag>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        {r.nonaktif ? (
                          <Tag color="gray">Nonaktif</Tag>
                        ) : r.narasiOk ? (
                          <Tag color="green">✓</Tag>
                        ) : (
                          <Tag color="yellow">Belum</Tag>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        {r.nonaktif ? (
                          <Tag color="gray">Nonaktif</Tag>
                        ) : r.buktiOk ? (
                          <Tag color="green">✓</Tag>
                        ) : !r.logOk ? (
                          <Tag color="gray">Belum</Tag>
                        ) : (
                          <Tag color="yellow">{r.jumlahLogTanpaBukti} kurang</Tag>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right">
                        {aksi.href ? (
                          <Link
                            href={aksi.href}
                            className="font-medium text-blue-700 hover:underline"
                          >
                            {aksi.label} →
                          </Link>
                        ) : (
                          <span className="text-[12px] font-medium text-green-700">{aksi.label}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Checklist Sebelum Evaluasi */}
      <div className="space-y-2.5 border-t border-slate-100 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[14px] font-semibold text-slate-900">Checklist Sebelum Evaluasi</h3>
          <a
            href={`/api/arsip?tahun=${ringkasan.tahun}&format=pdf`}
            download
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[12px] font-medium text-slate-700 hover:bg-slate-50"
          >
            <FileDown className="size-3.5" aria-hidden="true" />
            <span>Unduh Arsip PDF {ringkasan.tahun}</span>
          </a>
        </div>
        <ul className="divide-y divide-slate-100 rounded-md border border-slate-200">
          {ringkasan.checklist.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-[12.5px]">
              <div className="flex min-w-0 items-start gap-2.5">
                {item.selesai ? (
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-green-600" aria-hidden="true" />
                ) : (
                  <CircleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
                )}
                <div>
                  <p className={`font-medium ${item.selesai ? "text-slate-800" : "text-slate-900"}`}>
                    {item.label}
                  </p>
                  <p className="text-[11.5px] text-slate-600">{item.detail}</p>
                </div>
              </div>
              {(!item.selesai || item.id === "salin_arsip") && (
                <Link
                  href={item.tautan}
                  className="shrink-0 font-medium text-blue-700 hover:underline"
                >
                  {item.labelAksi} →
                </Link>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
