"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FolderOpen } from "lucide-react";
import { tautanHttpsAman } from "@/lib/bukti";
import { inputClass } from "@/components/notion/ui";
import { TombolPickerDrive } from "@/components/tombol-picker-drive";

/**
 * Isian satu tautan folder Drive (per RHK atau folder utama).
 * `endpoint` menerima PATCH dengan body `{ [kunci]: string | null }`.
 */
export function IsianFolder({
  awal,
  endpoint,
  kunci,
  label,
  petunjukKosong,
}: {
  awal: string | null;
  endpoint: string;
  kunci: string;
  label: string;
  petunjukKosong: string;
}) {
  const router = useRouter();
  const [nilai, setNilai] = useState(awal ?? "");
  const [tersimpan, setTersimpan] = useState(awal);
  const [mengedit, setMengedit] = useState(false);
  const [menyimpan, setMenyimpan] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  async function simpan(baru: string) {
    setMenyimpan(true);
    setGalat(null);
    try {
      const res = await fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [kunci]: baru }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setGalat(data.galat ?? "Gagal menyimpan folder.");
        return;
      }
      const hasil = (data[kunci] as string | null) ?? null;
      setTersimpan(hasil);
      setNilai(hasil ?? "");
      setMengedit(false);
      router.refresh();
    } catch {
      setGalat("Koneksi terputus. Coba lagi.");
    } finally {
      setMenyimpan(false);
    }
  }

  if (!mengedit) {
    return (
      <div className="flex flex-wrap items-center gap-2 text-[12px]">
        <FolderOpen className="size-3.5 shrink-0 text-slate-500" aria-hidden />
        {tautanHttpsAman(tersimpan) ? (
          <a
            href={tautanHttpsAman(tersimpan)!}
            target="_blank"
            rel="noopener noreferrer"
            className="max-w-full truncate text-blue-700 underline-offset-2 hover:underline"
          >
            {tersimpan}
          </a>
        ) : tersimpan ? (
          <span className="max-w-full truncate text-slate-600">{tersimpan}</span>
        ) : (
          <span className="text-slate-500">{petunjukKosong}</span>
        )}
        <button
          type="button"
          onClick={() => setMengedit(true)}
          className="rounded border border-slate-200 px-2 py-0.5 text-slate-600 hover:bg-slate-50"
          aria-label={`${tersimpan ? "Ubah" : "Isi"} ${label}`}
        >
          {tersimpan ? "Ubah" : "Isi folder"}
        </button>
      </div>
    );
  }

  return (
    <form
      className="space-y-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        simpan(nilai);
      }}
    >
      <label className="block text-[12px] font-medium text-slate-600">
        {label}
        <input
          type="text"
          inputMode="url"
          autoComplete="off"
          value={nilai}
          onChange={(e) => setNilai(e.target.value)}
          placeholder="https://drive.google.com/drive/folders/..."
          className={`${inputClass} mt-1`}
          autoFocus
        />
      </label>
      {galat && (
        <p role="alert" className="text-[12px] text-red-700">
          {galat}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={menyimpan}
          className="rounded-md bg-blue-700 px-3 py-1 text-[12px] font-medium text-white hover:bg-blue-800 disabled:opacity-60"
        >
          {menyimpan ? "Menyimpan…" : "Simpan"}
        </button>
        <button
          type="button"
          onClick={() => {
            setNilai(tersimpan ?? "");
            setGalat(null);
            setMengedit(false);
          }}
          className="rounded-md border border-slate-200 px-3 py-1 text-[12px] text-slate-600 hover:bg-slate-50"
        >
          Batal
        </button>
        <TombolPickerDrive
          mode="folder"
          onPilih={(p) => {
            setNilai(p.url);
            setGalat(null);
          }}
          onGalat={setGalat}
          disabled={menyimpan}
        />
        {tersimpan && (
          <button
            type="button"
            disabled={menyimpan}
            onClick={() => simpan("")}
            className="rounded-md px-3 py-1 text-[12px] text-red-700 hover:bg-red-50"
          >
            Hapus tautan
          </button>
        )}
      </div>
    </form>
  );
}
