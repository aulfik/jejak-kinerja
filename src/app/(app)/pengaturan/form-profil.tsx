"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { inputClass } from "@/components/notion/ui";
import { usePenjagaPerubahan } from "@/components/penjaga-perubahan";
import {
  BATAS_PROFIL,
  KOLOM_PROFIL,
  LABEL_PORTAL,
  LABEL_PROFIL,
  PILIHAN_PORTAL_BAWAAN,
  type IsianProfilLengkap,
  type KolomProfil,
} from "@/lib/profil";
import type { JenisPortal } from "@/lib/portal";

const PETUNJUK: Partial<Record<KolomProfil, string>> = {
  nip: "Opsional · 18 digit, boleh dengan spasi.",
};

/** Ubah profil pegawai dan portal SKP bawaan. Kolom kosong disimpan sebagai belum diisi. */
export function FormProfil({ awal }: { awal: IsianProfilLengkap }) {
  const router = useRouter();
  const portalAwal: JenisPortal = awal.portal_bawaan === "bkn" ? "bkn" : "osdm";
  const [terakhirDisimpan, setTerakhirDisimpan] = useState<Record<KolomProfil, string>>(() =>
    Object.fromEntries(KOLOM_PROFIL.map((k) => [k, awal[k] ?? ""])) as Record<KolomProfil, string>,
  );
  const [isian, setIsian] = useState<Record<KolomProfil, string>>(() =>
    Object.fromEntries(KOLOM_PROFIL.map((k) => [k, awal[k] ?? ""])) as Record<KolomProfil, string>,
  );
  const [portalTersimpan, setPortalTersimpan] = useState<JenisPortal>(portalAwal);
  const [portalBawaan, setPortalBawaan] = useState<JenisPortal>(portalAwal);
  const [status, setStatus] = useState<"diam" | "sibuk" | "tersimpan">("diam");
  const [galat, setGalat] = useState<string | null>(null);

  const adaPerubahan =
    KOLOM_PROFIL.some((k) => isian[k] !== terakhirDisimpan[k]) || portalBawaan !== portalTersimpan;
  usePenjagaPerubahan({
    aktif: adaPerubahan,
    judul: "Profil belum disimpan",
    pesan: "Perubahan pada biodata profil pegawai Anda belum disimpan.",
  });

  function ubah(k: KolomProfil, v: string) {
    setIsian((s) => ({ ...s, [k]: v }));
    setStatus("diam");
    setGalat(null);
  }

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    setStatus("sibuk");
    setGalat(null);
    try {
      const res = await fetch("/api/pengguna/profil", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...isian, portal_bawaan: portalBawaan }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal menyimpan profil.");
      const baru = Object.fromEntries(KOLOM_PROFIL.map((k) => [k, json.profil?.[k] ?? ""])) as Record<KolomProfil, string>;
      const portalBaru: JenisPortal = json.profil?.portal_bawaan === "bkn" ? "bkn" : "osdm";
      setIsian(baru);
      setTerakhirDisimpan(baru);
      setPortalBawaan(portalBaru);
      setPortalTersimpan(portalBaru);
      setStatus("tersimpan");
      router.refresh();
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal menyimpan profil.");
      setStatus("diam");
    }
  }

  return (
    <form onSubmit={simpan} className="space-y-4 text-[13px]">
      <div className="grid gap-3 sm:grid-cols-2">
        {KOLOM_PROFIL.map((k) => (
          <label key={k} className={`block ${k === "nama" || k === "instansi" ? "sm:col-span-2" : ""}`}>
            <span className="text-[12px] font-medium text-slate-700">
              {LABEL_PROFIL[k]} <span className="font-normal text-slate-500">(opsional)</span>
            </span>
            <input
              name={k}
              value={isian[k]}
              onChange={(e) => ubah(k, e.target.value)}
              maxLength={BATAS_PROFIL[k]}
              inputMode={k === "nip" ? "numeric" : undefined}
              autoComplete={k === "nama" ? "name" : k === "jabatan" ? "organization-title" : k === "instansi" ? "organization" : "off"}
              className={inputClass}
            />
            {PETUNJUK[k] && <span className="mt-0.5 block text-[12px] text-slate-500">{PETUNJUK[k]}</span>}
          </label>
        ))}
        <label className="block sm:col-span-2">
          <span className="text-[12px] font-medium text-slate-700">Portal Bawaan</span>
          <select
            name="portal_bawaan"
            value={portalBawaan}
            onChange={(e) => {
              setPortalBawaan(e.target.value === "bkn" ? "bkn" : "osdm");
              setStatus("diam");
              setGalat(null);
            }}
            className={inputClass}
          >
            {PILIHAN_PORTAL_BAWAAN.map((p) => (
              <option key={p} value={p}>
                {LABEL_PORTAL[p]}
              </option>
            ))}
          </select>
          <span className="mt-0.5 block text-[12px] text-slate-500">
            Dipilih otomatis saat satu tahun memiliki lebih dari satu SKP aktif. Nilai bawaan adalah OSDM.
          </span>
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="submit"
          disabled={status === "sibuk"}
          className="rounded-md bg-slate-900 px-3.5 py-1.5 font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {status === "sibuk" ? "Menyimpan…" : "Simpan profil"}
        </button>
        <span role="status" className="text-emerald-700">
          {status === "tersimpan" ? "Profil tersimpan." : ""}
        </span>
        {galat && (
          <p role="alert" className="w-full text-red-700">
            {galat}
          </p>
        )}
      </div>
    </form>
  );
}
