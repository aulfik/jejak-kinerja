"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Bookmark, Check, Pencil, RotateCcw, Trash2, X } from "lucide-react";
import type { DrafRencana } from "@/lib/ai/impor";
import {
  ambilIsianMetadata,
  bacaDrafImporLokal,
  hapusDrafImporLokal,
  kunciDrafImpor,
  ringkasWaktuDraf,
  simpanDrafImporLokal,
  terapkanMetadataDraf,
  type DrafImporTersimpan,
  type IsianMetadataDraf,
} from "@/lib/draf-impor";
import { COOKIE_RENCANA, COOKIE_TAHUN } from "@/lib/tata-letak";
import { catat } from "@/lib/analitik";
import { PanelChat, type RiwayatChat } from "@/components/panel-chat";
import { Progres } from "@/components/progres";
import { bacaResponSseAtauJson } from "@/lib/sse-klien";
import { usePenjagaPerubahan } from "@/components/penjaga-perubahan";
import { useToast } from "@/components/toast";

const TAHAP_BACA = ["Menyiapkan dokumen", "Membaca teks", "Menyusun RHK", "Memeriksa hasil"];
const URUTAN_TAHAP_IMPOR: Record<string, number> = {
  ekstrak: 1,
  kredit: 1,
  ai: 2,
  lengkapi: 2,
  selesai: 3,
};

type Mode = "pdf" | "teks";

const ACARA_DRAF_IMPOR = "jk-draf-impor-ubah";
let cacheKunciDraf: string | undefined;
let cacheMentahDraf: string | null | undefined;
let cacheDrafObj: DrafImporTersimpan | null = null;

function subscribeDrafLokal(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(ACARA_DRAF_IMPOR, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(ACARA_DRAF_IMPOR, cb);
  };
}

function snapshotDrafLokal(userId: string | null): DrafImporTersimpan | null {
  if (typeof window === "undefined") return null;
  const kunci = kunciDrafImpor(userId);
  try {
    const mentah = window.localStorage.getItem(kunci);
    if (kunci === cacheKunciDraf && mentah === cacheMentahDraf) return cacheDrafObj;
    cacheKunciDraf = kunci;
    cacheMentahDraf = mentah;
    cacheDrafObj = bacaDrafImporLokal(userId);
    return cacheDrafObj;
  } catch {
    return null;
  }
}

function beritahuDrafBerubah() {
  cacheMentahDraf = undefined;
  window.dispatchEvent(new Event(ACARA_DRAF_IMPOR));
}

export function FormImpor({ userId = null }: { userId?: string | null }) {
  const [mode, setMode] = useState<Mode>("pdf");
  const [file, setFile] = useState<File | null>(null);
  const [teks, setTeks] = useState("");
  const [sibuk, setSibuk] = useState<"membaca" | "menyimpan" | null>(null);
  const [tahapBaca, setTahapBaca] = useState(0);
  const [progresTeks, setProgresTeks] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [draf, setDraf] = useState<DrafRencana | null>(null);
  const [sumber, setSumber] = useState<string | null>(null);
  const [modeSimpan, setModeSimpan] = useState<"revisi" | "skp_baru">("revisi");
  const drafLokal = useSyncExternalStore(
    subscribeDrafLokal,
    () => snapshotDrafLokal(userId),
    () => null,
  );
  const [belumDisimpanDraf, setBelumDisimpanDraf] = useState(false);
  const [sedangSuntingMetadata, setSedangSuntingMetadata] = useState(false);
  const [statusDraf, setStatusDraf] = useState<string | null>(null);
  const { tampilToast } = useToast();

  const simpanSebagaiDraf = (): boolean => {
    if (!draf) return false;
    const hasil = simpanDrafImporLokal(userId, draf, sumber);
    if (!hasil.ok) {
      setGalat(hasil.galat);
      return false;
    }
    beritahuDrafBerubah();
    setBelumDisimpanDraf(false);
    setStatusDraf(`Draf tersimpan (${ringkasWaktuDraf(hasil.tersimpan.disimpanPada)})`);
    setGalat(null);
    tampilToast("Draf Rencana SKP tersimpan di perangkat ini.");
    return true;
  };

  const { bebaskanNavigasi } = usePenjagaPerubahan({
    aktif: sibuk === "membaca" || sedangSuntingMetadata || (Boolean(draf) && belumDisimpanDraf),
    judul:
      sibuk === "membaca"
        ? "Pembacaan dokumen masih berjalan"
        : "Rencana SKP belum disimpan & disetujui",
    pesan:
      sibuk === "membaca"
        ? "AI sedang membaca dokumen Rencana SKP Anda. Jika meninggalkan halaman sekarang, hasilnya tidak akan tertampil."
        : sedangSuntingMetadata
          ? "Anda sedang menyunting data pada kartu Periksa hasil bacaan dan belum menyetujui Rencana SKP ini."
          : "Hasil bacaan Rencana SKP ini belum disetujui. Simpan sebagai draf agar bisa dilanjutkan nanti tanpa membaca ulang dengan AI.",
    onSimpanDraf: draf && !sedangSuntingMetadata ? simpanSebagaiDraf : undefined,
    labelSimpanDraf: "Simpan sebagai draf",
    labelTetap: "Lanjutkan memeriksa",
    labelTinggalkan: "Tinggalkan tanpa menyimpan",
  });

  function batalkanBaca() {
    abortRef.current?.abort();
  }

  async function baca(e: React.FormEvent) {
    e.preventDefault();
    setGalat(null);
    setStatusDraf(null);
    setSibuk("membaca");
    setTahapBaca(0);
    setProgresTeks("Mengirim dokumen ke server…");
    const controller = new AbortController();
    abortRef.current = controller;
    const form = new FormData();
    if (mode === "pdf" && file) form.set("file", file);
    if (mode === "teks") form.set("teks", teks);
    try {
      const res = await fetch("/api/impor", {
        method: "POST",
        headers: { Accept: "text/event-stream" },
        body: form,
        signal: controller.signal,
      });
      const hasil = await bacaResponSseAtauJson<{ galat?: string; draf?: DrafRencana; sumber?: string | null }>(
        res,
        (tahap, pesan) => {
          setProgresTeks(pesan);
          if (tahap in URUTAN_TAHAP_IMPOR) {
            setTahapBaca(URUTAN_TAHAP_IMPOR[tahap]);
          }
        },
      );
      if (!hasil.ok) {
        if (hasil.dibatalkan) {
          tampilToast("Pembacaan Rencana SKP dibatalkan.");
          return;
        }
        throw new Error(hasil.galat || "Gagal membaca dokumen.");
      }
      const json = hasil.data;
      if (!json.draf) throw new Error(json.galat ?? "Gagal membaca dokumen.");
      if (!json.draf.dokumenDikenali) {
        throw new Error("Dokumen ini sepertinya bukan Rencana SKP. Periksa kembali file atau teksnya.");
      }
      setDraf(json.draf);
      setSumber(json.sumber ?? null);
      setBelumDisimpanDraf(true);
      setSedangSuntingMetadata(false);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        tampilToast("Pembacaan Rencana SKP dibatalkan.");
      } else {
        setGalat(err instanceof Error ? err.message : "Gagal membaca dokumen.");
      }
    } finally {
      abortRef.current = null;
      setSibuk(null);
      setProgresTeks(null);
    }
  }

  async function simpan() {
    if (!draf) return;
    if (sedangSuntingMetadata) {
      setGalat("Simpan atau batalkan suntingan pada kartu Periksa hasil bacaan terlebih dahulu.");
      return;
    }
    setGalat(null);
    setSibuk("menyimpan");
    try {
      const res = await fetch("/api/impor/simpan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draf, modeSimpan }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.galat ?? "Gagal menyimpan.");
      catat("rencana_skp_diimpor", {
        jumlah_rhk: draf.rhk.length,
        tahun: draf.tahun ?? undefined,
      });
      hapusDrafImporLokal(userId);
      beritahuDrafBerubah();
      setBelumDisimpanDraf(false);
      bebaskanNavigasi();
      // Buka tahun & ID Rencana SKP yang baru disimpan (mis. 2027 atau SKP mutasi BKN).
      if (draf.tahun) document.cookie = `${COOKIE_TAHUN}=${draf.tahun}; path=/; max-age=31536000; samesite=lax`;
      if (typeof json.id === "string" && json.id) {
        document.cookie = `${COOKIE_RENCANA}=${json.id}; path=/; max-age=31536000; samesite=lax`;
      }
      // Navigasi penuh: cookie tahun berubah sehingga kerangka aplikasi (sidebar, tahun) ikut dimuat ulang.
      // router.push (+ refresh) kadang dibatalkan di build produksi dan tombol macet di "Menyimpan…".
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- Cookie tahun berubah; muat ulang penuh dibutuhkan agar kerangka aplikasi memuat tahun baru.
      window.location.assign("/rencana");
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal menyimpan.");
      setSibuk(null);
    }
  }

  if (draf) {
    return (
      <PeriksaDraf
        draf={draf}
        sumber={sumber}
        onUbah={(d) => {
          setDraf(d);
          setBelumDisimpanDraf(true);
          setStatusDraf(null);
        }}
        onSimpan={simpan}
        onSimpanDraf={() => {
          simpanSebagaiDraf();
        }}
        onUlangi={() => {
          setDraf(null);
          setSumber(null);
          setSedangSuntingMetadata(false);
          setBelumDisimpanDraf(false);
          setStatusDraf(null);
          setGalat(null);
        }}
        onStatusSuntingMetadata={setSedangSuntingMetadata}
        modeSimpan={modeSimpan}
        onUbahModeSimpan={setModeSimpan}
        menyimpan={sibuk === "menyimpan"}
        galat={galat}
        statusDraf={statusDraf}
        adaPerubahanBelumDraf={belumDisimpanDraf}
      />
    );
  }

  const siap = mode === "pdf" ? !!file : teks.trim().length >= 40;

  return (
    <div className="space-y-4">
      {drafLokal && (
        <div
          role="region"
          aria-label="Pemulihan draf Rencana SKP"
          className="flex flex-col gap-3 rounded-xl border border-blue-200 bg-blue-50/70 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="min-w-0 space-y-0.5 text-sm">
            <p className="font-semibold text-slate-900">Ada draf Rencana SKP yang belum disetujui</p>
            <p className="text-[13px] text-slate-600">
              Disimpan {ringkasWaktuDraf(drafLokal.disimpanPada)} · {drafLokal.draf.rhk.length} RHK
              {drafLokal.draf.tahun ? ` · Tahun ${drafLokal.draf.tahun}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setDraf(drafLokal.draf);
                setSumber(drafLokal.sumber);
                setBelumDisimpanDraf(false);
                setSedangSuntingMetadata(false);
                setStatusDraf(`Draf dipulihkan (${ringkasWaktuDraf(drafLokal.disimpanPada)})`);
                setGalat(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-[13px] font-medium text-white hover:bg-blue-700"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span>Lanjutkan periksa</span>
            </button>
            <button
              type="button"
              onClick={() => {
                hapusDrafImporLokal(userId);
                beritahuDrafBerubah();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] font-medium text-slate-700 hover:bg-slate-50"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              <span>Hapus draf</span>
            </button>
          </div>
        </div>
      )}

      <form onSubmit={baca} className="space-y-4 rounded-xl border border-stone-200 bg-white p-5">
        <div role="tablist" className="inline-flex rounded-lg bg-stone-100 p-1 text-sm">
          {(["pdf", "teks"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={`rounded-md px-4 py-2 ${mode === m ? "bg-white font-medium shadow-sm" : "text-stone-600"}`}
            >
              {m === "pdf" ? "Unggah PDF" : "Tempel teks"}
            </button>
          ))}
        </div>

        {mode === "pdf" ? (
          <div className="space-y-2">
            <label className="block text-sm font-medium" htmlFor="file">
              File PDF Rencana SKP (maksimal 4 MB)
            </label>
            <input
              id="file"
              type="file"
              accept="application/pdf"
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                if (f && f.size > 4 * 1024 * 1024) {
                  setGalat("Ukuran berkas PDF melebihi 4 MB. Kompres berkas PDF lebih dulu atau gunakan pilihan Tempel teks.");
                  setFile(null);
                  e.target.value = "";
                  return;
                }
                setGalat(null);
                setFile(f);
              }}
              className="block w-full text-sm file:mr-4 file:rounded-lg file:border-0 file:bg-teal-50 file:px-4 file:py-2 file:font-medium file:text-teal-800"
            />
            <p className="text-sm text-stone-500">
              Di e-SKP: buka Rencana SKP yang sudah disetujui, lalu pilih cetak atau unduh PDF.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            <label className="block text-sm font-medium" htmlFor="teks">
              Teks Rencana SKP
            </label>
            <textarea
              id="teks"
              rows={12}
              value={teks}
              onChange={(e) => setTeks(e.target.value)}
              placeholder="Buka halaman Rencana SKP di e-SKP, blok semua isinya (Ctrl+A), salin (Ctrl+C), lalu tempel di sini. Sebagian saja juga boleh; sisanya bisa dilengkapi lewat chat setelah dibaca."
              className="w-full rounded-lg border border-stone-300 p-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
            />
          </div>
        )}

        <button
          type="submit"
          disabled={!siap || sibuk !== null}
          className="rounded-lg bg-teal-700 px-5 py-3 font-medium text-white hover:bg-teal-800 disabled:opacity-60"
        >
          {sibuk === "membaca" ? "AI sedang membaca dokumen…" : "Baca Rencana SKP"}
        </button>
        <p className="text-xs leading-relaxed text-stone-600">
          Teks Rencana SKP dikirim ke penyedia AI untuk mengekstrak daftar RHK. Pola angka NIP 18 digit diredaksi otomatis sebelum dikirim; NIP dapat diisi sendiri di hasil bacaan atau Pengaturan → Profil.{" "}
          <Link href="/privasi" className="underline hover:text-stone-900">
            Kebijakan Privasi
          </Link>
          .
        </p>
        {sibuk === "membaca" && (
          <Progres
            judul="AI sedang membaca Rencana SKP"
            tahap={TAHAP_BACA}
            aktif={tahapBaca}
            keterangan={progresTeks ?? "Biasanya 1–2 menit. Jangan tutup halaman ini."}
            onBatalkan={batalkanBaca}
          />
        )}
        {galat && <PesanGalat pesan={galat} />}
      </form>
    </div>
  );
}

function PesanGalat({ pesan }: { pesan: string }) {
  return (
    <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-900">
      {pesan}
    </p>
  );
}

function PeriksaDraf(props: {
  draf: DrafRencana;
  sumber: string | null;
  onUbah: (d: DrafRencana) => void;
  onSimpan: () => void;
  onSimpanDraf: () => void;
  onUlangi: () => void;
  onStatusSuntingMetadata: (sunting: boolean) => void;
  modeSimpan: "revisi" | "skp_baru";
  onUbahModeSimpan: (mode: "revisi" | "skp_baru") => void;
  menyimpan: boolean;
  galat: string | null;
  statusDraf: string | null;
  adaPerubahanBelumDraf: boolean;
}) {
  const { draf } = props;
  const utama = draf.rhk.filter((r) => r.jenis === "Utama").length;
  const tambahan = draf.rhk.length - utama;
  const hitunganCocok =
    utama === draf.hitungan.rhkUtamaDiDokumen && tambahan === draf.hitungan.rhkTambahanDiDokumen;

  const [suntingMeta, setSuntingMeta] = useState(false);
  const [isianMeta, setIsianMeta] = useState<IsianMetadataDraf>(() => ambilIsianMetadata(draf));
  const [galatMeta, setGalatMeta] = useState<string | null>(null);
  const [infoMeta, setInfoMeta] = useState<string | null>(null);
  const { tampilToast } = useToast();

  const bukaSuntingMeta = () => {
    setIsianMeta(ambilIsianMetadata(draf));
    setGalatMeta(null);
    setInfoMeta(null);
    setSuntingMeta(true);
    props.onStatusSuntingMetadata(true);
  };

  const batalSuntingMeta = () => {
    setGalatMeta(null);
    setSuntingMeta(false);
    props.onStatusSuntingMetadata(false);
  };

  const simpanMeta = (e: React.FormEvent) => {
    e.preventDefault();
    const hasil = terapkanMetadataDraf(draf, isianMeta);
    if (!hasil.ok) {
      setGalatMeta(hasil.galat);
      return;
    }
    props.onUbah(hasil.draf);
    setGalatMeta(null);
    setSuntingMeta(false);
    props.onStatusSuntingMetadata(false);
    setInfoMeta("Perubahan hasil bacaan diterapkan ke pratinjau.");
    tampilToast("Perubahan hasil bacaan diterapkan.");
  };

  function ubahRhk(i: number, kolom: "shortTitle" | "defaultSatuan", nilai: string) {
    const rhk = draf.rhk.map((r, j) => (j === i ? { ...r, [kolom]: nilai } : r));
    props.onUbah({ ...draf, rhk });
  }

  const peringatanUmum = draf.peringatan.filter((p) => !p.rhkCode);
  const [disorot, setDisorot] = useState<Set<string>>(new Set());

  async function kirimChat(pesan: string, riwayat: RiwayatChat[]) {
    const res = await fetch("/api/rencana/revisi", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ draf, sumber: props.sumber, pesan, riwayat }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.galat ?? "Gagal memperbaiki draf.");
    props.onUbah(json.draf);
    setSuntingMeta(false);
    props.onStatusSuntingMetadata(false);
    setDisorot(new Set([...json.ditambah, ...json.diganti]));
    const ringkas = [
      json.ditambah.length ? `ditambah ${json.ditambah.join(", ")}` : "",
      json.diganti.length ? `diubah ${json.diganti.join(", ")}` : "",
      json.dihapus.length ? `dihapus ${json.dihapus.join(", ")}` : "",
    ].filter(Boolean);
    return {
      balasan: json.balasan,
      tambahan: ringkas.length ? (
        <p className="text-[12px] text-emerald-800">Draf diperbarui: {ringkas.join("; ")}.</p>
      ) : undefined,
    };
  }

  const perluChat = !hitunganCocok || !draf.tahun || draf.rhk.length === 0;
  const adaTidakTerbaca =
    !draf.pegawai.nama ||
    !draf.pegawai.nip ||
    !draf.pegawai.jabatan ||
    !draf.pegawai.unitKerja ||
    !draf.pejabatPenilai.nama ||
    !draf.tahun ||
    !draf.periode;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-stone-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-semibold text-slate-900">Periksa hasil bacaan</h2>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  draf.portal === "bkn"
                    ? "bg-blue-50 text-blue-700"
                    : "bg-slate-100 text-slate-700"
                }`}
              >
                {draf.portal === "bkn" ? "e-Kinerja BKN" : "OSDM"}
              </span>
              {draf.portal === "bkn" && (
                <Link
                  href="/bantuan/22-panduan-ekinerja-bkn"
                  className="text-[11px] font-medium text-blue-700 hover:underline"
                >
                  Panduan e-Kinerja BKN
                </Link>
              )}
            </div>
            {!suntingMeta && adaTidakTerbaca && (
              <p className="mt-0.5 text-xs text-stone-500">
                Ada kolom yang belum terbaca. Tekan <strong>Sunting</strong> untuk melengkapinya sebelum menyetujui.
              </p>
            )}
          </div>
          {!suntingMeta && (
            <button
              type="button"
              onClick={bukaSuntingMeta}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-stone-50"
            >
              <Pencil className="size-3.5" aria-hidden="true" />
              <span>Sunting</span>
            </button>
          )}
        </div>

        {suntingMeta ? (
          <form onSubmit={simpanMeta} className="jk-fade-in mt-4 space-y-4">
            <div className="grid gap-3 text-sm sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-stone-600">Nama pegawai</span>
                <input
                  value={isianMeta.nama}
                  maxLength={150}
                  onChange={(e) => setIsianMeta((s) => ({ ...s, nama: e.target.value }))}
                  placeholder="Nama lengkap dengan gelar"
                  className="w-full rounded-md border border-stone-300 px-3 py-2 text-stone-900"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-stone-600">NIP</span>
                <input
                  value={isianMeta.nip}
                  maxLength={30}
                  inputMode="numeric"
                  onChange={(e) => setIsianMeta((s) => ({ ...s, nip: e.target.value }))}
                  placeholder="18 digit (opsional)"
                  className="w-full rounded-md border border-stone-300 px-3 py-2 text-stone-900"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-stone-600">Jabatan</span>
                <input
                  value={isianMeta.jabatan}
                  maxLength={150}
                  onChange={(e) => setIsianMeta((s) => ({ ...s, jabatan: e.target.value }))}
                  placeholder="mis. Lektor / Asisten Ahli"
                  className="w-full rounded-md border border-stone-300 px-3 py-2 text-stone-900"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-stone-600">Unit kerja</span>
                <input
                  value={isianMeta.unitKerja}
                  maxLength={200}
                  onChange={(e) => setIsianMeta((s) => ({ ...s, unitKerja: e.target.value }))}
                  placeholder="mis. Program Studi / Fakultas"
                  className="w-full rounded-md border border-stone-300 px-3 py-2 text-stone-900"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-stone-600">Pejabat penilai</span>
                <input
                  value={isianMeta.pejabatPenilai}
                  maxLength={150}
                  onChange={(e) => setIsianMeta((s) => ({ ...s, pejabatPenilai: e.target.value }))}
                  placeholder="Nama pejabat penilai"
                  className="w-full rounded-md border border-stone-300 px-3 py-2 text-stone-900"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-stone-600">Tahun</span>
                <input
                  type="number"
                  min={2020}
                  max={2100}
                  value={isianMeta.tahun}
                  onChange={(e) => setIsianMeta((s) => ({ ...s, tahun: e.target.value }))}
                  placeholder={String(new Date().getFullYear())}
                  className="w-full rounded-md border border-stone-300 px-3 py-2 text-stone-900"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-stone-600">Periode</span>
                <input
                  value={isianMeta.periode}
                  maxLength={150}
                  onChange={(e) => setIsianMeta((s) => ({ ...s, periode: e.target.value }))}
                  placeholder="mis. 1 Januari s.d. 31 Desember 2026"
                  className="w-full rounded-md border border-stone-300 px-3 py-2 text-stone-900"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-stone-600">Evaluasi</span>
                <select
                  value={isianMeta.periodeEvaluasi}
                  onChange={(e) =>
                    setIsianMeta((s) => ({
                      ...s,
                      periodeEvaluasi: e.target.value as "" | "bulanan" | "triwulanan",
                    }))
                  }
                  className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-stone-900"
                >
                  <option value="">Belum diketahui</option>
                  <option value="triwulanan">Triwulanan</option>
                  <option value="bulanan">Bulanan</option>
                </select>
              </label>
            </div>

            {galatMeta && <PesanGalat pesan={galatMeta} />}

            <div className="flex flex-wrap items-center gap-2 border-t border-stone-100 pt-3">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                <Check className="size-4" aria-hidden="true" />
                <span>Simpan</span>
              </button>
              <button
                type="button"
                onClick={batalSuntingMeta}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-stone-50"
              >
                <X className="size-4" aria-hidden="true" />
                <span>Batal</span>
              </button>
              <span className="text-xs text-stone-500">
                Menyimpan perubahan ke pratinjau; tekan <strong>Sudah benar, simpan</strong> di bawah untuk menyetujui Rencana SKP.
              </span>
            </div>
          </form>
        ) : (
          <>
            <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              <Baris label="Nama" nilai={draf.pegawai.nama} />
              <Baris label="NIP" nilai={draf.pegawai.nip} />
              <Baris label="Jabatan" nilai={draf.pegawai.jabatan} />
              <Baris label="Unit kerja" nilai={draf.pegawai.unitKerja} />
              <Baris label="Pejabat penilai" nilai={draf.pejabatPenilai.nama} />
              <Baris label="Tahun" nilai={draf.tahun ? String(draf.tahun) : null} />
              <Baris label="Periode" nilai={draf.periode} />
              <Baris
                label="Evaluasi"
                nilai={
                  draf.periodeEvaluasi === "triwulanan"
                    ? "Triwulanan"
                    : draf.periodeEvaluasi === "bulanan"
                      ? "Bulanan"
                      : "belum diketahui"
                }
              />
              <Baris
                label="Jumlah RHK"
                nilai={`${utama} Utama, ${tambahan} Tambahan${hitunganCocok ? "" : " (berbeda dengan penomoran dokumen)"}`}
              />
            </dl>
            {infoMeta && (
              <p role="status" className="mt-3 flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <Check className="size-3.5" aria-hidden="true" />
                <span>{infoMeta}</span>
              </p>
            )}
            {!draf.tahun && (
              <label className="mt-3 flex flex-wrap items-center gap-2 text-sm text-red-800">
                <span>Tahun tidak terbaca dari dokumen. Isi tahunnya:</span>
                <input
                  type="number"
                  min={2020}
                  max={2100}
                  placeholder={String(new Date().getFullYear())}
                  onChange={(e) => {
                    const t = Number(e.target.value);
                    if (t >= 2020 && t <= 2100) props.onUbah({ ...draf, tahun: t });
                  }}
                  className="w-28 rounded-md border border-stone-300 px-2 py-1 text-stone-900"
                />
              </label>
            )}
          </>
        )}
      </div>

      {(peringatanUmum.length > 0 || !hitunganCocok) && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
          <p className="font-medium">Perlu Anda cek</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {!hitunganCocok && (
              <li>
                Dokumen menomori {draf.hitungan.rhkUtamaDiDokumen} RHK Utama dan{" "}
                {draf.hitungan.rhkTambahanDiDokumen} RHK Tambahan, tetapi yang terbaca {utama} dan{" "}
                {tambahan}. Minta AI melengkapinya di kolom chat di bawah, atau ketik sendiri isi RHK yang kurang.
              </li>
            )}
            {peringatanUmum.map((p, i) => (
              <li key={i}>{p.pesan}</li>
            ))}
          </ul>
        </div>
      )}

      <PanelChat
        judul="Perbaiki atau lengkapi lewat chat"
        keterangan="Tulis apa yang kurang atau salah. AI memperbarui draf di bawah; Anda tetap memeriksa sebelum menyimpan."
        placeholder="Mis. lengkapi RHK yang belum ada, atau: RHK 5 judulnya Publikasi bereputasi internasional, indikatornya…"
        contoh={[
          ...(hitunganCocok ? [] : ["Lengkapi RHK yang belum tersusun dari dokumen"]),
          ...(draf.tahun ? [] : [`Tahun Rencana SKP ini ${new Date().getFullYear()}`]),
          "Periode evaluasinya triwulanan",
        ]}
        sibukTeks="AI sedang memperbarui draf… (bisa sampai 1 menit)"
        terbukaAwal={perluChat}
        onKirim={kirimChat}
      />

      <ol className="space-y-3">
        {draf.rhk.map((r, i) => {
          const catatan = draf.peringatan.filter((p) => p.rhkCode === r.code);
          return (
            <li
              key={`${r.code}-${i}`}
              className={`rounded-xl border bg-white p-5 ${disorot.has(r.code) ? "border-emerald-400 ring-2 ring-emerald-100" : "border-stone-200"}`}
            >
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="rounded bg-stone-100 px-2 py-0.5 font-mono text-sm">{r.code}</span>
                <span className="text-sm text-stone-500">{r.jenis}</span>
              </div>
              <p className="mt-2 text-sm text-stone-700">{r.title}</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_12rem]">
                <label className="text-sm">
                  <span className="text-stone-500">Judul pendek</span>
                  <input
                    value={r.shortTitle}
                    maxLength={60}
                    onChange={(e) => ubahRhk(i, "shortTitle", e.target.value)}
                    className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2"
                  />
                </label>
                <label className="text-sm">
                  <span className="text-stone-500">Satuan bawaan</span>
                  <input
                    value={r.defaultSatuan}
                    onChange={(e) => ubahRhk(i, "defaultSatuan", e.target.value)}
                    className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2"
                  />
                </label>
              </div>
              <ul className="mt-3 space-y-1 text-sm text-stone-700">
                {r.indikator.map((ind, j) => (
                  <li key={j} className="flex gap-2">
                    <span className="text-stone-400">•</span>
                    <span>
                      {ind.teks}
                      {ind.target && (
                        <span className="ml-2 rounded bg-teal-50 px-1.5 py-0.5 text-xs text-teal-900">
                          target {ind.target.operator === "=" ? "" : ind.target.operator}
                          {ind.target.nilai} {ind.target.satuan}
                          {ind.target.per ? `/${ind.target.per}` : ""}
                        </span>
                      )}
                      {ind.jenisBukti.length > 0 && (
                        <span className="ml-2 rounded bg-stone-100 px-1.5 py-0.5 text-xs text-stone-700">
                          bukti: {ind.jenisBukti.join("; ")}
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
              {catatan.length > 0 && (
                <ul className="mt-3 space-y-1 rounded-md bg-amber-50 p-3 text-sm text-amber-950">
                  {catatan.map((p, j) => (
                    <li key={j}>⚠ {p.pesan}</li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>

      <div className="sticky bottom-0 space-y-3 border-t border-stone-200 bg-stone-50/95 py-4">
        <fieldset className="flex flex-wrap items-center gap-3 text-sm text-stone-700">
          <legend className="sr-only">Mode simpan Rencana SKP</legend>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-stone-200 bg-white px-3 py-1.5">
            <input
              type="radio"
              name="modeSimpanSkp"
              value="revisi"
              checked={props.modeSimpan === "revisi"}
              onChange={() => props.onUbahModeSimpan("revisi")}
            />
            <span>Revisi Versi SKP Ini</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-stone-200 bg-white px-3 py-1.5">
            <input
              type="radio"
              name="modeSimpanSkp"
              value="skp_baru"
              checked={props.modeSimpan === "skp_baru"}
              onChange={() => props.onUbahModeSimpan("skp_baru")}
            />
            <span>Tambah SKP Baru di Tahun Sama</span>
          </label>
        </fieldset>
        <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={props.onSimpan}
          disabled={props.menyimpan || !draf.tahun || draf.rhk.length === 0}
          className="rounded-lg bg-teal-700 px-5 py-3 font-medium text-white hover:bg-teal-800 disabled:opacity-60"
        >
          {props.menyimpan ? "Menyimpan…" : "Sudah benar, simpan"}
        </button>
        <button
          type="button"
          onClick={props.onSimpanDraf}
          disabled={props.menyimpan}
          className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-4 py-3 text-sm font-medium text-slate-700 hover:bg-stone-100 disabled:opacity-60"
        >
          <Bookmark className="size-4 text-blue-600" aria-hidden="true" />
          <span>{props.adaPerubahanBelumDraf ? "Simpan draf" : "Draf tersimpan"}</span>
        </button>
        <button
          type="button"
          onClick={props.onUlangi}
          className="rounded-lg px-4 py-3 text-stone-700 hover:bg-stone-100"
        >
          Ulangi dengan dokumen lain
        </button>
        {props.statusDraf && !props.adaPerubahanBelumDraf && (
          <span role="status" className="text-xs font-medium text-emerald-700">
            {props.statusDraf}
          </span>
        )}
        {props.galat && <PesanGalat pesan={props.galat} />}
        </div>
      </div>
    </div>
  );
}

function Baris({ label, nilai }: { label: string; nilai: string | null }) {
  return (
    <div className="flex gap-2">
      <dt className="w-32 shrink-0 text-stone-500">{label}</dt>
      <dd className={nilai ? "" : "text-red-800"}>{nilai ?? "tidak terbaca"}</dd>
    </div>
  );
}
