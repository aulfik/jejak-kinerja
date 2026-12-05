"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, FileDown, Sparkles } from "lucide-react";
import { Button, Callout, PageHeader, Tag, ViewTab, ViewTabs } from "@/components/notion/ui";
import { TombolSalin } from "@/components/tombol-salin";
import { useDemo } from "@/components/demo/demo-provider";
import { useToast } from "@/components/toast";
import { HARI_INI_DEMO, TAHUN_DEMO } from "@/lib/demo-data";
import { LABEL_PERIODE, PERIODE, rentangPeriode, type Periode } from "@/lib/periode";

export default function HalamanRealisasiDemo() {
  const { dataset, simulasikanRealisasiTw4, tampilkanBatasan } = useDemo();
  const { tampilToast } = useToast();
  const [periode, setPeriode] = useState<Periode>("TW4");

  const { mulai, akhir } = useMemo(() => rentangPeriode(periode, TAHUN_DEMO), [periode]);

  const petaRealisasi = useMemo(() => {
    const m = new Map<string, { teks: string; sumber?: "tersimpan" | "simulasi" }>();
    for (const r of dataset.realisasi) {
      if (r.periode === periode && r.tahun === TAHUN_DEMO) {
        m.set(r.rhk_id, { teks: r.teks, sumber: r.sumber });
      }
    }
    return m;
  }, [dataset.realisasi, periode]);

  const logPeriode = useMemo(
    () =>
      dataset.logs.filter(
        (l) => !l.is_holiday && l.tanggal >= mulai && l.tanggal <= akhir && l.tanggal <= HARI_INI_DEMO,
      ),
    [dataset.logs, mulai, akhir],
  );

  const jumlahMenunggu = useMemo(() => logPeriode.filter((l) => l.menunggu_rhk).length, [logPeriode]);

  return (
    <div className="space-y-5">
      <PageHeader
        icon="📊"
        title={`Realisasi ${TAHUN_DEMO} (Demo)`}
        description="Rangkum log harian menjadi narasi realisasi per RHK. Pada TW4, tekan Simulasikan Susun AI untuk melihat hasilnya."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {periode === "TW4" && (
              <Button
                variant="blue"
                size="sm"
                onClick={() => {
                  const res = simulasikanRealisasiTw4();
                  tampilToast(
                    res.jumlahTerisi > 0
                      ? `Simulasi menyusun ${res.jumlahTerisi} RHK untuk TW4 (~${res.kreditTerpakai} kredit).`
                      : "Belum ada log di TW4.",
                  );
                }}
              >
                <Sparkles className="size-3.5" />
                <span>Simulasikan Susun AI (TW4)</span>
              </Button>
            )}
            <Button
              variant="hint"
              size="sm"
              onClick={() =>
                tampilkanBatasan(
                  "Ekspor arsip PDF/ZIP penuh tersedia di akun terdaftar",
                  "Di akun terdaftar, Anda dapat mengunduh bundel arsip tahunan lengkap (PDF laporan, CSV log, dan JSON) kapan saja tanpa memotong kredit.",
                )
              }
            >
              <FileDown className="size-3.5" />
              <span>Unduh Arsip PDF</span>
            </Button>
          </div>
        }
      />

      <div className="overflow-x-auto">
        <ViewTabs>
          {PERIODE.map((p) => (
            <ViewTab key={p} active={periode === p} onClick={() => setPeriode(p)}>
              {LABEL_PERIODE[p]}
            </ViewTab>
          ))}
        </ViewTabs>
      </div>

      {jumlahMenunggu > 0 && (
        <Callout icon="🗂️" tone="yellow">
          <p className="text-[13px] text-yellow-950">
            Ada <strong>{jumlahMenunggu} log</strong> pada {LABEL_PERIODE[periode]} yang masih berstatus{" "}
            <strong>Menunggu RHK</strong> sehingga belum masuk hitungan realisasi RHK.
          </p>
        </Callout>
      )}

      <div data-tur-demo="kartu-realisasi" className="space-y-3">
        {dataset.rhk.map((r) => {
          const logRhk = logPeriode.filter((l) => l.rhk_id === r.id);
          const itemRealisasi = petaRealisasi.get(r.id);
          const tanpaBukti = logRhk.filter((l) => (l.dokumen_pendukung?.length ?? 0) === 0 && !l.link_bukti && !r.link_bukti).length;

          return (
            <div key={r.id} className="rounded-lg border border-slate-200 bg-white p-4 space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Tag color={r.jenis === "Tambahan" ? "orange" : "default"}>{r.code}</Tag>
                    <h2 className="text-[14.5px] font-semibold text-slate-900">{r.short_title}</h2>
                    <span className="text-[12px] text-slate-500">({logRhk.length} log pada periode ini)</span>
                  </div>
                  <p className="text-[12px] text-slate-500">{r.title}</p>
                </div>

                <div className="flex items-center gap-2">
                  {itemRealisasi?.teks && <TombolSalin nilai={itemRealisasi.teks} label={`realisasi ${r.code}`} />}
                  {periode === "TW4" && logRhk.length > 0 && (
                    <Button
                      variant="hint"
                      size="sm"
                      onClick={() => {
                        const res = simulasikanRealisasiTw4(r.id);
                        if (res.jumlahTerisi > 0) tampilToast(`Narasi ${r.code} disimulasikan dari ${logRhk.length} log.`);
                      }}
                    >
                      <Sparkles className="size-3.5" />
                      <span>{itemRealisasi ? "Susun ulang" : "Susun"}</span>
                    </Button>
                  )}
                </div>
              </div>

              {itemRealisasi?.teks ? (
                <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3 text-[13px] leading-relaxed text-slate-800">
                  <div className="mb-1 flex items-center gap-1.5 text-[11.5px] font-medium text-emerald-700">
                    <CheckCircle2 className="size-3.5" />
                    <span>
                      {itemRealisasi.sumber === "simulasi" ? "Hasil simulasi dari log demo" : "Narasi tersimpan"}
                    </span>
                  </div>
                  <p>{itemRealisasi.teks}</p>
                </div>
              ) : (
                <div className="rounded-md border border-dashed border-slate-200 bg-slate-50/50 p-3 text-[12.5px] text-slate-600">
                  {logRhk.length === 0
                    ? "Belum ada log pada periode ini (RHK tanpa log tidak memotong kredit)."
                    : periode === "TW4"
                      ? "Belum ada narasi TW4. Tekan tombol Susun di kanan atau Simulasikan Susun AI di atas."
                      : "Belum ada narasi tersimpan untuk periode ini (pada mode demo, simulasi susun tersedia di TW4)."}
                </div>
              )}

              {tanpaBukti > 0 && (
                <p className="flex items-center gap-1.5 text-[11.5px] text-amber-800">
                  <AlertTriangle className="size-3.5 shrink-0" />
                  <span>{tanpaBukti} log belum mencatat dokumen atau tautan bukti dukung.</span>
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
