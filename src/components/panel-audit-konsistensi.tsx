"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  MessageSquareText,
  ShieldCheck,
} from "lucide-react";
import { Button, Tag, type TagColor } from "@/components/notion/ui";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/notion/dialog";
import { useToast } from "@/components/toast";
import type {
  HasilAuditKonsistensiRhk,
  KodeButirAudit,
  StatusButirAudit,
  TingkatKonsistensi,
} from "@/lib/audit-konsistensi";
import { periksaFormatBidangPortal } from "@/lib/portal";
import type { Periode } from "@/lib/periode";

const WARNA_TINGKAT: Record<TingkatKonsistensi, TagColor> = {
  siap: "green",
  perlu_tinjau: "yellow",
  belum_konsisten: "red",
};

const LABEL_TINGKAT: Record<TingkatKonsistensi, string> = {
  siap: "Siap salin",
  perlu_tinjau: "Perlu tinjau",
  belum_konsisten: "Belum konsisten",
};

const WARNA_STATUS_BUTIR: Record<StatusButirAudit, TagColor> = {
  lulus: "green",
  peringatan: "yellow",
  gagal: "red",
};

const LABEL_RINGKAS_BUTIR: Record<KodeButirAudit, string> = {
  target_tertulis: "Target",
  realisasi_menjawab_target: "Realisasi",
  bukti_tersedia: "Bukti",
  umpan_balik_atasan: "Umpan balik",
};

function simbolStatusButir(status: StatusButirAudit): string {
  if (status === "lulus") return "✓";
  if (status === "peringatan") return "!";
  return "×";
}

export interface PanelAuditKonsistensiProps {
  audit: HasilAuditKonsistensiRhk;
  periode: Periode;
  umpanBalik: { teks: string; ditindaklanjuti: boolean };
  onSimpanUmpanBalik?: (teks: string, ditindaklanjuti: boolean) => Promise<void>;
  sedangSimpanUmpan?: boolean;
}

/** Menampilkan skor audit konsistensi per RHK, 4 butir pemeriksa, daftar kesenjangan, dan catatan umpan balik atasan. */
export function PanelAuditKonsistensi({
  audit,
  periode,
  umpanBalik,
  onSimpanUmpanBalik,
  sedangSimpanUmpan = false,
}: PanelAuditKonsistensiProps) {
  const [terbuka, setTerbuka] = useState(false);
  const [umpanBalikAsal, setUmpanBalikAsal] = useState(umpanBalik);
  const [teksUmpan, setTeksUmpan] = useState(umpanBalik.teks);
  const [ditindaklanjuti, setDitindaklanjuti] = useState(umpanBalik.ditindaklanjuti);
  const [galatUmpan, setGalatUmpan] = useState<string | null>(null);

  if (
    umpanBalik.teks !== umpanBalikAsal.teks ||
    umpanBalik.ditindaklanjuti !== umpanBalikAsal.ditindaklanjuti
  ) {
    setUmpanBalikAsal(umpanBalik);
    setTeksUmpan(umpanBalik.teks);
    setDitindaklanjuti(umpanBalik.ditindaklanjuti);
  }

  const twQuery = periode === "Tahunan" ? "tw=semua" : `tw=${periode}`;
  const adaPerubahanUmpan =
    teksUmpan.trim() !== umpanBalik.teks.trim() ||
    ditindaklanjuti !== umpanBalik.ditindaklanjuti;

  async function handleSimpanUmpan() {
    if (!onSimpanUmpanBalik) return;
    setGalatUmpan(null);
    try {
      await onSimpanUmpanBalik(teksUmpan.trim(), ditindaklanjuti);
    } catch (err) {
      setGalatUmpan(
        err instanceof Error ? err.message : "Catatan umpan balik belum tersimpan.",
      );
    }
  }

  return (
    <div className="rounded-md border border-slate-200/90 bg-slate-50/70 p-2.5 text-[12px]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {audit.kesenjangan.length === 0 ? (
            <ShieldCheck className="size-4 shrink-0 text-green-600" aria-hidden="true" />
          ) : (
            <AlertTriangle className="size-4 shrink-0 text-amber-600" aria-hidden="true" />
          )}
          <span className="font-medium text-slate-800">Audit konsistensi</span>
          <Tag color={WARNA_TINGKAT[audit.tingkat]}>
            Skor {audit.skor}/100 · {LABEL_TINGKAT[audit.tingkat]}
          </Tag>
          {audit.kesenjangan.length > 0 && (
            <span className="text-[11.5px] font-medium text-amber-800">
              {audit.kesenjangan.length} kesenjangan
            </span>
          )}
          <div className="flex flex-wrap items-center gap-1">
            {audit.butir.map((b) => (
              <Tag key={b.kode} color={WARNA_STATUS_BUTIR[b.status]}>
                {LABEL_RINGKAS_BUTIR[b.kode]} {simbolStatusButir(b.status)}
              </Tag>
            ))}
          </div>
        </div>

        <button
          type="button"
          aria-expanded={terbuka}
          onClick={() => setTerbuka((v) => !v)}
          className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11.5px] font-medium text-slate-700 hover:bg-slate-50"
        >
          <span>{terbuka ? "Tutup rincian" : "Rincian audit"}</span>
          {terbuka ? (
            <ChevronUp className="size-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="size-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {terbuka && (
        <div className="mt-2.5 space-y-3 border-t border-slate-200 pt-2.5">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {audit.butir.map((b) => (
              <div
                key={b.kode}
                className="rounded border border-slate-200 bg-white p-2 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-800">{b.label}</span>
                  <Tag color={WARNA_STATUS_BUTIR[b.status]}>
                    {b.skor}/{b.skorMaks}
                  </Tag>
                </div>
                <p className="text-[11.5px] text-slate-600">{b.ringkasan}</p>
              </div>
            ))}
          </div>

          {audit.kesenjangan.length === 0 ? (
            <div className="flex items-center gap-1.5 rounded border border-green-200 bg-green-50/70 px-2.5 py-2 text-[12px] text-green-900">
              <CheckCircle2 className="size-3.5 shrink-0 text-green-600" aria-hidden="true" />
              <span>Semua butir pemeriksaan konsistensi terpenuhi. Narasi siap disalin ke portal.</span>
            </div>
          ) : (
            <div className="space-y-1.5">
              <p className="font-medium text-slate-800">
                Daftar kesenjangan ({audit.kesenjangan.length})
              </p>
              <ul className="space-y-1.5">
                {audit.kesenjangan.map((k) => (
                  <li
                    key={k.id}
                    className="rounded border border-slate-200 bg-white px-2.5 py-2 space-y-1"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Tag color={k.tingkat === "kritis" ? "red" : "yellow"}>
                        {k.tingkat === "kritis" ? "Kritis" : "Perhatian"}
                      </Tag>
                      <span className="font-medium text-slate-900">{k.pesan}</span>
                    </div>
                    <p className="text-[11.5px] text-slate-600">Saran: {k.saran}</p>
                    {k.id.endsWith("-log-tanpa-bukti") && (
                      <Link
                        href={`/log?${twQuery}&rhk=${audit.rhkId}&jenis=TanpaBukti`}
                        className="inline-block text-[11.5px] font-medium text-blue-700 hover:underline"
                      >
                        Lengkapi bukti pada log terkait →
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded border border-slate-200 bg-white p-2.5 space-y-2">
            <div className="flex items-center gap-1.5 font-medium text-slate-800">
              <MessageSquareText className="size-3.5 text-slate-500" aria-hidden="true" />
              <span>Catatan umpan balik atasan</span>
            </div>
            <textarea
              value={teksUmpan}
              onChange={(e) => setTeksUmpan(e.target.value)}
              rows={2}
              aria-label={`Catatan umpan balik atasan ${audit.rhkCode}`}
              placeholder="Tempel catatan atau umpan balik atasan dari portal e-Kinerja jika ada..."
              className="w-full rounded border border-slate-200 bg-white px-2.5 py-1.5 text-[12px] text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-[12px] text-slate-700">
                <input
                  type="checkbox"
                  checked={ditindaklanjuti}
                  onChange={(e) => setDitindaklanjuti(e.target.checked)}
                  className="size-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Sudah ditindaklanjuti di narasi ini</span>
              </label>

              {onSimpanUmpanBalik && (
                <Button
                  type="button"
                  variant="white"
                  size="sm"
                  loading={sedangSimpanUmpan}
                  disabled={sedangSimpanUmpan || !adaPerubahanUmpan}
                  onClick={() => void handleSimpanUmpan()}
                  className="h-7 text-[11.5px]"
                >
                  Simpan catatan atasan
                </Button>
              )}
            </div>
            {galatUmpan && <p className="text-[11.5px] text-red-600">{galatUmpan}</p>}
          </div>
        </div>
      )}
    </div>
  );
}

/** Tombol salin narasi yang menampilkan dialog skor dan daftar kesenjangan serta cek format portal sebelum disalin. */
export function TombolSalinDenganAudit({
  nilai,
  label,
  audit,
}: {
  nilai: string;
  label: string;
  audit: HasilAuditKonsistensiRhk;
}) {
  const [tersalin, setTersalin] = useState(false);
  const [konfirmasiTerbuka, setKonfirmasiTerbuka] = useState(false);
  const { tampilToast } = useToast();

  const hasilFormat = periksaFormatBidangPortal(nilai, {
    jenis: "realisasi",
    wajib: true,
    labelBidang: label,
  });
  const peringatanFormat = hasilFormat.peringatan;
  const adaPeringatanFormat = peringatanFormat.length > 0;
  const adaKritisFormat = hasilFormat.jumlahKritis > 0;
  const totalTemuan = audit.kesenjangan.length + peringatanFormat.length;
  const ringkasanFormat = adaPeringatanFormat
    ? peringatanFormat.map((p) => p.pesan).join(" · ")
    : undefined;

  async function salinLangsung() {
    try {
      await navigator.clipboard.writeText(nilai);
      setTersalin(true);
      setKonfirmasiTerbuka(false);
      tampilToast(`Teks ${label} disalin ke papan klip.`);
      setTimeout(() => setTersalin(false), 1500);
    } catch {
      // Clipboard dapat ditolak browser (mis. konteks non-HTTPS); pengguna masih bisa menyalin manual.
    }
  }

  function handleKlikSalin() {
    if (totalTemuan > 0) {
      setKonfirmasiTerbuka(true);
      return;
    }
    void salinLangsung();
  }

  return (
    <>
      <button
        type="button"
        onClick={handleKlikSalin}
        aria-label={`Salin ${label}`}
        title={ringkasanFormat}
        className={`shrink-0 inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs transition-colors ${
          tersalin
            ? "border-blue-300 bg-blue-50 text-blue-700 font-medium"
            : adaKritisFormat
              ? "border-red-300 bg-red-50/70 text-red-700 hover:bg-red-50"
              : adaPeringatanFormat
                ? "border-amber-300 bg-amber-50/70 text-amber-800 hover:bg-amber-50"
                : "border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
        }`}
      >
        {tersalin ? <Check className="jk-pop-in size-3" /> : <Copy className="size-3" />}
        <span>{tersalin ? "Tersalin" : "Salin"}</span>
        {!tersalin && adaPeringatanFormat && (
          <span
            data-peringatan-portal={peringatanFormat.length}
            className={`inline-flex items-center gap-0.5 rounded px-1 text-[10px] font-semibold ${
              adaKritisFormat ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-900"
            }`}
          >
            <AlertTriangle className="size-2.5 shrink-0" aria-hidden="true" />
            <span>{peringatanFormat.length}</span>
          </span>
        )}
      </button>

      <Dialog open={konfirmasiTerbuka} onOpenChange={setKonfirmasiTerbuka}>
        <DialogContent className="max-w-lg p-5 space-y-4">
          <DialogHeader>
            <DialogTitle className="text-[16px] font-semibold text-slate-900">
              Periksa konsistensi sebelum salin ke portal
            </DialogTitle>
            <DialogDescription className="text-[13px] text-slate-600">
              RHK {audit.rhkCode} memiliki {totalTemuan} catatan sebelum ditempel ke form e-SKP.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-[13px]">
            <span className="font-medium text-slate-800">Skor konsistensi {audit.rhkCode}</span>
            <Tag color={WARNA_TINGKAT[audit.tingkat]}>
              Skor {audit.skor}/100 · {LABEL_TINGKAT[audit.tingkat]}
            </Tag>
          </div>

          <ul className="max-h-60 space-y-2 overflow-y-auto text-[12.5px]">
            {audit.kesenjangan.map((k) => (
              <li key={k.id} className="rounded-md border border-slate-200 bg-white p-2.5 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Tag color={k.tingkat === "kritis" ? "red" : "yellow"}>
                    {k.tingkat === "kritis" ? "Kritis" : "Perhatian"}
                  </Tag>
                  <span className="font-medium text-slate-900">{k.pesan}</span>
                </div>
                <p className="text-[11.5px] text-slate-600">Saran: {k.saran}</p>
              </li>
            ))}
            {peringatanFormat.map((p, idx) => (
              <li
                key={`fmt-${p.kode}-${idx}`}
                className="rounded-md border border-amber-200 bg-amber-50/50 p-2.5 space-y-1"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <Tag color={p.tingkat === "kritis" ? "red" : "yellow"}>Format portal</Tag>
                  <span className="font-medium text-slate-900">{p.pesan}</span>
                </div>
              </li>
            ))}
          </ul>

          <DialogFooter>
            <Button
              type="button"
              variant="white"
              size="sm"
              onClick={() => setKonfirmasiTerbuka(false)}
            >
              Perbaiki dulu
            </Button>
            <Button type="button" variant="blue" size="sm" onClick={() => void salinLangsung()}>
              Tetap salin
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
