"use client";

import { useMemo, useState } from "react";
import {
  BAHASA,
  BATAS_INSTRUKSI,
  NADA,
  PANJANG,
  SAPAAN,
  contohBalasan,
  gabungPersona,
  samaPersona,
  type IsianPersona,
} from "@/lib/persona";
import { inputClass } from "@/components/notion/ui";
import { usePenjagaPerubahan } from "@/components/penjaga-perubahan";

type Pilihan = Record<string, string>;

/** Pengaturan gaya bicara asisten AI. Field kosong = ikut bawaan (admin atau aplikasi). */
export function FormPersona(props: { admin: IsianPersona; awal: IsianPersona }) {
  const [terakhirDisimpan, setTerakhirDisimpan] = useState<IsianPersona>(props.awal);
  const [isian, setIsian] = useState<IsianPersona>(props.awal);
  const [status, setStatus] = useState<"diam" | "sibuk" | "tersimpan" | string>("diam");
  const bawaan = useMemo(() => gabungPersona(props.admin, kosongkan()), [props.admin]);
  const hasil = gabungPersona(props.admin, isian);

  usePenjagaPerubahan({
    aktif: !samaPersona(isian, terakhirDisimpan),
    judul: "Preferensi asisten belum disimpan",
    pesan: "Perubahan pada gaya bicara atau instruksi asisten AI belum disimpan.",
  });

  function ubah<K extends keyof IsianPersona>(k: K, v: IsianPersona[K]) {
    setIsian((s) => ({ ...s, [k]: v === "" ? null : v }));
    setStatus("diam");
  }

  async function simpan(nilai: IsianPersona | null) {
    setStatus("sibuk");
    try {
      const res = await fetch("/api/pengguna/persona", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nilai),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal menyimpan.");
      const baru = nilai === null ? kosongkan() : nilai;
      if (nilai === null) setIsian(baru);
      setTerakhirDisimpan(baru);
      setStatus("tersimpan");
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Gagal menyimpan.");
    }
  }

  return (
    <div className="space-y-4 text-[13px]">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-[12px] font-medium text-slate-600">Nama asisten</span>
          <input
            value={isian.namaAsisten ?? ""}
            onChange={(e) => ubah("namaAsisten", e.target.value)}
            maxLength={30}
            placeholder={bawaan.namaAsisten}
            className={inputClass}
          />
        </label>
        <div>
          <span className="text-[12px] font-medium text-slate-600">Sapaan untuk Anda</span>
          <PilihanRadio
            nama="sapaan"
            pilihan={SAPAAN}
            nilai={isian.sapaan}
            bawaan={bawaan.sapaan}
            onPilih={(v) => ubah("sapaan", v as IsianPersona["sapaan"])}
          />
          {isian.sapaan === "nama" && (
            <input
              value={isian.namaSapaan ?? ""}
              onChange={(e) => ubah("namaSapaan", e.target.value)}
              maxLength={40}
              placeholder="Mis. Pak Budi"
              aria-label="Nama sapaan"
              className={`${inputClass} mt-1.5`}
            />
          )}
        </div>
        <div>
          <span className="text-[12px] font-medium text-slate-600">Nada</span>
          <PilihanRadio nama="nada" pilihan={NADA} nilai={isian.nada} bawaan={bawaan.nada} onPilih={(v) => ubah("nada", v as IsianPersona["nada"])} />
        </div>
        <div>
          <span className="text-[12px] font-medium text-slate-600">Panjang balasan</span>
          <PilihanRadio
            nama="panjang"
            pilihan={PANJANG}
            nilai={isian.panjang}
            bawaan={bawaan.panjang}
            onPilih={(v) => ubah("panjang", v as IsianPersona["panjang"])}
          />
        </div>
        <div className="sm:col-span-2">
          <span className="text-[12px] font-medium text-slate-600">Bahasa</span>
          <PilihanRadio
            nama="bahasa"
            pilihan={BAHASA}
            nilai={isian.bahasa}
            bawaan={bawaan.bahasa}
            onPilih={(v) => ubah("bahasa", v as IsianPersona["bahasa"])}
          />
        </div>
      </div>

      <label className="block">
        <span className="text-[12px] font-medium text-slate-600">Instruksi tambahan (opsional)</span>
        <textarea
          value={isian.instruksi ?? ""}
          onChange={(e) => ubah("instruksi", e.target.value)}
          maxLength={BATAS_INSTRUKSI}
          rows={3}
          placeholder="Mis. pakai istilah bidang kerja saya; kalau saya menyebut nama SOP, proyek, atau mata kuliah singkat, rapikan otomatis tanpa bertanya."
          className="mt-1 w-full rounded-md border border-slate-200 bg-slate-50/60 px-2.5 py-2 text-[14px] text-slate-800 placeholder:text-slate-400"
        />
        <span className="text-[11px] text-slate-500">
          {(isian.instruksi ?? "").length}/{BATAS_INSTRUKSI} karakter
        </span>
      </label>

      <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
        <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Contoh gaya balasan</p>
        <p className="mt-1 text-[12px] font-semibold text-slate-700">{hasil.namaAsisten}</p>
        <p className="text-slate-800">{contohBalasan(hasil)}</p>
      </div>

      <p className="text-[12px] text-slate-500">
        Berlaku di semua chat (Catat Kegiatan dan chat perbaikan Rencana SKP, Log Harian, Realisasi). Persona hanya
        mengubah cara asisten berbicara; isi log dan narasi realisasi tetap bahasa Indonesia baku sesuai aturan.
        Pilihan yang tidak diisi mengikuti bawaan.
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => simpan(isian)}
          disabled={status === "sibuk"}
          className="rounded-md bg-slate-900 px-3.5 py-1.5 font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {status === "sibuk" ? "Menyimpan…" : "Simpan persona"}
        </button>
        <button
          type="button"
          onClick={() => simpan(null)}
          disabled={status === "sibuk"}
          className="rounded-md border border-slate-200 px-3 py-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
        >
          Kembalikan ke bawaan
        </button>
        {status === "tersimpan" && <span className="text-emerald-700">Tersimpan.</span>}
        {!["diam", "sibuk", "tersimpan"].includes(status) && <span className="text-red-700">{status}</span>}
      </div>
    </div>
  );
}

function kosongkan(): IsianPersona {
  return { namaAsisten: null, sapaan: null, namaSapaan: null, nada: null, panjang: null, bahasa: null, instruksi: null };
}

function PilihanRadio(props: {
  nama: string;
  pilihan: Pilihan;
  nilai: string | null;
  bawaan: string;
  onPilih: (v: string) => void;
}) {
  const aktif = props.nilai ?? props.bawaan;
  return (
    <div role="radiogroup" aria-label={props.nama} className="mt-1 flex flex-wrap gap-1.5">
      {Object.entries(props.pilihan).map(([k, label]) => (
        <button
          key={k}
          type="button"
          role="radio"
          aria-checked={aktif === k}
          onClick={() => props.onPilih(k)}
          className={`rounded-full border px-2.5 py-1 text-[12px] transition-colors ${
            aktif === k ? "border-blue-500 bg-blue-50 text-blue-800" : "border-slate-200 text-slate-600 hover:bg-slate-50"
          }`}
        >
          {label}
          {k === props.bawaan && !props.nilai ? " (bawaan)" : ""}
        </button>
      ))}
    </div>
  );
}
