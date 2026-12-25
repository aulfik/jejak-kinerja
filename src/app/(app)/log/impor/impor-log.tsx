"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, FileSpreadsheet, FileText, Upload } from "lucide-react";
import { Button, Callout, selectClass } from "@/components/notion/ui";
import { Progres } from "@/components/progres";
import { bacaResponSseAtauJson } from "@/lib/sse-klien";
import { KreditHabis } from "@/components/kredit-habis";
import { usePenjagaPerubahan } from "@/components/penjaga-perubahan";
import type { RhkPilihan } from "@/lib/petakan-log";
import {
  BATAS_BARIS_IMPOR,
  KOLOM_IMPOR,
  LABEL_KOLOM,
  adaDuplikat,
  barisKeMentah,
  buatTemplateCsvImpor,
  keEntri,
  siapSimpan,
  tebakPemetaan,
  uraiCsv,
  type EntriImpor,
  type KolomImpor,
  type MentahImpor,
  type Pemetaan,
} from "@/lib/impor-log";

type Baris = EntriImpor & { pilih: boolean; duplikat: boolean };
type Mode = "csv" | "pdf";

const TAHAP_PDF = ["Menyiapkan PDF", "Membaca teks", "Menyusun kegiatan"];
const URUTAN_TAHAP_PDF: Record<string, number> = {
  ekstrak: 1,
  kredit: 1,
  ai: 2,
  selesai: 2,
};
const WAJIB: KolomImpor[] = ["tanggal", "aktivitas"];

export function ImporLog({
  rhkPerTahun,
  waAdmin,
  telegramAdmin = null,
}: {
  rhkPerTahun: Record<number, RhkPilihan[]>;
  waAdmin: string | null;
  telegramAdmin?: string | null;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("csv");
  const [namaBerkas, setNamaBerkas] = useState<string | null>(null);
  const [tabel, setTabel] = useState<string[][] | null>(null);
  const [pemetaan, setPemetaan] = useState<Pemetaan | null>(null);
  const [baris, setBaris] = useState<Baris[] | null>(null);
  const [catatan, setCatatan] = useState<string | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [kreditHabis, setKreditHabis] = useState<string | null>(null);
  const [membacaPdf, setMembacaPdf] = useState(false);
  const [tahapPdf, setTahapPdf] = useState(0);
  const [progresPdfTeks, setProgresPdfTeks] = useState<string | null>(null);
  const abortPdfRef = useRef<AbortController | null>(null);
  const [menyimpan, setMenyimpan] = useState(false);
  const [hasil, setHasil] = useState<{ tersimpan: number; menunggu: number; ditolak: { indeks: number; galat: string }[] } | null>(null);

  usePenjagaPerubahan({
    aktif: membacaPdf || (Boolean(baris?.length) && !hasil),
    judul: membacaPdf ? "Pembacaan PDF masih berjalan" : "Pratinjau impor log belum disimpan",
    pesan: membacaPdf
      ? "AI masih membaca log dari berkas PDF Anda. Jika pindah halaman sekarang, hasilnya tidak akan tertampil."
      : "Daftar log hasil impor sudah siap di pratinjau namun belum disimpan ke akun Anda.",
  });

  const terpilih = useMemo(() => (baris ?? []).filter((b) => b.pilih), [baris]);
  const ringkas = useMemo(() => {
    const semua = baris ?? [];
    return {
      total: semua.length,
      siap: semua.filter((b) => siapSimpan(b, rhkPerTahun)).length,
      duplikat: semua.filter((b) => b.duplikat).length,
      menunggu: semua.filter((b) => b.tanggal && !rhkPerTahun[b.tahun ?? 0]?.length).length,
      bermasalah: semua.filter((b) => !siapSimpan(b, rhkPerTahun)).length,
    };
  }, [baris, rhkPerTahun]);

  const tahunTemplate = useMemo(() => {
    const daftarTahun = Object.keys(rhkPerTahun)
      .map(Number)
      .filter((t) => Number.isFinite(t) && (rhkPerTahun[t]?.length ?? 0) > 0)
      .sort((a, b) => b - a);
    return daftarTahun[0] ?? new Date().getFullYear();
  }, [rhkPerTahun]);

  function unduhTemplateCsv() {
    const isi = buatTemplateCsvImpor({
      tahun: tahunTemplate,
      rhk: rhkPerTahun[tahunTemplate],
    });
    const blob = new Blob([isi], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const tautan = document.createElement("a");
    tautan.href = url;
    tautan.download = `template-impor-log-${tahunTemplate}.csv`;
    document.body.appendChild(tautan);
    tautan.click();
    tautan.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function ulang() {
    setNamaBerkas(null);
    setTabel(null);
    setPemetaan(null);
    setBaris(null);
    setCatatan(null);
    setGalat(null);
    setKreditHabis(null);
    setHasil(null);
  }

  async function pratinjau(mentah: MentahImpor[]) {
    const entri = mentah.slice(0, BATAS_BARIS_IMPOR).map((m, i) => keEntri(m, i + 1, rhkPerTahun));
    const tanggal = entri.map((e) => e.tanggal).filter((t): t is string => !!t).sort();
    let ada: { tanggal: string; nama_aktivitas: string }[] = [];
    if (tanggal.length) {
      const res = await fetch(`/api/log/impor?mulai=${tanggal[0]}&akhir=${tanggal[tanggal.length - 1]}`);
      if (res.ok) ada = (await res.json()).logs ?? [];
    }
    // Duplikat juga di dalam berkas yang sama (baris berulang).
    const sudah: { tanggal: string; nama_aktivitas: string }[] = [];
    setBaris(
      entri.map((e) => {
        const duplikat = adaDuplikat(e, ada) || adaDuplikat(e, sudah);
        if (e.tanggal) sudah.push({ tanggal: e.tanggal, nama_aktivitas: e.namaAktivitas });
        return { ...e, duplikat, pilih: siapSimpan(e, rhkPerTahun) && !duplikat };
      }),
    );
  }

  function batalkanPdf() {
    abortPdfRef.current?.abort();
  }

  async function pilihBerkas(file: File | undefined) {
    ulang();
    if (!file) return;
    setNamaBerkas(file.name);
    if (mode === "csv") {
      if (file.size > 2 * 1024 * 1024) return setGalat("Berkas CSV maksimal 2 MB.");
      const t = uraiCsv(await file.text());
      if (t.length < 2) return setGalat("Berkas kosong atau hanya berisi judul kolom.");
      if (t.length - 1 > BATAS_BARIS_IMPOR)
        setCatatan(`Berkas berisi ${t.length - 1} baris; hanya ${BATAS_BARIS_IMPOR} baris pertama yang diimpor. Impor sisanya setelah ini.`);
      const p = tebakPemetaan(t[0]);
      setTabel(t);
      setPemetaan(p);
      if (WAJIB.every((k) => p[k] >= 0)) await pratinjau(t.slice(1).map((b) => barisKeMentah(b, p)));
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      return setGalat("Ukuran berkas PDF melebihi 4 MB. Kompres berkas PDF lebih dulu.");
    }
    setMembacaPdf(true);
    setTahapPdf(0);
    setProgresPdfTeks("Mengirim berkas PDF ke server…");
    const controller = new AbortController();
    abortPdfRef.current = controller;
    try {
      const form = new FormData();
      form.set("file", file);
      const res = await fetch("/api/log/impor/pdf", {
        method: "POST",
        headers: { Accept: "text/event-stream" },
        body: form,
        signal: controller.signal,
      });
      const hasilSse = await bacaResponSseAtauJson<{ galat?: string; kreditHabis?: boolean; entri?: MentahImpor[]; catatan?: string }>(
        res,
        (tahap, pesan) => {
          setProgresPdfTeks(pesan);
          if (tahap in URUTAN_TAHAP_PDF) {
            setTahapPdf(URUTAN_TAHAP_PDF[tahap]);
          }
        },
      );
      if (!hasilSse.ok) {
        if (hasilSse.dibatalkan) {
          setCatatan("Pembacaan PDF dibatalkan.");
          return;
        }
        if (hasilSse.status === 402 && hasilSse.kreditHabis) {
          return setKreditHabis(hasilSse.galat ?? "Kredit tidak cukup.");
        }
        throw new Error(hasilSse.galat ?? "PDF gagal dibaca.");
      }
      const j = hasilSse.data;
      if (!j.entri) throw new Error(j.galat ?? "PDF gagal dibaca.");
      setCatatan(j.catatan ?? null);
      if (!j.entri.length) return setGalat("Tidak ada kegiatan bertanggal yang ditemukan di PDF ini.");
      await pratinjau(j.entri);
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") {
        setCatatan("Pembacaan PDF dibatalkan.");
      } else {
        setGalat(e instanceof Error ? e.message : "PDF gagal dibaca.");
      }
    } finally {
      abortPdfRef.current = null;
      setMembacaPdf(false);
      setProgresPdfTeks(null);
      router.refresh();
    }
  }

  async function simpan() {
    if (!terpilih.length) return;
    setMenyimpan(true);
    setGalat(null);
    try {
      const res = await fetch("/api/log/impor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baris: terpilih.map((b) => ({
            tanggal: b.tanggal,
            rhkId: b.rhkId,
            namaAktivitas: b.namaAktivitas,
            deskripsi: b.deskripsi,
            kuantitas: b.kuantitas,
            satuan: b.satuan,
            dokumenPendukung: b.dokumenPendukung,
            linkBukti: b.linkBukti,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.galat ?? "Gagal menyimpan.");
      const ditolak = (json.ditolak as { indeks: number; galat: string }[]).map((d) => ({ ...d, indeks: terpilih[d.indeks]?.baris ?? d.indeks }));
      setHasil({ tersimpan: json.tersimpan, menunggu: json.menunggu, ditolak });
      setBaris(null);
      router.refresh();
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Gagal menyimpan.");
    } finally {
      setMenyimpan(false);
    }
  }

  const ubahBaris = (i: number, ubah: Partial<Baris>) =>
    setBaris((bs) =>
      bs!.map((b, k) => {
        if (k !== i) return b;
        const baru = { ...b, ...ubah };
        // Memilih RHK mencentang baris yang kini siap (kecuali duplikat); mengosongkannya membatalkan centang.
        if ("rhkId" in ubah) baru.pilih = siapSimpan(baru, rhkPerTahun) && !baru.duplikat;
        return baru;
      }),
    );

  if (hasil) {
    return (
      <div className="space-y-3">
        <Callout icon="✅" tone="green">
          <p className="font-medium">{hasil.tersimpan} log tersimpan.</p>
          {hasil.menunggu > 0 && (
            <p className="mt-0.5 text-slate-700">
              {hasil.menunggu} di antaranya menunggu RHK karena Rencana SKP tahunnya belum ada.
            </p>
          )}
          {hasil.ditolak.length > 0 && (
            <ul className="mt-1 list-disc pl-5 text-slate-700">
              {hasil.ditolak.map((d) => (
                <li key={d.indeks}>
                  Baris {d.indeks}: {d.galat}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-2 flex flex-wrap gap-x-4 text-[13px]">
            <Link href="/log?tw=semua" className="font-medium text-blue-700 hover:underline">
              Buka Log Harian →
            </Link>
            <button type="button" onClick={ulang} className="font-medium text-blue-700 hover:underline">
              Impor berkas lain
            </button>
          </div>
        </Callout>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Jenis berkas" className="flex flex-wrap gap-2">
        {(
          [
            ["csv", "CSV / Excel", FileSpreadsheet, "Tanpa AI, tanpa kredit"],
            ["pdf", "PDF e-Kinerja", FileText, "Dibaca AI, memakai kredit"],
          ] as const
        ).map(([m, label, Ikon, ket]) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => {
              setMode(m);
              ulang();
            }}
            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left ${mode === m ? "border-blue-600 bg-blue-50" : "border-slate-200 bg-white hover:bg-slate-50"}`}
          >
            <Ikon className="size-4 text-slate-700" aria-hidden />
            <span>
              <span className="block text-[13px] font-medium text-slate-900">{label}</span>
              <span className="block text-[12px] text-slate-600">{ket}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="rounded-lg border border-dashed border-slate-300 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex cursor-pointer flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-[13px] font-medium text-slate-800 hover:bg-slate-100">
              <Upload className="size-3.5" aria-hidden />
              Pilih berkas {mode === "csv" ? "CSV" : "PDF"}
            </span>
            <span className="text-[13px] text-slate-600">{namaBerkas ?? "Belum ada berkas"}</span>
            <input
              type="file"
              accept={mode === "csv" ? ".csv,text/csv" : "application/pdf"}
              className="sr-only"
              aria-label={`Berkas ${mode === "csv" ? "CSV" : "PDF"}`}
              disabled={membacaPdf || menyimpan}
              onChange={(e) => {
                pilihBerkas(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
          {mode === "csv" && (
            <button
              type="button"
              onClick={unduhTemplateCsv}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-[13px] font-medium text-slate-700 shadow-2xs transition-colors hover:bg-slate-50"
            >
              <Download className="size-3.5 text-slate-500" aria-hidden />
              <span>Unduh template CSV</span>
            </button>
          )}
        </div>
        <p className="mt-2 text-[12px] text-slate-600">
          {mode === "csv"
            ? "Gunakan Unduh template CSV untuk format 7 kolom standar (Tanggal, RHK, Aktivitas, Deskripsi, Kuantitas, Satuan, Bukti) lalu ganti baris contoh dengan data Anda. Kolom minimal: Tanggal dan Aktivitas; ekspor CSV dari halaman Log juga bisa langsung diimpor ulang."
            : "PDF cetakan log harian e-Kinerja atau rekap kegiatan (bukan hasil pindaian), maksimal 4 MB. Perkiraan ±30 kredit per berkas."}
        </p>
      </div>

      {membacaPdf && (
        <Progres
          judul="AI sedang membaca PDF"
          tahap={TAHAP_PDF}
          aktif={tahapPdf}
          keterangan={progresPdfTeks ?? "Bisa sampai 1–2 menit untuk PDF panjang."}
          onBatalkan={batalkanPdf}
        />
      )}
      {kreditHabis && <KreditHabis pesan={kreditHabis} waAdmin={waAdmin} telegramAdmin={telegramAdmin} />}
      {galat && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-900">
          {galat}
        </p>
      )}
      {catatan && <p className="text-[13px] text-slate-700">{catatan}</p>}

      {tabel && pemetaan && (
        <fieldset className="rounded-lg border border-slate-200 bg-white p-4">
          <legend className="px-1 text-[13px] font-semibold text-slate-800">Cocokkan kolom</legend>
          <div className="grid gap-3 sm:grid-cols-4">
            {KOLOM_IMPOR.map((k) => (
              <label key={k} className="text-[12px] font-medium text-slate-700">
                {LABEL_KOLOM[k]}
                {WAJIB.includes(k) && " *"}
                <select
                  value={pemetaan[k]}
                  onChange={(e) => setPemetaan({ ...pemetaan, [k]: Number(e.target.value) })}
                  className={`${selectClass} mt-1`}
                >
                  <option value={-1}>(tidak ada)</option>
                  {tabel[0].map((j, i) => (
                    <option key={i} value={i}>
                      {j || `Kolom ${i + 1}`}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="blue"
              size="sm"
              className="h-8 text-[13px]"
              disabled={!WAJIB.every((k) => pemetaan[k] >= 0)}
              onClick={() => pratinjau(tabel.slice(1).map((b) => barisKeMentah(b, pemetaan)))}
            >
              {baris ? "Perbarui pratinjau" : "Tampilkan pratinjau"}
            </Button>
            {!WAJIB.every((k) => pemetaan[k] >= 0) && (
              <span className="text-[12px] text-slate-700">Pilih kolom Tanggal dan Aktivitas.</span>
            )}
          </div>
        </fieldset>
      )}

      {baris && (
        <section aria-labelledby="judul-pratinjau" className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="judul-pratinjau" className="mr-auto text-[15px] font-semibold text-slate-800">
              Pratinjau
            </h2>
            <Button
              type="button"
              variant="blue"
              size="sm"
              className="h-8 text-[13px]"
              onClick={simpan}
              disabled={!terpilih.length || menyimpan}
            >
              {menyimpan ? "Menyimpan…" : `Simpan ${terpilih.length} log`}
            </Button>
          </div>
          <p className="text-[13px] text-slate-700" aria-live="polite">
            {ringkas.total} baris: {ringkas.siap} siap
            {ringkas.duplikat ? `, ${ringkas.duplikat} kemungkinan duplikat (tidak dicentang)` : ""}
            {ringkas.bermasalah ? `, ${ringkas.bermasalah} perlu diperbaiki` : ""}
            {ringkas.menunggu ? `, ${ringkas.menunggu} akan menunggu RHK` : ""}.
          </p>
          {menyimpan && <Progres judul="Menyimpan log" tahap={["Mengirim", "Menyimpan"]} aktif={1} />}
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full min-w-[720px] text-left text-[13px]">
              <thead className="border-b border-slate-200 bg-slate-50 text-[12px] text-slate-700">
                <tr>
                  <th className="w-10 px-3 py-2">
                    <input
                      type="checkbox"
                      aria-label="Pilih semua baris yang siap"
                      checked={terpilih.length > 0 && terpilih.length === ringkas.siap}
                      onChange={(e) =>
                        setBaris((bs) => bs!.map((b) => ({ ...b, pilih: e.target.checked && siapSimpan(b, rhkPerTahun) })))
                      }
                    />
                  </th>
                  <th className="px-2 py-2">Tanggal</th>
                  <th className="px-2 py-2">Aktivitas</th>
                  <th className="px-2 py-2">Jumlah</th>
                  <th className="px-2 py-2">RHK</th>
                  <th className="px-2 py-2">Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {baris.map((b, i) => {
                  const daftar = b.tahun ? rhkPerTahun[b.tahun] : undefined;
                  const siap = siapSimpan(b, rhkPerTahun);
                  return (
                    <tr key={i} className={b.pilih ? "" : "bg-slate-50/60"}>
                      <td className="px-3 py-2 align-top">
                        <input
                          type="checkbox"
                          aria-label={`Impor baris ${b.baris}: ${b.namaAktivitas || "tanpa aktivitas"}`}
                          checked={b.pilih}
                          disabled={!siap}
                          onChange={(e) => ubahBaris(i, { pilih: e.target.checked })}
                        />
                      </td>
                      <td className="whitespace-nowrap px-2 py-2 align-top tabular-nums text-slate-800">{b.tanggal ?? "—"}</td>
                      <td className="px-2 py-2 align-top">
                        <span className="block font-medium text-slate-800">{b.namaAktivitas || "—"}</span>
                        {b.deskripsi !== b.namaAktivitas && <span className="line-clamp-2 block text-[12px] text-slate-600">{b.deskripsi}</span>}
                      </td>
                      <td className="whitespace-nowrap px-2 py-2 align-top text-slate-700">
                        {b.kuantitas ?? "—"} {b.satuan ?? ""}
                      </td>
                      <td className="px-2 py-2 align-top">
                        {b.libur ? (
                          <span className="text-slate-600">Hari libur</span>
                        ) : daftar?.length ? (
                          <select
                            value={b.rhkId ?? ""}
                            onChange={(e) => ubahBaris(i, { rhkId: e.target.value || null, asalRhk: null })}
                            aria-label={`RHK baris ${b.baris}`}
                            className={`${selectClass} w-44`}
                          >
                            <option value="">Pilih RHK…</option>
                            {daftar.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.code} · {r.short_title || r.title}
                              </option>
                            ))}
                          </select>
                        ) : b.tanggal ? (
                          <span className="text-slate-600">Menunggu RHK {b.tahun}</span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-2 py-2 align-top text-[12px]">
                        {b.duplikat && <span className="block text-amber-800">Kemungkinan sudah tercatat</span>}
                        {b.asalRhk === "tebakan" && <span className="block text-slate-600">RHK ditebak dari kata, periksa</span>}
                        {b.libur && <span className="block text-slate-600">Tidak diimpor</span>}
                        {b.masalah.map((m) => (
                          <span key={m} className="block text-red-700">
                            {m}
                          </span>
                        ))}
                        {!b.libur && !b.masalah.length && daftar?.length && !b.rhkId ? (
                          <span className="block text-red-700">Pilih RHK</span>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
