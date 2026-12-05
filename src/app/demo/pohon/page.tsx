"use client";

import React, { useMemo, useState } from "react";
import { ChevronDown, FolderOpen, Sparkles } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/notion/dialog";
import { PageHeader, Pill, Tag } from "@/components/notion/ui";
import { TombolSalin } from "@/components/tombol-salin";
import { useDemo } from "@/components/demo/demo-provider";
import { HARI_INI_DEMO, TAHUN_DEMO } from "@/lib/demo-data";
import { tautanBukti, teksBukti } from "@/lib/bukti";
import { LABEL_PERIODE } from "@/lib/periode";
import {
  DAFTAR_TW,
  susunPohon,
  type Kelompok,
  type SimpulRhk,
  type SimpulTw,
  type TW,
} from "@/lib/pohon";

const TAG_STATUS: Record<SimpulTw["status"], { warna: "green" | "gray" | "yellow" | "default"; label: string }> = {
  tercapai: { warna: "green", label: "Ada log" },
  nonaktif: { warna: "gray", label: "Tidak aktif" },
  belum: { warna: "yellow", label: "Belum ada log" },
  mendatang: { warna: "default", label: "Belum dimulai" },
};

export default function HalamanPohonDemo() {
  const { dataset } = useDemo();
  const [filterTw, setFilterTw] = useState<TW | "semua">("semua");
  const [hanyaKurang, setHanyaKurang] = useState(false);
  const [terbuka, setTerbuka] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(dataset.rhk.map((r) => [r.id, true])),
  );
  const [kelompokDibuka, setKelompokDibuka] = useState<{ rhk: SimpulRhk; tw: SimpulTw; kelompok: Kelompok } | null>(
    null,
  );

  const pohon = useMemo(
    () =>
      susunPohon({
        rhk: dataset.rhk,
        logs: dataset.logs,
        nonaktif: [],
        hariIni: HARI_INI_DEMO,
        tahun: TAHUN_DEMO,
      }),
    [dataset.logs, dataset.rhk],
  );

  const petaRealisasi = useMemo(
    () => new Map(dataset.realisasi.filter((r) => r.teks.trim()).map((r) => [`${r.rhk_id}|${r.periode}`, r.teks])),
    [dataset.realisasi],
  );

  const jumlahKurang = useMemo(
    () => pohon.reduce((a, p) => a + p.rhk.reduce((b, r) => b + r.tw.filter((t) => t.status === "belum").length, 0), 0),
    [pohon],
  );

  const setSemua = (buka: boolean) =>
    setTerbuka(Object.fromEntries(pohon.flatMap((p) => p.rhk.map((r) => [r.id, buka]))));

  return (
    <div className="space-y-5">
      <PageHeader
        icon="🌳"
        title={`Pohon Kinerja ${TAHUN_DEMO} (Demo)`}
        description="Hubungan RHK, log harian, dan narasi realisasi periodik sepanjang tahun."
      />

      <div data-tur-demo="pohon-kinerja" className="space-y-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <Pill active={filterTw === "semua"} onClick={() => setFilterTw("semua")}>
            Semua TW
          </Pill>
          {DAFTAR_TW.map((t) => (
            <Pill key={t} active={filterTw === t} onClick={() => setFilterTw(t)}>
              {t}
            </Pill>
          ))}
          <Pill active={hanyaKurang} onClick={() => setHanyaKurang((x) => !x)} aria-pressed={hanyaKurang}>
            Hanya yang belum ada log ({jumlahKurang})
          </Pill>
          <span className="ml-auto flex gap-1">
            <button
              type="button"
              onClick={() => setSemua(true)}
              className="rounded px-2 py-1 text-[12px] text-slate-600 hover:bg-slate-100"
            >
              Buka semua
            </button>
            <button
              type="button"
              onClick={() => setSemua(false)}
              className="rounded px-2 py-1 text-[12px] text-slate-600 hover:bg-slate-100"
            >
              Tutup semua
            </button>
          </span>
        </div>

        <div className="space-y-4">
          {pohon.map((penugasan) => (
            <section key={penugasan.nama} className="space-y-2.5">
              <h2 className="text-[13px] font-semibold uppercase tracking-wider text-slate-500">
                Penugasan: {penugasan.nama}
              </h2>

              <div className="space-y-2.5">
                {penugasan.rhk.map((r) => {
                  const twTampil = r.tw.filter(
                    (t) => (filterTw === "semua" || t.tw === filterTw) && (!hanyaKurang || t.status === "belum"),
                  );
                  if (hanyaKurang && twTampil.length === 0) return null;
                  const sedangBuka = Boolean(terbuka[r.id]);

                  return (
                    <div key={r.id} className="rounded-lg border border-slate-200 bg-white">
                      <button
                        type="button"
                        onClick={() => setTerbuka((prev) => ({ ...prev, [r.id]: !prev[r.id] }))}
                        className="flex w-full items-center justify-between gap-3 p-3.5 text-left hover:bg-slate-50/70"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Tag color={r.jenis === "Tambahan" ? "orange" : "default"}>{r.code}</Tag>
                            <span className="text-[14px] font-semibold text-slate-900">{r.short_title}</span>
                          </div>
                          <p className="mt-0.5 text-[12px] text-slate-500">
                            {r.totalLog} log · {r.totalVolume} {r.satuan}
                          </p>
                        </div>
                        <ChevronDown
                          className={`size-4 shrink-0 text-slate-400 transition-transform ${sedangBuka ? "rotate-180" : ""}`}
                        />
                      </button>

                      {sedangBuka && (
                        <div className="space-y-3 border-t border-slate-100 p-3.5">
                          {twTampil.map((t) => {
                            const gaya = TAG_STATUS[t.status];
                            const teksReal = petaRealisasi.get(`${r.id}|${t.tw}`);
                            return (
                              <div key={t.tw} className="rounded-md border border-slate-200 bg-slate-50/60 p-3 space-y-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <span className="text-[13px] font-semibold text-slate-800">{LABEL_PERIODE[t.tw]}</span>
                                    <Tag color={gaya.warna}>{gaya.label}</Tag>
                                  </div>
                                  <span className="text-[12px] text-slate-500">
                                    {t.logs.length} log · {t.volume} {t.satuan}
                                  </span>
                                </div>

                                {t.kelompok.length > 0 && (
                                  <div className="flex flex-wrap gap-1.5">
                                    {t.kelompok.map((k) => (
                                      <button
                                        key={k.kunci}
                                        type="button"
                                        onClick={() => setKelompokDibuka({ rhk: r, tw: t, kelompok: k })}
                                        className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[12px] text-slate-700 hover:border-blue-300 hover:bg-blue-50"
                                      >
                                        <span>{k.bulan}</span>
                                        <span>·</span>
                                        <span className="font-medium">{k.aktivitas}</span>
                                        <span className="text-slate-500">({k.logs.length})</span>
                                      </button>
                                    ))}
                                  </div>
                                )}

                                {teksReal && (
                                  <div className="rounded border border-emerald-200 bg-emerald-50/60 p-2 text-[12px] text-slate-700">
                                    <span className="inline-flex items-center gap-1 font-medium text-emerald-800">
                                      <Sparkles className="size-3" />
                                      <span>Realisasi {t.tw}:</span>
                                    </span>{" "}
                                    {teksReal}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>

      <Dialog open={Boolean(kelompokDibuka)} onOpenChange={(b) => !b && setKelompokDibuka(null)}>
        <DialogContent className="max-w-lg">
          {kelompokDibuka && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {kelompokDibuka.rhk.code} · {kelompokDibuka.kelompok.aktivitas}
                </DialogTitle>
                <DialogDescription>
                  {LABEL_PERIODE[kelompokDibuka.tw.tw]} · {kelompokDibuka.kelompok.bulan} ({kelompokDibuka.kelompok.logs.length} log)
                </DialogDescription>
              </DialogHeader>
              <ul className="max-h-72 space-y-2 overflow-y-auto text-[12.5px]">
                {kelompokDibuka.kelompok.logs.map((l) => {
                  const bukti = tautanBukti(l, kelompokDibuka.rhk.link_bukti, dataset.profil.folder_drive_utama);
                  return (
                    <li key={l.id} className="rounded border border-slate-200 bg-slate-50 p-2.5 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11.5px] font-medium text-slate-600">{l.tanggal}</span>
                        <TombolSalin nilai={l.deskripsi} label="deskripsi" />
                      </div>
                      <p className="font-medium text-slate-900">{l.nama_aktivitas}</p>
                      <p className="text-slate-600">{l.deskripsi}</p>
                      <p className="flex items-center gap-1 text-[11.5px] text-slate-500">
                        <FolderOpen className="size-3 shrink-0" />
                        <span>{bukti?.tautan || teksBukti(l, kelompokDibuka.rhk.link_bukti, dataset.profil.folder_drive_utama)}</span>
                      </p>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
