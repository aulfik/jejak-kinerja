"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  BAHASA,
  BATAS_INSTRUKSI,
  NADA,
  PANJANG,
  PERSONA_KODE,
  SAPAAN,
  contohBalasan,
  gabungPersona,
  samaPersona,
  type IsianPersona,
} from "@/lib/persona";
import { inputClass } from "@/components/notion/ui";
import { usePenjagaPerubahan } from "@/components/penjaga-perubahan";

const KOSONG: IsianPersona = {
  namaAsisten: null,
  sapaan: null,
  namaSapaan: null,
  nada: null,
  panjang: null,
  bahasa: null,
  instruksi: null,
};

function PilihanRadio({
  nama,
  pilihan,
  nilai,
  bawaan,
  onPilih,
}: {
  nama: string;
  pilihan: Record<string, string>;
  nilai: string | null;
  bawaan: string;
  onPilih: (v: string) => void;
}) {
  const aktif = nilai ?? bawaan;
  return (
    <div role="radiogroup" aria-label={nama} className="mt-1 flex flex-wrap gap-1.5">
      {Object.entries(pilihan).map(([k, label]) => (
        <button
          key={k}
          type="button"
          role="radio"
          aria-checked={aktif === k}
          onClick={() => onPilih(k)}
          className={`rounded-full border px-2.5 py-1 text-[12px] transition-colors ${
            aktif === k ? "border-blue-500 bg-blue-50 text-blue-800" : "border-slate-200 text-slate-600 hover:bg-slate-50"
          }`}
        >
          {label}
          {k === bawaan && !nilai ? " (bawaan)" : ""}
        </button>
      ))}
    </div>
  );
}

export function FormPersonaBawaan({ awal }: { awal: IsianPersona }) {
  const router = useRouter();
  const [terakhirDisimpan, setTerakhirDisimpan] = useState<IsianPersona>(awal);
  const [isian, setIsian] = useState<IsianPersona>(awal);
  const [status, setStatus] = useState<"diam" | "sibuk" | "tersimpan" | string>("diam");

  usePenjagaPerubahan({
    aktif: !samaPersona(isian, terakhirDisimpan),
    judul: "Persona bawaan admin belum disimpan",
    pesan: "Perubahan persona bawaan aplikasi untuk pengguna belum disimpan.",
  });

  const hasil = gabungPersona(isian, KOSONG);

  function ubah<K extends keyof IsianPersona>(k: K, v: IsianPersona[K]) {
    setIsian((s) => ({ ...s, [k]: v === "" ? null : v }));
    setStatus("diam");
  }

  async function simpan(nilai: IsianPersona) {
    setStatus("sibuk");
    try {
      const res = await fetch("/api/admin/persona-bawaan", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nilai),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal menyimpan.");
      setIsian(nilai);
      setTerakhirDisimpan(nilai);
      setStatus("tersimpan");
      router.refresh();
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Gagal menyimpan.");
    }
  }

  return (
    <div className="space-y-4 text-[13px]">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-[12px] font-medium text-slate-600">Nama asisten bawaan</span>
          <input
            value={isian.namaAsisten ?? ""}
            onChange={(e) => ubah("namaAsisten", e.target.value)}
            maxLength={30}
            placeholder={PERSONA_KODE.namaAsisten}
            className={inputClass}
          />
        </label>

        <div>
          <span className="text-[12px] font-medium text-slate-600">Sapaan bawaan</span>
          <PilihanRadio
            nama="Sapaan bawaan"
            pilihan={SAPAAN}
            nilai={isian.sapaan}
            bawaan={PERSONA_KODE.sapaan}
            onPilih={(v) => ubah("sapaan", v as IsianPersona["sapaan"])}
          />
          {isian.sapaan === "nama" && (
            <input
              value={isian.namaSapaan ?? ""}
              onChange={(e) => ubah("namaSapaan", e.target.value)}
              maxLength={40}
              placeholder="Mis. Bapak/Ibu Dosen"
              aria-label="Nama sapaan bawaan"
              className={`${inputClass} mt-1.5`}
            />
          )}
        </div>

        <div>
          <span className="text-[12px] font-medium text-slate-600">Nada bawaan</span>
          <PilihanRadio
            nama="Nada bawaan"
            pilihan={NADA}
            nilai={isian.nada}
            bawaan={PERSONA_KODE.nada}
            onPilih={(v) => ubah("nada", v as IsianPersona["nada"])}
          />
        </div>

        <div>
          <span className="text-[12px] font-medium text-slate-600">Panjang balasan bawaan</span>
          <PilihanRadio
            nama="Panjang balasan bawaan"
            pilihan={PANJANG}
            nilai={isian.panjang}
            bawaan={PERSONA_KODE.panjang}
            onPilih={(v) => ubah("panjang", v as IsianPersona["panjang"])}
          />
        </div>

        <div className="sm:col-span-2">
          <span className="text-[12px] font-medium text-slate-600">Bahasa bawaan</span>
          <PilihanRadio
            nama="Bahasa bawaan"
            pilihan={BAHASA}
            nilai={isian.bahasa}
            bawaan={PERSONA_KODE.bahasa}
            onPilih={(v) => ubah("bahasa", v as IsianPersona["bahasa"])}
          />
        </div>
      </div>

      <label className="block">
        <span className="text-[12px] font-medium text-slate-600">Instruksi pengelola (opsional)</span>
        <textarea
          value={isian.instruksi ?? ""}
          onChange={(e) => ubah("instruksi", e.target.value)}
          maxLength={BATAS_INSTRUKSI}
          rows={3}
          placeholder="Instruksi global yang tetap diterapkan di samping preferensi pengguna."
          className="mt-1 w-full rounded-md border border-slate-200 bg-slate-50/60 px-2.5 py-2 text-[14px] text-slate-800 placeholder:text-slate-400"
        />
        <span className="text-[11px] text-slate-500">
          {(isian.instruksi ?? "").length}/{BATAS_INSTRUKSI} karakter
        </span>
      </label>

      <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
        <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Pratinjau balasan bawaan</p>
        <p className="mt-1 text-[12px] font-semibold text-slate-700">{hasil.namaAsisten}</p>
        <p className="text-slate-800">{contohBalasan(hasil)}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => simpan(isian)}
          disabled={status === "sibuk"}
          className="rounded-md bg-slate-900 px-3.5 py-1.5 font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {status === "sibuk" ? "Menyimpan…" : "Simpan persona bawaan"}
        </button>
        <button
          type="button"
          onClick={() => simpan(KOSONG)}
          disabled={status === "sibuk"}
          className="rounded-md border border-slate-200 px-3 py-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
        >
          Reset ke bawaan kode
        </button>
        {status === "tersimpan" && (
          <span role="status" className="text-emerald-700">
            Tersimpan.
          </span>
        )}
        {!["diam", "sibuk", "tersimpan"].includes(status) && (
          <span role="alert" className="text-red-700">
            {status}
          </span>
        )}
      </div>
    </div>
  );
}
