"use client";

import { useEffect, useRef, useState } from "react";
import { Check, AlertCircle, Download, Loader2 } from "lucide-react";

// Progres bersama untuk unggah dan unduh (impor Rencana SKP, impor massal log, ekspor CSV).
// Animasi hanya untuk pengguna tanpa prefers-reduced-motion (kelas motion-safe:).

export type StatusProgres = "berjalan" | "selesai" | "galat";

export function Progres(props: {
  judul: string;
  tahap: string[];
  /** Indeks tahap yang sedang berjalan. */
  aktif: number;
  /** 0–100 bila diketahui; tanpa ini bilah maju per tahap. */
  persen?: number | null;
  status?: StatusProgres;
  keterangan?: string;
  onBatalkan?: () => void;
}) {
  const status = props.status ?? "berjalan";
  const persen =
    status === "selesai"
      ? 100
      : props.persen != null
        ? Math.max(2, Math.min(100, props.persen))
        : Math.round(((props.aktif + 0.5) / props.tahap.length) * 100);
  return (
    <div
      role="status"
      aria-live="polite"
      className={`rounded-lg border p-4 ${status === "galat" ? "border-red-200 bg-red-50" : status === "selesai" ? "border-green-200 bg-green-50" : "border-blue-200 bg-blue-50/60"}`}
    >
      <div className="flex items-center gap-2">
        {status === "selesai" ? (
          <Check className="size-4 text-green-700" aria-hidden />
        ) : status === "galat" ? (
          <AlertCircle className="size-4 text-red-700" aria-hidden />
        ) : (
          <Loader2 className="size-4 text-blue-700 motion-safe:animate-spin" aria-hidden />
        )}
        <p className="text-[14px] font-medium text-slate-900">{props.judul}</p>
        <span className="ml-auto text-[12px] tabular-nums text-slate-600">{persen}%</span>
        {props.onBatalkan && status === "berjalan" && (
          <button
            type="button"
            onClick={props.onBatalkan}
            className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11.5px] font-medium text-slate-700 hover:bg-slate-50"
          >
            Batalkan
          </button>
        )}
      </div>
      <div
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/80"
        role="progressbar"
        aria-label={props.judul}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={persen}
      >
        <div
          className={`h-full rounded-full motion-safe:transition-[width] motion-safe:duration-500 ${status === "galat" ? "bg-red-600" : status === "selesai" ? "bg-green-600" : "jk-progres-kilau bg-blue-600"}`}
          style={{ width: `${persen}%` }}
        />
      </div>
      <ol className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12px]">
        {props.tahap.map((t, i) => {
          const lewat = status === "selesai" || i < props.aktif;
          const kini = status !== "selesai" && i === props.aktif;
          return (
            <li
              key={t}
              aria-current={kini ? "step" : undefined}
              className={`flex items-center gap-1 ${lewat ? "text-green-800" : kini ? "font-medium text-slate-900" : "text-slate-600"}`}
            >
              {lewat ? <Check className="size-3" aria-hidden /> : <span className="inline-block w-3 text-center" aria-hidden>{i + 1}</span>}
              {t}
            </li>
          );
        })}
      </ol>
      {props.keterangan && <p className="mt-2 text-[12px] text-slate-700">{props.keterangan}</p>}
    </div>
  );
}

/**
 * Maju antartahap berdasarkan perkiraan durasi (detik) selama `berjalan`; tahap terakhir menunggu sampai selesai.
 * Untuk pekerjaan server yang tidak melaporkan progres (mis. AI membaca dokumen).
 */
export function useTahapBerwaktu(durasi: number[], berjalan: boolean, mulaiDari = 0): number {
  const [aktif, setAktif] = useState(mulaiDari);
  const [prevBerjalan, setPrevBerjalan] = useState(berjalan);
  const [prevMulaiDari, setPrevMulaiDari] = useState(mulaiDari);
  const awal = useRef(0);

  if (prevBerjalan !== berjalan || prevMulaiDari !== mulaiDari) {
    setPrevBerjalan(berjalan);
    setPrevMulaiDari(mulaiDari);
    setAktif(mulaiDari);
  }

  useEffect(() => {
    if (!berjalan) return;
    awal.current = Date.now();
    const id = window.setInterval(() => {
      const detik = (Date.now() - awal.current) / 1000;
      let total = 0;
      let i = mulaiDari;
      for (let k = mulaiDari; k < durasi.length - 1; k++) {
        total += durasi[k];
        if (detik >= total) i = k + 1;
      }
      setAktif(i);
    }, 500);
    return () => window.clearInterval(id);
  }, [berjalan, durasi, mulaiDari]);
  return berjalan ? aktif : mulaiDari;
}

/** POST FormData dengan progres unggah (fetch belum mendukung progres unggah). */
export function kirimDenganProgres(
  url: string,
  body: FormData,
  onUnggah: (persen: number) => void,
): Promise<{ status: number; json: Record<string, unknown> | null }> {
  return new Promise((selesai, gagal) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.responseType = "text";
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onUnggah(Math.round((e.loaded / e.total) * 100));
    };
    xhr.upload.onload = () => onUnggah(100);
    xhr.onload = () => {
      let json: Record<string, unknown> | null = null;
      try {
        json = JSON.parse(xhr.responseText);
      } catch {}
      selesai({ status: xhr.status, json });
    };
    xhr.onerror = () => gagal(new Error("Koneksi terputus. Periksa internet lalu coba lagi."));
    xhr.send(body);
  });
}

/** Tombol unduh dengan progres dan tanda selesai; nama berkas dari Content-Disposition. */
export function TombolUnduh(props: { href: string; label: string; namaCadangan: string; className?: string; title?: string }) {
  const [status, setStatus] = useState<"diam" | "mengunduh" | "selesai" | "galat">("diam");
  const [persen, setPersen] = useState<number | null>(null);

  async function unduh() {
    setStatus("mengunduh");
    setPersen(null);
    try {
      const res = await fetch(props.href);
      if (!res.ok || !res.body) throw new Error();
      const total = Number(res.headers.get("content-length")) || 0;
      const pembaca = res.body.getReader();
      const potongan: Uint8Array[] = [];
      let diterima = 0;
      for (;;) {
        const { done, value } = await pembaca.read();
        if (done) break;
        potongan.push(value);
        diterima += value.length;
        if (total) setPersen(Math.round((diterima / total) * 100));
      }
      const nama = /filename="?([^";]+)"?/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? props.namaCadangan;
      const blob = new Blob(potongan as BlobPart[], { type: res.headers.get("content-type") ?? "application/octet-stream" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = nama;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setStatus("selesai");
    } catch {
      setStatus("galat");
    } finally {
      setTimeout(() => setStatus((s) => (s === "mengunduh" ? s : "diam")), 2500);
    }
  }

  return (
    <button
      type="button"
      onClick={unduh}
      disabled={status === "mengunduh"}
      title={props.title}
      aria-live="polite"
      className={props.className}
    >
      {status === "mengunduh" ? (
        <Loader2 className="size-3.5 motion-safe:animate-spin" aria-hidden />
      ) : status === "selesai" ? (
        <Check className="size-3.5 text-green-700" aria-hidden />
      ) : status === "galat" ? (
        <AlertCircle className="size-3.5 text-red-700" aria-hidden />
      ) : (
        <Download className="size-3.5 text-slate-500" aria-hidden />
      )}
      <span>
        {status === "mengunduh"
          ? persen != null
            ? `Mengunduh ${persen}%`
            : "Menyiapkan…"
          : status === "selesai"
            ? "Terunduh"
            : status === "galat"
              ? "Gagal, coba lagi"
              : props.label}
      </span>
    </button>
  );
}
