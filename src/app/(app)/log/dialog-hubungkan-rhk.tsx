"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Sparkles, Check, Link2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/notion/dialog";
import { Button, Callout, Tag, selectClass } from "@/components/notion/ui";
import { useToast } from "@/components/toast";
import { tebakRhk } from "@/lib/petakan-log";
import type { LogItem, RhkOption } from "./dialog-edit-log";

type AsalPilihan = "sudah" | "tebakan" | "ai" | "pilihan";

export interface DialogHubungkanRhkProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  judul: string;
  keterangan?: string;
  tahun: number;
  logs: LogItem[];
  rhkList: RhkOption[];
  onSaved: () => void;
}

/**
 * Dialog untuk menghubungkan satu log, log pada satu hari, atau seluruh log bulan aktif ke RHK.
 * Menyediakan tebakan kata kunci lokal (gratis), tombol usulan AI per cakupan terpilih, dan pilihan manual.
 */
export function DialogHubungkanRhk(props: DialogHubungkanRhkProps) {
  if (!props.open) return null;
  const kunci = props.logs.map((l) => l.id).join(",");
  return <DialogHubungkanRhkIsi key={kunci} {...props} />;
}

function hitungPilihanAwal(
  logs: LogItem[],
  rhkList: DialogHubungkanRhkProps["rhkList"],
): { pAwal: Record<string, string>; aAwal: Record<string, AsalPilihan> } {
  const pilihanRhk = rhkList.map((r) => ({
    id: r.id,
    code: r.code,
    title: r.title,
    short_title: r.short_title,
    default_satuan: r.default_satuan ?? null,
  }));
  const pAwal: Record<string, string> = {};
  const aAwal: Record<string, AsalPilihan> = {};
  for (const l of logs.filter((x) => !x.is_holiday)) {
    if (l.rhk_id) {
      pAwal[l.id] = l.rhk_id;
      aAwal[l.id] = "sudah";
    } else {
      const tebak = pilihanRhk.length ? tebakRhk(l, pilihanRhk) : null;
      pAwal[l.id] = tebak ?? "";
      if (tebak) aAwal[l.id] = "tebakan";
    }
  }
  return { pAwal, aAwal };
}

function DialogHubungkanRhkIsi({
  open,
  onOpenChange,
  judul,
  keterangan,
  tahun,
  logs,
  rhkList,
  onSaved,
}: DialogHubungkanRhkProps) {
  const { tampilToast } = useToast();
  const logKerja = useMemo(() => logs.filter((l) => !l.is_holiday), [logs]);
  const kodeRhk = useMemo(() => new Map(rhkList.map((r) => [r.id, r.code])), [rhkList]);

  const [pilihan, setPilihan] = useState<Record<string, string>>(() => hitungPilihanAwal(logs, rhkList).pAwal);
  const [asal, setAsal] = useState<Record<string, AsalPilihan>>(() => hitungPilihanAwal(logs, rhkList).aAwal);
  const [alasan, setAlasan] = useState<Record<string, string>>({});
  const [sibukAi, setSibukAi] = useState(false);
  const [sibukSimpan, setSibukSimpan] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [pesan, setPesan] = useState<string | null>(null);

  const terpilih = logKerja.filter((l) => Boolean(pilihan[l.id]));

  async function usulkanAi() {
    if (!logKerja.length) return;
    setGalat(null);
    setPesan(null);
    setSibukAi(true);
    try {
      const res = await fetch("/api/log/petakan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tahun,
          logIds: logKerja.slice(0, 150).map((l) => l.id),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.galat ?? "Usulan AI gagal.");
      const usulan = (data.usulan ?? {}) as Record<string, { rhkId: string | null; alasan: string }>;
      setPilihan((prev) => {
        const baru = { ...prev };
        for (const [id, u] of Object.entries(usulan)) {
          if (asal[id] !== "pilihan") baru[id] = u.rhkId ?? "";
        }
        return baru;
      });
      setAsal((prev) => {
        const baru = { ...prev };
        for (const id of Object.keys(usulan)) {
          if (prev[id] !== "pilihan") baru[id] = "ai";
        }
        return baru;
      });
      setAlasan(Object.fromEntries(Object.entries(usulan).map(([id, u]) => [id, u.alasan])));
      const cocok = Object.values(usulan).filter((u) => u.rhkId).length;
      setPesan(`AI mengusulkan RHK untuk ${cocok} dari ${Object.keys(usulan).length} log. Periksa lalu klik Simpan.`);
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Usulan AI gagal.");
    } finally {
      setSibukAi(false);
    }
  }

  async function simpan() {
    if (!terpilih.length) return;
    setGalat(null);
    setSibukSimpan(true);
    try {
      const res = await fetch("/api/log/petakan", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tahun,
          pasangan: terpilih.map((l) => ({ id: l.id, rhkId: pilihan[l.id] })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.galat ?? "Gagal menyimpan hubungan RHK.");
      tampilToast(`${data.diterapkan ?? terpilih.length} log dihubungkan ke RHK.`);
      onSaved();
      onOpenChange(false);
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Gagal menyimpan hubungan RHK.");
    } finally {
      setSibukSimpan(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[calc(100%-2rem)] p-6 md:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[17px] font-semibold text-slate-800">
            <Link2 className="size-4 text-blue-700" aria-hidden />
            <span>{judul}</span>
          </DialogTitle>
          {keterangan && <DialogDescription className="text-[13px] text-slate-500">{keterangan}</DialogDescription>}
        </DialogHeader>

        {rhkList.length === 0 ? (
          <div className="mt-4">
            <Callout icon="💡" tone="blue">
              <p className="text-[13px]">
                Rencana SKP {tahun} belum tersedia sehingga RHK belum bisa dipilih.{" "}
                <Link href="/rencana/impor" className="font-medium text-blue-700 hover:underline">
                  Masukkan Rencana SKP {tahun} →
                </Link>
              </p>
            </Callout>
          </div>
        ) : logKerja.length === 0 ? (
          <p className="mt-4 py-4 text-[13px] text-slate-600">Tidak ada log kerja yang perlu dihubungkan pada pilihan ini.</p>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-[12px]">
              <span className="text-slate-600">
                <strong className="text-slate-800">{logKerja.length}</strong> log kerja ·{" "}
                <strong className="text-slate-800">{terpilih.length}</strong> siap disimpan
              </span>
              <Button
                type="button"
                variant="white"
                size="sm"
                loading={sibukAi}
                disabled={sibukAi || sibukSimpan}
                onClick={usulkanAi}
                className="h-7 gap-1.5 text-[12px]"
              >
                {!sibukAi && <Sparkles className="size-3.5 text-blue-700" aria-hidden />}
                <span>{sibukAi ? "Menganalisis…" : "Usulkan dengan AI"}</span>
              </Button>
            </div>

            {pesan && (
              <Callout icon="💡" tone="blue">
                <p className="text-[12px] text-slate-800">{pesan}</p>
              </Callout>
            )}
            {galat && (
              <Callout icon="⚠️" tone="red">
                <p className="text-[12px] text-red-700">{galat}</p>
              </Callout>
            )}

            <div className="max-h-[50vh] space-y-2 overflow-y-auto pr-1">
              {logKerja.map((l) => {
                const a = asal[l.id];
                const terpilihId = pilihan[l.id] ?? "";
                return (
                  <div key={l.id} className="rounded-md border border-slate-200 bg-white p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                          <span className="font-mono text-slate-500">{l.tanggal}</span>
                          <span className="font-semibold text-slate-800">{l.nama_aktivitas}</span>
                          {terpilihId && kodeRhk.has(terpilihId) && (
                            <Tag color={a === "ai" ? "blue" : a === "sudah" ? "green" : "default"}>
                              {kodeRhk.get(terpilihId)}
                              {a === "ai" ? " · AI" : a === "tebakan" ? " · Tebakan" : a === "sudah" ? " · Saat ini" : ""}
                            </Tag>
                          )}
                        </div>
                        <p className="mt-1 line-clamp-2 text-[12px] text-slate-600">{l.deskripsi}</p>
                        {alasan[l.id] && <p className="mt-1 text-[11px] text-blue-700">Alasan AI: {alasan[l.id]}</p>}
                      </div>
                    </div>

                    <div className="mt-2">
                      <select
                        aria-label={`Pilih RHK untuk ${l.nama_aktivitas}`}
                        value={terpilihId}
                        onChange={(e) => {
                          const v = e.target.value;
                          setPilihan((p) => ({ ...p, [l.id]: v }));
                          setAsal((prev) => ({ ...prev, [l.id]: "pilihan" }));
                        }}
                        className={`${selectClass} h-8 w-full min-w-0 text-[12px]`}
                      >
                        <option value="">— belum dihubungkan —</option>
                        {rhkList.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.code} · {r.short_title || r.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <DialogFooter className="mt-5 border-t border-slate-100 pt-4">
          <Button type="button" variant="white" size="sm" onClick={() => onOpenChange(false)} disabled={sibukSimpan}>
            Tutup
          </Button>
          {rhkList.length > 0 && logKerja.length > 0 && (
            <Button
              type="button"
              variant="blue"
              size="sm"
              loading={sibukSimpan}
              disabled={sibukSimpan || sibukAi || terpilih.length === 0}
              onClick={simpan}
              className="gap-1.5"
            >
              {!sibukSimpan && <Check className="size-3.5" aria-hidden />}
              <span>{sibukSimpan ? "Menyimpan…" : `Simpan Hubungan RHK (${terpilih.length})`}</span>
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
