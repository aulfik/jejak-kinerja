"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useOnboarding } from "@/components/onboarding";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/notion/dialog";
import { Button } from "@/components/notion/ui";
import { NAMA_PORTAL, URL_PORTAL } from "@/lib/portal";
import { ChevronLeft, ChevronRight, Check, Copy } from "lucide-react";
import { type LogItem, type RhkOption } from "./dialog-edit-log";
import { teksBukti } from "@/lib/bukti";

export interface DialogSalinBerurutanProps {
  logs: LogItem[];
  rhkMap: Map<string, RhkOption>;
  folderUtama?: string | null;
  initialIndex?: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DialogSalinBerurutan({
  logs,
  rhkMap,
  folderUtama = null,
  initialIndex = 0,
  open,
  onOpenChange,
}: DialogSalinBerurutanProps) {
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const { sudah, tandai } = useOnboarding();

  // Langkah "Salin log ke portal" di daftar periksa Beranda.
  useEffect(() => {
    if (open && !sudah("salin")) tandai("salin");
  }, [open, sudah, tandai]);

  useEffect(() => {
    if (open) {
      const idx = Math.max(0, Math.min(initialIndex, logs.length - 1));
      setActiveIdx(idx);
      setCopiedKey(null);
    }
  }, [open, initialIndex, logs.length]);

  const activeLog = logs[activeIdx] || null;
  const rhk = activeLog?.rhk_id ? rhkMap.get(activeLog.rhk_id) : null;

  const copyField = useCallback((key: string, text: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1500);
  }, []);

  const canPrev = activeIdx > 0;
  const canNext = activeIdx < logs.length - 1;

  const goPrev = useCallback(() => {
    if (canPrev) {
      setActiveIdx((prev) => prev - 1);
      setCopiedKey(null);
    }
  }, [canPrev]);

  const goNext = useCallback(() => {
    if (canNext) {
      setActiveIdx((prev) => prev + 1);
      setCopiedKey(null);
    }
  }, [canNext]);

  // Keyboard navigation
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goNext();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, goPrev, goNext]);

  if (!activeLog) return null;

  const fields: { key: string; label: string; value: string; hint?: string }[] = activeLog.is_holiday
    ? [
        { key: "tanggal", label: "Tanggal", value: activeLog.tanggal },
        { key: "aktivitas", label: "Keterangan", value: activeLog.nama_aktivitas },
      ]
    : [
        { key: "tanggal", label: "Tanggal Kegiatan", value: activeLog.tanggal },
        {
          key: "rhk",
          label: "Rencana Hasil Kerja (RHK)",
          value: rhk ? `${rhk.code} — ${rhk.short_title || rhk.title}` : "RHK Umum",
        },
        ...(activeLog.indikator_teks
          ? [{ key: "indikator", label: "Output / Indikator SKP", value: activeLog.indikator_teks }]
          : []),
        { key: "aktivitas", label: "Nama Aktivitas", value: activeLog.nama_aktivitas },
        { key: "deskripsi", label: "Deskripsi Rincian", value: activeLog.deskripsi },
        {
          key: "volume",
          label: "Kuantitas / Volume",
          value: `${activeLog.kuantitas ?? 1} ${activeLog.satuan || "Kegiatan"}`,
        },
        {
          key: "bukti",
          label: "Tautan Bukti Dukung",
          value: teksBukti(activeLog, rhk?.link_bukti, folderUtama),
        },
      ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[calc(100%-2rem)] p-6 md:max-w-[560px]">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="text-[17px] font-semibold text-slate-800">
              Salin Berurutan ke e-Kinerja
            </DialogTitle>
            <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[12px] text-slate-600">
              {activeIdx + 1} / {logs.length}
            </span>
          </div>
          <DialogDescription className="text-[13px] text-slate-500">
            Salin per kolom langsung ke isian modal form e-Kinerja BKN / OSDM.{" "}
            <a href={URL_PORTAL} target="_blank" rel="noopener noreferrer" className="text-blue-700 hover:underline">
              Buka {NAMA_PORTAL} ↗
            </a>
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-2.5">
          {fields.map((f) => {
            const isCopied = copiedKey === f.key;
            return (
              <div
                key={f.key}
                className="flex items-start justify-between gap-3 rounded-md border border-slate-200/80 bg-slate-50/50 p-2.5 transition-colors hover:bg-slate-50"
              >
                <div className="min-w-0 flex-1">
                  <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    {f.label}
                  </span>
                  <p className="mt-0.5 whitespace-pre-wrap text-[13px] font-medium text-slate-800 select-all">
                    {f.value || "—"}
                  </p>
                </div>
                {f.value && (
                  <Button
                    type="button"
                    size="sm"
                    variant={isCopied ? "blue" : "hint"}
                    onClick={() => copyField(f.key, f.value)}
                    className="shrink-0 h-7 px-2 text-[12px] gap-1"
                    title={`Salin ${f.label}`}
                  >
                    {isCopied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                    <span>{isCopied ? "Tersalin" : "Salin"}</span>
                  </Button>
                )}
              </div>
            );
          })}
        </div>

        <DialogFooter className="mt-6 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="hint"
              size="sm"
              onClick={goPrev}
              disabled={!canPrev}
              className="h-8 gap-1"
            >
              <ChevronLeft className="size-4" />
              <span>Sebelumnya</span>
            </Button>
            <Button
              type="button"
              variant="hint"
              size="sm"
              onClick={goNext}
              disabled={!canNext}
              className="h-8 gap-1"
            >
              <span>Berikutnya</span>
              <ChevronRight className="size-4" />
            </Button>
          </div>

          <Button type="button" variant="primary" size="sm" onClick={() => onOpenChange(false)}>
            Tutup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
