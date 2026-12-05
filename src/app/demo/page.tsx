"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  Briefcase,
  CalendarRange,
  CheckCircle2,
  Hash,
  Sparkles,
  Target,
  UserCheck,
} from "lucide-react";
import { Callout, PageHeader, SectionTitle, Tag } from "@/components/notion/ui";
import { useDemo } from "@/components/demo/demo-provider";
import { HARI_INI_DEMO, TAHUN_DEMO } from "@/lib/demo-data";
import { isTerjadwal, rentangPeriode, type Periode } from "@/lib/periode";

const TRIWULAN: Exclude<Periode, "Tahunan">[] = ["TW1", "TW2", "TW3", "TW4"];

const LABEL_TW: Record<Exclude<Periode, "Tahunan">, { nama: string; rentang: string }> = {
  TW1: { nama: "Triwulan I", rentang: "Jan – Mar" },
  TW2: { nama: "Triwulan II", rentang: "Apr – Jun" },
  TW3: { nama: "Triwulan III", rentang: "Jul – Sep" },
  TW4: { nama: "Triwulan IV", rentang: "Okt – Des" },
};

export default function HalamanBerandaDemo() {
  const { dataset } = useDemo();
  const { profil, rhk, logs, realisasi } = dataset;

  const { realizedLogs, countPerTw, statsPerRhk, jumlahMenunggu, filledRhkCount, periodeRealisasiAda } = useMemo(() => {
    const menunggu = logs.filter((l) => l.menunggu_rhk).length;
    const realized = logs.filter((l) => !isTerjadwal(l, HARI_INI_DEMO) && !l.is_holiday);

    const perTw: Record<string, number> = { TW1: 0, TW2: 0, TW3: 0, TW4: 0 };
    for (const log of realized) {
      for (const tw of TRIWULAN) {
        const { mulai, akhir } = rentangPeriode(tw, TAHUN_DEMO);
        if (log.tanggal >= mulai && log.tanggal <= akhir) {
          perTw[tw] += 1;
          break;
        }
      }
    }

    const stats = new Map<string, { totalLogs: number; totalOutput: number }>();
    for (const r of rhk) {
      const logRhk = realized.filter((l) => l.rhk_id === r.id);
      const totalOutput = logRhk.reduce((acc, cur) => acc + (cur.kuantitas ?? 0), 0);
      stats.set(r.id, { totalLogs: logRhk.length, totalOutput });
    }

    const filled = Array.from(stats.values()).filter((s) => s.totalLogs > 0).length;
    const periodeAda = new Set(realisasi.map((r) => r.periode));

    return {
      realizedLogs: realized,
      countPerTw: perTw,
      statsPerRhk: stats,
      jumlahMenunggu: menunggu,
      filledRhkCount: filled,
      periodeRealisasiAda: periodeAda,
    };
  }, [logs, realisasi, rhk]);

  const rhkUtama = rhk.filter((r) => r.jenis === "Utama");
  const rhkTambahan = rhk.filter((r) => r.jenis === "Tambahan");

  return (
    <div className="space-y-6">
      <PageHeader
        icon="📋"
        title={profil.nama}
        description={`${profil.unit_kerja} — ${profil.instansi} (${profil.labelPeran})`}
      />

      {jumlahMenunggu > 0 && (
        <Callout icon="🗂️" tone="blue">
          <p className="font-medium">{jumlahMenunggu} log {TAHUN_DEMO} menunggu RHK</p>
          <p className="mt-0.5 text-slate-600">
            Log ini dicatat sebelum RHK-nya dipilih. Petakan ke RHK agar ikut terhitung di realisasi triwulan.
          </p>
          <Link href="/demo/log" className="mt-1 inline-block text-[12px] font-medium text-blue-700 hover:underline">
            Buka Log Harian &amp; Petakan →
          </Link>
        </Callout>
      )}

      <div data-tur-demo="pengingat-beranda">
        <Callout icon="⏰" tone="yellow">
          <p className="font-medium">Pengingat Kinerja (Contoh)</p>
          <ul className="mt-1 space-y-1.5 text-[13px]">
            <li className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>2 hari kerja minggu ini belum memiliki catatan log kegiatan.</span>
              <Link href="/demo/catat" className="text-[12px] font-medium text-blue-700 hover:underline">
                Catat sekarang →
              </Link>
            </li>
            {!periodeRealisasiAda.has("TW4") && (
              <li className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>Realisasi TW4 {TAHUN_DEMO} siap dirangkum dari log yang sudah tercatat.</span>
                <Link href="/demo/realisasi" className="text-[12px] font-medium text-blue-700 hover:underline">
                  Simulasikan Realisasi TW4 →
                </Link>
              </li>
            )}
          </ul>
        </Callout>
      </div>

      <div data-tur-demo="ringkasan-beranda" className="space-y-4">
        <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-white p-4 text-[13px] sm:grid-cols-2 md:grid-cols-3">
          <div className="flex items-start gap-2.5">
            <Briefcase className="mt-0.5 size-4 shrink-0 text-slate-400" />
            <div className="min-w-0">
              <span className="block text-[11px] uppercase tracking-wider text-slate-500">Jabatan</span>
              <span className="block truncate font-medium text-slate-700">{profil.jabatan}</span>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Award className="mt-0.5 size-4 shrink-0 text-slate-400" />
            <div className="min-w-0">
              <span className="block text-[11px] uppercase tracking-wider text-slate-500">Peran Contoh</span>
              <span className="block truncate font-medium text-slate-700">{profil.labelPeran}</span>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Hash className="mt-0.5 size-4 shrink-0 text-slate-400" />
            <div className="min-w-0">
              <span className="block text-[11px] uppercase tracking-wider text-slate-500">NIP Contoh</span>
              <span className="block truncate font-mono text-slate-700">{profil.nip}</span>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <CalendarRange className="mt-0.5 size-4 shrink-0 text-slate-400" />
            <div className="min-w-0">
              <span className="block text-[11px] uppercase tracking-wider text-slate-500">Periode SKP</span>
              <span className="block font-medium text-slate-700">Tahun {TAHUN_DEMO} (01 Jan – 31 Des)</span>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Target className="mt-0.5 size-4 shrink-0 text-slate-400" />
            <div className="min-w-0">
              <span className="block text-[11px] uppercase tracking-wider text-slate-500">Cakupan RHK</span>
              <span className="flex flex-wrap items-center gap-2 font-medium text-slate-700">
                <Tag color={filledRhkCount === rhk.length ? "green" : "yellow"}>
                  {filledRhkCount} / {rhk.length} RHK terisi
                </Tag>
              </span>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <UserCheck className="mt-0.5 size-4 shrink-0 text-slate-400" />
            <div className="min-w-0">
              <span className="block text-[11px] uppercase tracking-wider text-slate-500">Status Dokumen</span>
              <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                <CheckCircle2 className="size-3.5 text-green-600" />
                <span>SKP Aktif (Simulasi)</span>
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          <div className="rounded-lg border border-slate-200 bg-white p-3.5">
            <div className="text-[12px] font-medium text-slate-500">Total log kegiatan</div>
            <div className="mt-1.5 text-[26px] font-bold leading-none tabular-nums text-slate-800">
              {realizedLogs.length}
            </div>
            <div className="mt-2 text-[11px] text-slate-500">di sesi demo</div>
          </div>

          {TRIWULAN.map((tw) => (
            <Link
              key={tw}
              href={`/demo/log?tw=${tw}`}
              className="group rounded-lg border border-slate-200 bg-white p-3.5 transition-colors hover:border-slate-300 hover:bg-slate-50/50"
            >
              <div className="flex items-center justify-between text-[12px] text-slate-500">
                <span>{LABEL_TW[tw].nama}</span>
                <span className="text-[11px]">{LABEL_TW[tw].rentang}</span>
              </div>
              <div className="mt-1.5 text-[22px] font-bold leading-none tabular-nums text-slate-800 transition-colors group-hover:text-blue-600">
                {countPerTw[tw]}
              </div>
              <div className="mt-2 text-[11px] text-slate-500">log kegiatan</div>
            </Link>
          ))}
        </div>
      </div>

      <div className="flex flex-col items-start justify-between gap-3 rounded-lg border border-blue-100 bg-blue-50/60 p-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <Sparkles className="mt-0.5 size-5 shrink-0 text-blue-600" />
          <div>
            <p className="text-[14px] font-semibold text-blue-950">Ceritakan kegiatan hari ini (simulasi)</p>
            <p className="text-[13px] text-blue-800/80">
              Coba ketik cerita kegiatan harian atau pilih contoh siap pakai di halaman Catat.
            </p>
          </div>
        </div>
        <Link
          href="/demo/catat"
          className="inline-flex shrink-0 items-center gap-1 rounded-md bg-blue-600 px-3 py-1.5 text-[13px] font-medium text-white transition-colors hover:bg-blue-700"
        >
          <span>Mulai Catat</span>
          <ArrowRight className="size-3.5" />
        </Link>
      </div>

      <div className="space-y-6">
        <div>
          <SectionTitle meta={`${rhkUtama.length} RHK`}>Rencana Hasil Kerja Utama</SectionTitle>
          <div className="mt-2 space-y-2">
            {rhkUtama.map((r) => {
              const stat = statsPerRhk.get(r.id) || { totalLogs: 0, totalOutput: 0 };
              return (
                <div
                  key={r.id}
                  className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3.5 transition-colors hover:border-slate-300 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Tag color="default">{r.code}</Tag>
                      <span className="text-[14px] font-medium text-slate-800">{r.short_title}</span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[12px] text-slate-500">{r.title}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-4 text-[13px]">
                    <div className="text-right">
                      <span className="font-semibold tabular-nums text-slate-800">
                        {stat.totalOutput}{" "}
                        <span className="text-[12px] font-normal text-slate-500">{r.default_satuan || "Kegiatan"}</span>
                      </span>
                      <span className="block text-[11px] tabular-nums text-slate-500">{stat.totalLogs} log</span>
                    </div>
                    <Link
                      href={`/demo/log?rhk=${r.id}`}
                      className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[12px] text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                    >
                      Buka Log
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <SectionTitle meta={`${rhkTambahan.length} RHK`}>Rencana Hasil Kerja Tambahan</SectionTitle>
          <div className="mt-2 space-y-2">
            {rhkTambahan.map((r) => {
              const stat = statsPerRhk.get(r.id) || { totalLogs: 0, totalOutput: 0 };
              return (
                <div
                  key={r.id}
                  className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3.5 transition-colors hover:border-slate-300 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Tag color="orange">{r.code}</Tag>
                      <span className="text-[14px] font-medium text-slate-800">{r.short_title}</span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[12px] text-slate-500">{r.title}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-4 text-[13px]">
                    <div className="text-right">
                      <span className="font-semibold tabular-nums text-slate-800">
                        {stat.totalOutput}{" "}
                        <span className="text-[12px] font-normal text-slate-500">{r.default_satuan || "Kegiatan"}</span>
                      </span>
                      <span className="block text-[11px] tabular-nums text-slate-500">{stat.totalLogs} log</span>
                    </div>
                    <Link
                      href={`/demo/log?rhk=${r.id}`}
                      className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[12px] text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                    >
                      Buka Log
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
