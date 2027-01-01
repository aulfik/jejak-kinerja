"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  ExternalLink,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  Button,
  Callout,
  PageHeader,
  Tag,
  ViewTab,
  ViewTabs,
  inputClass,
} from "@/components/notion/ui";
import { useToast } from "@/components/toast";
import { bacaResponSseAtauJson } from "@/lib/sse-klien";
import { labelPeriode, type PeriodeSemua } from "@/lib/periode";
import { BATAS_KARAKTER_PORTAL_BKN, normalisasiUrlBkn } from "@/lib/portal";
import type { DrafRencanaAksi } from "@/lib/ai/rencana-aksi";
import type { ItemRealisasiBkn } from "@/lib/ai/realisasi";
import type { IndikatorTerstrukturRhk } from "@/lib/data";

export type RhkBkn = {
  id: string;
  code: string;
  jenis: "Utama" | "Tambahan";
  shortTitle: string;
  title: string;
  rhkPimpinan?: string | null;
  indikator: string[];
  indikatorTerstruktur: IndikatorTerstrukturRhk[];
  targetDeskripsi?: string | null;
  linkBukti?: string | null;
};

export type RencanaAksiItem = {
  id: string;
  rhkId: string;
  indikatorKunci: string;
  periode: string;
  tahun: number;
  urutan: number;
  deskripsi: string;
  target: string;
  isTrajectory?: boolean | null;
  targetAngka?: number | null;
  targetSatuan?: string | null;
  eksternalId?: string | null;
  diinputPortalAt?: string | null;
};

export type BuktiDukungItem = {
  id: string;
  rhkId: string;
  indikatorKunci: string;
  periode: string;
  tahun: number;
  nama: string;
  url: string;
  logId?: string | null;
  eksternalId?: string | null;
  diinputPortalAt?: string | null;
};

export type RealisasiBknTersimpan = {
  rhkId: string;
  indikatorKunci: string;
  teks: string;
  sumberData: string;
  umpanBalikAtasan: string;
  umpanBalikDitindaklanjuti: boolean;
};

export type TautanCepatBkn = {
  nama: string;
  url: string;
  logId: string | null;
  sumber: "log" | "rhk" | "drive";
};

function kunciIndikatorDari(ind: IndikatorTerstrukturRhk, idx: number): string {
  return (ind.indikatorKunci || ind.eksternalId || `ind-${idx + 1}`).trim();
}

function penghitungKelas(panjang: number, batas: number): string {
  if (panjang > batas) return "font-semibold text-red-600";
  if (panjang >= Math.floor(batas * 0.9)) return "text-amber-700";
  return "text-slate-500";
}

export function RealisasiBkn(props: {
  rencanaId: string;
  tahun: number;
  periode: PeriodeSemua;
  daftarPeriode: readonly PeriodeSemua[];
  pendekatan: string | null;
  labelPeriodeSkp: string | null;
  isKinerjaHarian?: boolean;
  subtabAwal: "rencana-aksi" | "bukti-realisasi";
  rhk: RhkBkn[];
  rencanaAksiAwal: RencanaAksiItem[];
  buktiDukungAwal: BuktiDukungItem[];
  realisasiAwal: RealisasiBknTersimpan[];
  tautanCepatByRhk: Record<string, TautanCepatBkn[]>;
  kredit: number | null;
}) {
  const router = useRouter();
  const { tampilToast } = useToast();
  const [subtab, setSubtab] = useState<"rencana-aksi" | "bukti-realisasi">(props.subtabAwal);
  const [kinerjaHarian, setKinerjaHarian] = useState<boolean>(Boolean(props.isKinerjaHarian));
  const [sibukToggleKh, setSibukToggleKh] = useState(false);
  const [rencanaAksi, setRencanaAksi] = useState<RencanaAksiItem[]>(props.rencanaAksiAwal);
  const [buktiDukung, setBuktiDukung] = useState<BuktiDukungItem[]>(props.buktiDukungAwal);
  const [realisasiMap, setRealisasiMap] = useState<Record<string, RealisasiBknTersimpan>>(() => {
    const m: Record<string, RealisasiBknTersimpan> = {};
    for (const r of props.realisasiAwal) {
      m[`${r.rhkId}::${r.indikatorKunci}`] = r;
    }
    return m;
  });

  // Form tambah rencana aksi per RHK
  const [raBaru, setRaBaru] = useState<
    Record<
      string,
      {
        deskripsi: string;
        target: string;
        isTrajectory: boolean;
        targetAngka: string;
        targetSatuan: string;
      }
    >
  >({});
  const [raDrafAi, setRaDrafAi] = useState<Record<string, DrafRencanaAksi>>({});
  const [raSibukAi, setRaSibukAi] = useState<Record<string, boolean>>({});
  const [raSibukSimpan, setRaSibukSimpan] = useState<Record<string, boolean>>({});

  // Form tambah bukti dukung per kunci (rhkId::indikatorKunci)
  const [bdBaru, setBdBaru] = useState<Record<string, { nama: string; url: string; logId: string | null }>>({});
  const [realSibukAi, setRealSibukAi] = useState<Record<string, boolean>>({});
  const [realSibukSimpan, setRealSibukSimpan] = useState<Record<string, boolean>>({});
  const [peringatanAi, setPeringatanAi] = useState<Record<string, string[]>>({});
  const [salinId, setSalinId] = useState<string | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const rencanaAksiPerRhk = useMemo(() => {
    const m: Record<string, RencanaAksiItem[]> = {};
    for (const item of rencanaAksi) {
      (m[item.rhkId] ??= []).push(item);
    }
    return m;
  }, [rencanaAksi]);

  const buktiPerKunci = useMemo(() => {
    const m: Record<string, BuktiDukungItem[]> = {};
    for (const item of buktiDukung) {
      const k = `${item.rhkId}::${item.indikatorKunci}`;
      (m[k] ??= []).push(item);
    }
    return m;
  }, [buktiDukung]);

  async function salinTeks(teks: string, kunci: string) {
    try {
      await navigator.clipboard.writeText(teks);
      setSalinId(kunci);
      tampilToast("Disalin ke clipboard.");
      setTimeout(() => setSalinId((cur) => (cur === kunci ? null : cur)), 1500);
    } catch {
      tampilToast("Gagal menyalin teks.");
    }
  }

  function gantiPeriode(p: PeriodeSemua) {
    const q = new URLSearchParams(window.location.search);
    q.set("periode", p);
    q.set("rencana", props.rencanaId);
    router.push(`/realisasi?${q.toString()}`);
  }

  function gantiSubtab(t: "rencana-aksi" | "bukti-realisasi") {
    setSubtab(t);
    const q = new URLSearchParams(window.location.search);
    q.set("tab", t);
    window.history.replaceState(null, "", `${window.location.pathname}?${q.toString()}`);
  }

  // ---------- Toggle Progress Harian ----------
  async function ubahKinerjaHarian(aktif: boolean) {
    setGalat(null);
    setSibukToggleKh(true);
    try {
      const res = await fetch("/api/rencana/kinerja-harian", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rencanaId: props.rencanaId, aktif }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal menyimpan pengaturan Progress Harian.");
      setKinerjaHarian(aktif);
      tampilToast(
        aktif
          ? "Kolom Progress Harian diaktifkan untuk SKP ini."
          : "Kolom Progress Harian dinonaktifkan.",
      );
      router.refresh();
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Gagal menyimpan pengaturan Progress Harian.");
    } finally {
      setSibukToggleKh(false);
    }
  }

  // ---------- Rencana Aksi ----------
  async function tambahRencanaAksi(
    rhkId: string,
    deskripsi: string,
    target: string,
    indikatorKunci = "",
    opsiKh?: { isTrajectory?: boolean; targetAngka?: string; targetSatuan?: string },
  ) {
    setGalat(null);
    const d = deskripsi.trim();
    const t = target.trim();
    if (!d) {
      setGalat("Deskripsi rencana aksi wajib diisi.");
      return false;
    }
    if (d.length > BATAS_KARAKTER_PORTAL_BKN.rencanaAksi) {
      setGalat(`Deskripsi rencana aksi maksimal ${BATAS_KARAKTER_PORTAL_BKN.rencanaAksi} karakter.`);
      return false;
    }
    if (t.length > BATAS_KARAKTER_PORTAL_BKN.targetRencanaAksi) {
      setGalat(`Target rencana aksi maksimal ${BATAS_KARAKTER_PORTAL_BKN.targetRencanaAksi} karakter.`);
      return false;
    }

    const payloadKh: { isTrajectory?: boolean; targetAngka?: number; targetSatuan?: string } = {};
    if (kinerjaHarian && opsiKh) {
      const angkaRaw = (opsiKh.targetAngka ?? "").trim();
      const satuanRaw = (opsiKh.targetSatuan ?? "").trim();
      if (satuanRaw.length > 25) {
        setGalat("Satuan target maksimal 25 karakter.");
        return false;
      }
      if (angkaRaw) {
        const angka = Number(angkaRaw);
        if (!Number.isFinite(angka) || angka < 0) {
          setGalat("Target (angka) harus berupa angka 0 atau lebih.");
          return false;
        }
        payloadKh.targetAngka = angka;
      }
      if (satuanRaw) payloadKh.targetSatuan = satuanRaw;
      payloadKh.isTrajectory = Boolean(opsiKh.isTrajectory);
    }

    setRaSibukSimpan((prev) => ({ ...prev, [rhkId]: true }));
    try {
      const res = await fetch("/api/rencana-aksi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rhkId,
          indikatorKunci,
          periode: props.periode,
          tahun: props.tahun,
          deskripsi: d,
          target: t,
          ...payloadKh,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal menambah rencana aksi.");
      setRencanaAksi((prev) => [...prev, json.item as RencanaAksiItem]);
      setRaBaru((prev) => ({
        ...prev,
        [rhkId]: {
          deskripsi: "",
          target: "",
          isTrajectory: false,
          targetAngka: "",
          targetSatuan: "",
        },
      }));
      tampilToast("Rencana aksi tersimpan.");
      return true;
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Gagal menambah rencana aksi.");
      return false;
    } finally {
      setRaSibukSimpan((prev) => ({ ...prev, [rhkId]: false }));
    }
  }

  async function hapusRencanaAksi(id: string) {
    setGalat(null);
    try {
      const res = await fetch(`/api/rencana-aksi?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal menghapus rencana aksi.");
      setRencanaAksi((prev) => prev.filter((x) => x.id !== id));
      tampilToast("Rencana aksi dihapus.");
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Gagal menghapus rencana aksi.");
    }
  }

  async function susunRencanaAksiAi(rhk: RhkBkn) {
    setGalat(null);
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setRaSibukAi((prev) => ({ ...prev, [rhk.code]: true }));
    try {
      const res = await fetch("/api/rencana-aksi/susun", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        signal: ctrl.signal,
        body: JSON.stringify({
          periode: props.periode,
          tahun: props.tahun,
          rencanaId: props.rencanaId,
          rhkCode: rhk.code,
        }),
      });
      const hasil = await bacaResponSseAtauJson<{ draf?: DrafRencanaAksi; galat?: string }>(res);
      if (!hasil.ok) {
        if (hasil.dibatalkan) return;
        throw new Error(hasil.galat ?? "Gagal menyusun draf rencana aksi.");
      }
      if (!hasil.data.draf) throw new Error("Draf rencana aksi kosong.");
      setRaDrafAi((prev) => ({ ...prev, [rhk.id]: hasil.data.draf! }));
      tampilToast(`Draf rencana aksi ${rhk.code} siap ditinjau.`);
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      setGalat(e instanceof Error ? e.message : "Gagal menyusun draf rencana aksi.");
    } finally {
      setRaSibukAi((prev) => ({ ...prev, [rhk.code]: false }));
    }
  }

  // ---------- Bukti Dukung ----------
  async function tambahBuktiDukung(
    rhkId: string,
    indikatorKunci: string,
    nama: string,
    urlRaw: string,
    logId: string | null = null,
  ) {
    setGalat(null);
    const kunci = `${rhkId}::${indikatorKunci}`;
    const namaBersih = nama.trim();
    if (!namaBersih) {
      setGalat("Nama bukti dukung wajib diisi.");
      return;
    }
    const cekUrl = normalisasiUrlBkn(urlRaw);
    if (!cekUrl.ok) {
      setGalat(cekUrl.pesan);
      return;
    }
    try {
      const res = await fetch("/api/bukti-dukung", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rhkId,
          indikatorKunci,
          periode: props.periode,
          tahun: props.tahun,
          nama: namaBersih,
          url: cekUrl.url,
          logId,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal menambah bukti dukung.");
      setBuktiDukung((prev) => [...prev, json.item as BuktiDukungItem]);
      setBdBaru((prev) => ({ ...prev, [kunci]: { nama: "", url: "", logId: null } }));
      tampilToast("Bukti dukung tersimpan.");
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Gagal menambah bukti dukung.");
    }
  }

  async function hapusBuktiDukung(id: string) {
    setGalat(null);
    try {
      const res = await fetch(`/api/bukti-dukung?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal menghapus bukti dukung.");
      setBuktiDukung((prev) => prev.filter((x) => x.id !== id));
      tampilToast("Bukti dukung dihapus.");
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Gagal menghapus bukti dukung.");
    }
  }

  // ---------- Realisasi Indikator BKN ----------
  function ubahRealisasiLokal(rhkId: string, indikatorKunci: string, sebagian: Partial<RealisasiBknTersimpan>) {
    const k = `${rhkId}::${indikatorKunci}`;
    setRealisasiMap((prev) => {
      const lama = prev[k] ?? {
        rhkId,
        indikatorKunci,
        teks: "",
        sumberData: "",
        umpanBalikAtasan: "",
        umpanBalikDitindaklanjuti: false,
      };
      return { ...prev, [k]: { ...lama, ...sebagian } };
    });
  }

  async function simpanRealisasiIndikator(rhkId: string, indikatorKunci: string) {
    setGalat(null);
    const k = `${rhkId}::${indikatorKunci}`;
    const item = realisasiMap[k] ?? {
      rhkId,
      indikatorKunci,
      teks: "",
      sumberData: "",
      umpanBalikAtasan: "",
      umpanBalikDitindaklanjuti: false,
    };
    if (item.teks.length > BATAS_KARAKTER_PORTAL_BKN.realisasi) {
      setGalat(
        `Realisasi maksimal ${BATAS_KARAKTER_PORTAL_BKN.realisasi} karakter (saat ini ${item.teks.length} karakter).`,
      );
      return;
    }
    if (item.sumberData.length > BATAS_KARAKTER_PORTAL_BKN.sumberData) {
      setGalat(`Sumber data maksimal ${BATAS_KARAKTER_PORTAL_BKN.sumberData} karakter.`);
      return;
    }
    setRealSibukSimpan((prev) => ({ ...prev, [k]: true }));
    try {
      const res = await fetch("/api/realisasi/simpan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rhkId,
          indikatorKunci,
          periode: props.periode,
          tahun: props.tahun,
          teks: item.teks,
          sumberData: item.sumberData,
          umpanBalikAtasan: item.umpanBalikAtasan || null,
          umpanBalikDitindaklanjuti: item.umpanBalikDitindaklanjuti,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal menyimpan realisasi.");
      tampilToast("Realisasi indikator tersimpan.");
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Gagal menyimpan realisasi.");
    } finally {
      setRealSibukSimpan((prev) => ({ ...prev, [k]: false }));
    }
  }

  async function susunRealisasiAi(rhk: RhkBkn, indikatorKunci: string) {
    setGalat(null);
    const k = `${rhk.id}::${indikatorKunci}`;
    setRealSibukAi((prev) => ({ ...prev, [k]: true }));
    try {
      const res = await fetch("/api/realisasi", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify({
          periode: props.periode,
          tahun: props.tahun,
          rencanaId: props.rencanaId,
          rhkCode: rhk.code,
          indikatorKunci,
        }),
      });
      const hasil = await bacaResponSseAtauJson<{ item?: ItemRealisasiBkn; galat?: string }>(res);
      if (!hasil.ok) {
        if (hasil.dibatalkan) return;
        throw new Error(hasil.galat ?? "Gagal menyusun draf realisasi.");
      }
      const it = hasil.data.item;
      if (!it) throw new Error("Draf realisasi kosong.");
      ubahRealisasiLokal(rhk.id, indikatorKunci, {
        teks: it.realisasi,
        sumberData: it.sumberData,
      });
      setPeringatanAi((prev) => ({ ...prev, [k]: it.peringatan ?? [] }));
      tampilToast(`Draf realisasi ${rhk.code} siap diperiksa.`);
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Gagal menyusun draf realisasi.");
    } finally {
      setRealSibukAi((prev) => ({ ...prev, [k]: false }));
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        icon="📊"
        title={`Realisasi ${props.tahun}`}
        description={`Mode e-Kinerja BKN · ${labelPeriode(props.periode)}${props.pendekatan ? ` · ${props.pendekatan}` : ""}${props.labelPeriodeSkp ? ` · ${props.labelPeriodeSkp}` : ""}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/bantuan/22-panduan-ekinerja-bkn"
              className="inline-flex h-7 items-center rounded-[5px] border border-slate-200 bg-white px-2.5 text-[12px] font-medium text-slate-700 hover:bg-slate-50"
            >
              Panduan e-Kinerja BKN
            </Link>
            <Tag color="blue">e-Kinerja BKN</Tag>
          </div>
        }
      />

      {/* Pemilih periode sesuai periode_evaluasi */}
      <div className="overflow-x-auto border-b border-slate-200">
        <ViewTabs>
          {props.daftarPeriode.map((p) => (
            <ViewTab key={p} active={p === props.periode} onClick={() => gantiPeriode(p)}>
              {labelPeriode(p)}
            </ViewTab>
          ))}
        </ViewTabs>
      </div>

      {/* Dua subtab khusus e-Kinerja BKN */}
      <div role="tablist" aria-label="Subtab e-Kinerja BKN" className="inline-flex rounded-lg bg-slate-100 p-1 text-[13px]">
        <button
          type="button"
          role="tab"
          aria-selected={subtab === "rencana-aksi"}
          onClick={() => gantiSubtab("rencana-aksi")}
          className={`rounded-md px-3.5 py-1.5 font-medium transition-colors ${
            subtab === "rencana-aksi" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Rencana Aksi ({rencanaAksi.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subtab === "bukti-realisasi"}
          onClick={() => gantiSubtab("bukti-realisasi")}
          className={`rounded-md px-3.5 py-1.5 font-medium transition-colors ${
            subtab === "bukti-realisasi" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Bukti Dukung &amp; Realisasi
        </button>
      </div>

      {galat && (
        <Callout icon="⚠️" tone="red">
          <div className="flex items-start justify-between gap-2 text-[13px] text-red-900">
            <p>{galat}</p>
            <button type="button" onClick={() => setGalat(null)} aria-label="Tutup pesan galat">
              <X className="size-4" />
            </button>
          </div>
        </Callout>
      )}

      {subtab === "rencana-aksi" ? (
        <div className="space-y-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3">
            <label
              htmlFor="toggle-kinerja-harian"
              className="flex cursor-pointer items-center gap-2.5 text-[13px] font-medium text-slate-800"
            >
              <input
                id="toggle-kinerja-harian"
                type="checkbox"
                checked={kinerjaHarian}
                disabled={sibukToggleKh}
                onChange={(e) => void ubahKinerjaHarian(e.target.checked)}
                className="size-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span>Instansi memakai Progress Harian (is_kinerja_harian)</span>
            </label>
          </div>
          {props.rhk.map((r) => {
            const daftar = rencanaAksiPerRhk[r.id] ?? [];
            const drafAi = raDrafAi[r.id];
            const form = raBaru[r.id] ?? {
              deskripsi: "",
              target: "",
              isTrajectory: false,
              targetAngka: "",
              targetSatuan: "",
            };
            const sibukAi = Boolean(raSibukAi[r.code]);
            const sibukSimpan = Boolean(raSibukSimpan[r.id]);

            return (
              <section key={r.id} className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Tag color={r.jenis === "Tambahan" ? "orange" : "default"}>{r.code}</Tag>
                      <h2 className="text-[14px] font-semibold text-slate-800">{r.shortTitle || r.title}</h2>
                    </div>
                    {r.rhkPimpinan && (
                      <p className="mt-1 text-[12px] text-slate-500">RHK Pimpinan: {r.rhkPimpinan}</p>
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="blue"
                    size="sm"
                    loading={sibukAi}
                    disabled={sibukAi}
                    onClick={() => susunRencanaAksiAi(r)}
                    className="h-8 gap-1.5 text-[12.5px]"
                  >
                    {!sibukAi && <Sparkles className="size-3.5" />}
                    <span>Susun Draf dengan AI</span>
                  </Button>
                </div>

                {drafAi && (
                  <div className="rounded-md border border-blue-200 bg-blue-50/70 p-3 space-y-2 text-[13px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-blue-900">Draf AI (periksa sebelum disimpan)</span>
                      <button
                        type="button"
                        onClick={() =>
                          setRaDrafAi((prev) => {
                            const s = { ...prev };
                            delete s[r.id];
                            return s;
                          })
                        }
                        className="text-xs text-slate-600 hover:underline"
                      >
                        Tutup
                      </button>
                    </div>
                    <ul className="space-y-2">
                      {drafAi.butir.map((b, i) => (
                        <li key={i} className="flex flex-wrap items-start justify-between gap-2 rounded bg-white p-2 border border-blue-100">
                          <div className="min-w-0 flex-1">
                            <p className="text-slate-800">{b.deskripsi}</p>
                            {b.target && <p className="text-[12px] text-slate-500">Target: {b.target}</p>}
                          </div>
                          <Button
                            type="button"
                            variant="white"
                            size="sm"
                            disabled={sibukSimpan}
                            onClick={async () => {
                              const ok = await tambahRencanaAksi(r.id, b.deskripsi, b.target, b.indikatorKunci);
                              if (ok) {
                                setRaDrafAi((prev) => {
                                  const cur = prev[r.id];
                                  if (!cur) return prev;
                                  const sisa = cur.butir.filter((_, idx) => idx !== i);
                                  if (sisa.length === 0) {
                                    const s = { ...prev };
                                    delete s[r.id];
                                    return s;
                                  }
                                  return { ...prev, [r.id]: { ...cur, butir: sisa } };
                                });
                              }
                            }}
                          >
                            Simpan butir
                          </Button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {daftar.length > 0 ? (
                  <ul className="space-y-2">
                    {daftar.map((item) => (
                      <li key={item.id} className="flex flex-wrap items-start justify-between gap-2 rounded-md border border-slate-200 bg-slate-50/60 p-2.5 text-[13px]">
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p className="text-slate-800">{item.deskripsi}</p>
                          {item.target && <p className="text-[12px] text-slate-600">Target: {item.target}</p>}
                          {(item.isTrajectory !== null && item.isTrajectory !== undefined) ||
                          (item.targetAngka !== null && item.targetAngka !== undefined) ||
                          item.targetSatuan ? (
                            <p className="text-[11.5px] text-blue-700">
                              {[
                                item.isTrajectory !== null && item.isTrajectory !== undefined
                                  ? item.isTrajectory
                                    ? "Trajectory"
                                    : "Non-Trajectory"
                                  : null,
                                item.targetAngka !== null && item.targetAngka !== undefined
                                  ? `Target: ${item.targetAngka}${item.targetSatuan ? ` ${item.targetSatuan}` : ""}`
                                  : item.targetSatuan
                                    ? `Satuan: ${item.targetSatuan}`
                                    : null,
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                          ) : null}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => salinTeks(item.deskripsi, `ra-d-${item.id}`)}
                            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11.5px] text-slate-600 hover:bg-slate-50"
                          >
                            {salinId === `ra-d-${item.id}` ? <Check className="size-3 text-emerald-600" /> : <Copy className="size-3" />}
                            <span>Salin</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => hapusRencanaAksi(item.id)}
                            aria-label="Hapus rencana aksi"
                            className="rounded border border-red-200 bg-white p-1 text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[12.5px] text-slate-500">Belum ada rencana aksi pada periode ini.</p>
                )}

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await tambahRencanaAksi(r.id, form.deskripsi, form.target, "", {
                      isTrajectory: form.isTrajectory,
                      targetAngka: form.targetAngka,
                      targetSatuan: form.targetSatuan,
                    });
                  }}
                  className="space-y-2.5 border-t border-slate-100 pt-3"
                >
                  <div className="grid gap-2 sm:grid-cols-[1fr_14rem_auto]">
                    <div>
                      <input
                        value={form.deskripsi}
                        maxLength={BATAS_KARAKTER_PORTAL_BKN.rencanaAksi}
                        placeholder="Deskripsi rencana aksi (maks. 255 karakter)"
                        onChange={(e) =>
                          setRaBaru((prev) => ({
                            ...prev,
                            [r.id]: { ...form, deskripsi: e.target.value },
                          }))
                        }
                        className={`${inputClass} h-8 text-[13px]`}
                      />
                      <span className={`text-[11px] tabular-nums ${penghitungKelas(form.deskripsi.length, 255)}`}>
                        {form.deskripsi.length}/255
                      </span>
                    </div>
                    <div>
                      <input
                        value={form.target}
                        maxLength={BATAS_KARAKTER_PORTAL_BKN.targetRencanaAksi}
                        placeholder="Target (mis. 1 Laporan)"
                        onChange={(e) =>
                          setRaBaru((prev) => ({
                            ...prev,
                            [r.id]: { ...form, target: e.target.value },
                          }))
                        }
                        className={`${inputClass} h-8 text-[13px]`}
                      />
                      <span className={`text-[11px] tabular-nums ${penghitungKelas(form.target.length, 255)}`}>
                        {form.target.length}/255
                      </span>
                    </div>
                    <Button type="submit" variant="white" size="sm" loading={sibukSimpan} className="h-8 gap-1">
                      <Plus className="size-3.5" />
                      <span>Tambah</span>
                    </Button>
                  </div>

                  {kinerjaHarian && (
                    <div className="rounded-md border border-blue-100 bg-blue-50/40 p-2.5 space-y-2">
                      <div className="grid gap-2 sm:grid-cols-[auto_10rem_1fr] sm:items-end">
                        <label
                          htmlFor={`ra-trajectory-${r.id}`}
                          className="flex h-8 cursor-pointer items-center gap-2 text-[12.5px] font-medium text-slate-700"
                        >
                          <input
                            id={`ra-trajectory-${r.id}`}
                            type="checkbox"
                            checked={form.isTrajectory}
                            onChange={(e) =>
                              setRaBaru((prev) => ({
                                ...prev,
                                [r.id]: { ...form, isTrajectory: e.target.checked },
                              }))
                            }
                            className="size-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                          />
                          <span>Trajectory</span>
                        </label>
                        <div>
                          <label
                            htmlFor={`ra-target-angka-${r.id}`}
                            className="mb-1 block text-[11.5px] font-medium text-slate-600"
                          >
                            Target (angka)
                          </label>
                          <input
                            id={`ra-target-angka-${r.id}`}
                            type="number"
                            step="any"
                            min="0"
                            value={form.targetAngka}
                            onChange={(e) =>
                              setRaBaru((prev) => ({
                                ...prev,
                                [r.id]: { ...form, targetAngka: e.target.value },
                              }))
                            }
                            placeholder="Mis. 100"
                            className={`${inputClass} h-8 text-[13px]`}
                          />
                        </div>
                        <div>
                          <label
                            htmlFor={`ra-target-satuan-${r.id}`}
                            className="mb-1 block text-[11.5px] font-medium text-slate-600"
                          >
                            Satuan target (maks 25 karakter)
                          </label>
                          <input
                            id={`ra-target-satuan-${r.id}`}
                            type="text"
                            maxLength={25}
                            value={form.targetSatuan}
                            onChange={(e) =>
                              setRaBaru((prev) => ({
                                ...prev,
                                [r.id]: { ...form, targetSatuan: e.target.value },
                              }))
                            }
                            placeholder="Mis. % atau Dokumen"
                            className={`${inputClass} h-8 text-[13px]`}
                          />
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Kolom Progress Harian e-Kinerja BKN (is_kinerja_harian = 1).
                      </p>
                    </div>
                  )}
                </form>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="space-y-4">
          {props.rhk.map((r) => {
            const indikatorList: { kunci: string; teks: string; targetLabel: string | null }[] =
              r.indikatorTerstruktur.length > 0
                ? r.indikatorTerstruktur.map((ind, idx) => ({
                    kunci: kunciIndikatorDari(ind, idx),
                    teks: ind.teks,
                    targetLabel: ind.targetTeks ?? null,
                  }))
                : [{ kunci: "", teks: r.targetDeskripsi || r.title, targetLabel: null }];
            const tautanCepat = props.tautanCepatByRhk[r.id] ?? [];

            return (
              <section key={r.id} className="rounded-lg border border-slate-200 bg-white p-4 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Tag color={r.jenis === "Tambahan" ? "orange" : "default"}>{r.code}</Tag>
                  <h2 className="text-[14px] font-semibold text-slate-800">{r.shortTitle || r.title}</h2>
                </div>

                {indikatorList.map((ind) => {
                  const k = `${r.id}::${ind.kunci}`;
                  const real = realisasiMap[k] ?? {
                    rhkId: r.id,
                    indikatorKunci: ind.kunci,
                    teks: "",
                    sumberData: "",
                    umpanBalikAtasan: "",
                    umpanBalikDitindaklanjuti: false,
                  };
                  const daftarBukti = buktiPerKunci[k] ?? [];
                  const formBd = bdBaru[k] ?? { nama: "", url: "", logId: null };
                  const duplikatBerdasarkan = /\bberdasarkan\b/i.test(real.teks);
                  const peringatan = peringatanAi[k] ?? [];

                  return (
                    <div key={k} className="space-y-3 rounded-md border border-slate-200 bg-slate-50/40 p-3.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="text-[13px] font-medium text-slate-800">{ind.teks}</p>
                          {ind.targetLabel && (
                            <p className="text-[12px] text-teal-700">Target: {ind.targetLabel}</p>
                          )}
                        </div>
                        <Button
                          type="button"
                          variant="white"
                          size="sm"
                          loading={Boolean(realSibukAi[k])}
                          disabled={Boolean(realSibukAi[k])}
                          onClick={() => susunRealisasiAi(r, ind.kunci)}
                          className="h-7 gap-1 text-[12px]"
                        >
                          <Sparkles className="size-3" />
                          <span>Susun AI</span>
                        </Button>
                      </div>

                      {peringatan.length > 0 && (
                        <ul className="rounded bg-amber-50 p-2 text-[12px] text-amber-900 space-y-0.5">
                          {peringatan.map((p, idx) => (
                            <li key={idx}>• {p}</li>
                          ))}
                        </ul>
                      )}

                      <div className="grid gap-3 md:grid-cols-2">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <label className="text-[12px] font-medium text-slate-700">
                              Realisasi (1 baris)
                            </label>
                            <div className="flex items-center gap-2">
                              <span
                                className={`text-[11px] tabular-nums ${penghitungKelas(real.teks.length, BATAS_KARAKTER_PORTAL_BKN.realisasi)}`}
                              >
                                {real.teks.length}/{BATAS_KARAKTER_PORTAL_BKN.realisasi}
                              </span>
                              <button
                                type="button"
                                onClick={() => salinTeks(real.teks, `real-${k}`)}
                                className="inline-flex items-center gap-1 text-[11.5px] text-blue-700 hover:underline"
                              >
                                {salinId === `real-${k}` ? <Check className="size-3" /> : <Copy className="size-3" />}
                                Salin
                              </button>
                            </div>
                          </div>
                          <input
                            value={real.teks}
                            onChange={(e) =>
                              ubahRealisasiLokal(r.id, ind.kunci, { teks: e.target.value })
                            }
                            placeholder="Mis. 14 laporan bulanan"
                            className={`${inputClass} mt-1 h-8 text-[13px] ${
                              real.teks.length > BATAS_KARAKTER_PORTAL_BKN.realisasi
                                ? "border-red-400 focus:border-red-500"
                                : ""
                            }`}
                          />
                          {duplikatBerdasarkan && (
                            <p className="mt-1 text-[11.5px] text-amber-700">
                              Hindari kata &ldquo;berdasarkan&rdquo; di Realisasi karena portal menggabungkannya dengan Sumber Data.
                            </p>
                          )}
                        </div>

                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <label className="text-[12px] font-medium text-slate-700">Sumber Data</label>
                            <div className="flex items-center gap-2">
                              <span
                                className={`text-[11px] tabular-nums ${penghitungKelas(real.sumberData.length, BATAS_KARAKTER_PORTAL_BKN.sumberData)}`}
                              >
                                {real.sumberData.length}/{BATAS_KARAKTER_PORTAL_BKN.sumberData}
                              </span>
                              <button
                                type="button"
                                onClick={() => salinTeks(real.sumberData, `sumber-${k}`)}
                                className="inline-flex items-center gap-1 text-[11.5px] text-blue-700 hover:underline"
                              >
                                {salinId === `sumber-${k}` ? <Check className="size-3" /> : <Copy className="size-3" />}
                                Salin
                              </button>
                            </div>
                          </div>
                          <input
                            value={real.sumberData}
                            maxLength={BATAS_KARAKTER_PORTAL_BKN.sumberData}
                            onChange={(e) =>
                              ubahRealisasiLokal(r.id, ind.kunci, { sumberData: e.target.value })
                            }
                            placeholder="Mis. Laporan bulanan dan rekap presensi"
                            className={`${inputClass} mt-1 h-8 text-[13px]`}
                          />
                        </div>
                      </div>

                      {real.umpanBalikAtasan && (
                        <div className="rounded-md border border-amber-200 bg-amber-50/70 p-2.5 text-[12.5px] text-amber-950 space-y-1">
                          <p className="font-medium">FEEDBACK Atasan:</p>
                          <p>{real.umpanBalikAtasan}</p>
                          <label className="inline-flex items-center gap-1.5 text-[12px]">
                            <input
                              type="checkbox"
                              checked={real.umpanBalikDitindaklanjuti}
                              onChange={(e) =>
                                ubahRealisasiLokal(r.id, ind.kunci, {
                                  umpanBalikDitindaklanjuti: e.target.checked,
                                })
                              }
                            />
                            <span>Sudah ditindaklanjuti</span>
                          </label>
                        </div>
                      )}

                      <div className="flex justify-end">
                        <Button
                          type="button"
                          variant="blue"
                          size="sm"
                          loading={Boolean(realSibukSimpan[k])}
                          disabled={real.teks.length > BATAS_KARAKTER_PORTAL_BKN.realisasi}
                          onClick={() => simpanRealisasiIndikator(r.id, ind.kunci)}
                          className="h-8 gap-1.5"
                        >
                          <Save className="size-3.5" />
                          <span>Simpan Realisasi</span>
                        </Button>
                      </div>

                      {/* Daftar Bukti Dukung */}
                      <div className="space-y-2 border-t border-slate-200 pt-3">
                        <p className="text-[12px] font-semibold text-slate-700">
                          Bukti Dukung ({daftarBukti.length})
                        </p>
                        {daftarBukti.length > 0 && (
                          <ul className="space-y-1.5">
                            {daftarBukti.map((b) => (
                              <li
                                key={b.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 bg-white px-2.5 py-1.5 text-[12.5px]"
                              >
                                <div className="min-w-0 flex-1">
                                  <p className="font-medium text-slate-800">{b.nama}</p>
                                  <a
                                    href={b.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 break-all text-[11.5px] text-blue-700 hover:underline"
                                  >
                                    <span>{b.url}</span>
                                    <ExternalLink className="size-3 shrink-0" />
                                  </a>
                                </div>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => salinTeks(b.url, `bd-${b.id}`)}
                                    className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-0.5 text-[11px] text-slate-600 hover:bg-slate-50"
                                  >
                                    {salinId === `bd-${b.id}` ? <Check className="size-3 text-emerald-600" /> : <Copy className="size-3" />}
                                    <span>Salin URL</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => hapusBuktiDukung(b.id)}
                                    aria-label="Hapus bukti dukung"
                                    className="rounded border border-red-200 p-1 text-red-600 hover:bg-red-50"
                                  >
                                    <Trash2 className="size-3" />
                                  </button>
                                </div>
                              </li>
                            ))}
                          </ul>
                        )}

                        {tautanCepat.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
                            <span className="text-slate-500">Pilih cepat:</span>
                            {tautanCepat.slice(0, 6).map((tc, idx) => (
                              <button
                                key={`${tc.url}-${idx}`}
                                type="button"
                                onClick={() =>
                                  setBdBaru((prev) => ({
                                    ...prev,
                                    [k]: { nama: tc.nama.slice(0, 255), url: tc.url, logId: tc.logId },
                                  }))
                                }
                                className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                              >
                                + {tc.nama.slice(0, 32)}
                              </button>
                            ))}
                          </div>
                        )}

                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            await tambahBuktiDukung(r.id, ind.kunci, formBd.nama, formBd.url, formBd.logId);
                          }}
                          className="grid gap-2 sm:grid-cols-[14rem_1fr_auto]"
                        >
                          <input
                            value={formBd.nama}
                            maxLength={BATAS_KARAKTER_PORTAL_BKN.namaBuktiDukung}
                            placeholder="Nama bukti dukung"
                            onChange={(e) =>
                              setBdBaru((prev) => ({
                                ...prev,
                                [k]: { ...formBd, nama: e.target.value },
                              }))
                            }
                            className={`${inputClass} h-8 text-[12.5px]`}
                          />
                          <input
                            value={formBd.url}
                            maxLength={BATAS_KARAKTER_PORTAL_BKN.urlBuktiDukung}
                            placeholder="Tautan bukti (mis. drive.google.com/...)"
                            onChange={(e) =>
                              setBdBaru((prev) => ({
                                ...prev,
                                [k]: { ...formBd, url: e.target.value },
                              }))
                            }
                            className={`${inputClass} h-8 text-[12.5px]`}
                          />
                          <Button type="submit" variant="white" size="sm" className="h-8 gap-1">
                            <Plus className="size-3.5" />
                            <span>Tambah Bukti</span>
                          </Button>
                        </form>
                      </div>
                    </div>
                  );
                })}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
