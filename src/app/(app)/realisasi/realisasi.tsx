"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { auditKualitasLog, statusEvaluasiTriwulan } from "@/lib/audit-log";
import {
  auditKonsistensiRhk,
  hitungRingkasanAuditKonsistensi,
  type IndikatorTerstrukturAudit,
} from "@/lib/audit-konsistensi";
import { hitungKesiapanPeriode, type NonaktifRhkMasukan } from "@/lib/kesiapan";
import { cocokTeks } from "@/lib/saring-log";
import { judulTampilRhk } from "@/lib/rencana";
import { bacaResponSseAtauJson } from "@/lib/sse-klien";
import type { ItemRealisasi } from "@/lib/ai/realisasi";
import { hariIniJakarta, LABEL_PERIODE, PERIODE, type Periode } from "@/lib/periode";
import { PanelAuditKonsistensi, TombolSalinDenganAudit } from "@/components/panel-audit-konsistensi";
import { PanelChat, type RiwayatChat } from "@/components/panel-chat";
import { PanelKesiapan } from "@/components/panel-kesiapan";
import { KreditHabis } from "@/components/kredit-habis";
import { usePenjagaPerubahan } from "@/components/penjaga-perubahan";
import { useToast } from "@/components/toast";
import { DialogKonfirmasi } from "@/components/dialog-konfirmasi";
import { PERKIRAAN_KREDIT } from "@/lib/kredit";
import {
  Button,
  PageHeader,
  Callout,
  Tag,
  ViewTabs,
  ViewTab,
  inputClass,
  type TagColor,
} from "@/components/notion/ui";
import { Sparkles, AlertCircle, Save, Check, Search, FileDown, X, ClipboardCheck } from "lucide-react";

type Rhk = {
  id: string;
  code: string;
  shortTitle: string;
  title?: string;
  jenis?: "Utama" | "Tambahan";
  indikator?: string[];
  indikatorTerstruktur?: IndikatorTerstrukturAudit[];
  targetDeskripsi?: string | null;
  defaultSatuan?: string | null;
  linkBukti?: string | null;
};

export type LogRingkasRealisasi = {
  id: string;
  tanggal: string;
  indikator_teks?: string | null;
  nama_aktivitas: string;
  deskripsi: string;
  kuantitas: number | null;
  satuan: string | null;
  dokumen_pendukung: string[];
  link_bukti?: string | null;
  diinput_portal_at?: string | null;
};

type Item = ItemRealisasi;

const STATUS_SARING = {
  semua: "Semua",
  belum: "Belum tersimpan",
  tersimpan: "Tersimpan",
  kesenjangan: "Ada kesenjangan",
} as const;
type StatusSaring = keyof typeof STATUS_SARING;

const WARNA_KONDISI: Record<Item["kondisi"], TagColor> = {
  terisi: "green",
  "perlu bukti": "yellow",
  dikosongkan: "gray",
};

const MAKS_PIL_LOG = 8;

export function Realisasi(props: {
  periode: Periode;
  tahun: number;
  hariIni?: string;
  folderUtama?: string | null;
  rhk: Rhk[];
  tersimpan: Record<string, string>;
  umpanBalikAwal?: Record<string, { teks: string; ditindaklanjuti: boolean }>;
  logsByRhk?: Record<string, LogRingkasRealisasi[]>;
  nonaktif?: NonaktifRhkMasukan[];
  jumlahMenungguRhk?: number;
  waAdmin?: string | null;
  telegramAdmin?: string | null;
  /** Saldo kredit saat halaman dimuat. */
  kredit?: number | null;
}) {
  const router = useRouter();
  const { tampilToast } = useToast();
  const [tersimpan, setTersimpan] = useState(props.tersimpan);
  const [umpanBalikMap, setUmpanBalikMap] = useState<
    Record<string, { teks: string; ditindaklanjuti: boolean }>
  >(() => props.umpanBalikAwal ?? {});
  const [narasiAktifOverrides, setNarasiAktifOverrides] = useState<Record<string, string>>({});
  const [drafItems, setDrafItems] = useState<Record<string, ItemRealisasi>>({});
  const [berjalan, setBerjalan] = useState(false);
  const [sibukSemua, setSibukSemua] = useState(false);
  const [sibukRhk, setSibukRhk] = useState<Record<string, boolean>>({});
  const [tahapRhk, setTahapRhk] = useState<Record<string, string>>({});
  const [galat, setGalat] = useState<string | null>(null);
  const [progressTeks, setProgressTeks] = useState<string | null>(null);
  const [kreditHabis, setKreditHabis] = useState<string | null>(null);
  const [kotorCodes, setKotorCodes] = useState<Record<string, boolean>>({});
  const abortSetRef = useRef<Set<AbortController>>(new Set());
  const dibatalkanRef = useRef(false);

  const adaProsesAi = sibukSemua || Object.values(sibukRhk).some(Boolean);
  const kodeBelumDisimpan = props.rhk.filter((r) => kotorCodes[r.code]).map((r) => r.code);
  const adaNarasiBelumDisimpan = kodeBelumDisimpan.length > 0;
  const pesanBelumDisimpan =
    kodeBelumDisimpan.length > 0
      ? `Masih ada ${kodeBelumDisimpan.length} narasi realisasi yang belum disimpan: ${kodeBelumDisimpan.join(", ")}.`
      : "Masih ada draf narasi realisasi hasil AI atau suntingan Anda yang belum disimpan.";
  const { navigasiDenganPenjaga } = usePenjagaPerubahan({
    aktif: adaProsesAi || adaNarasiBelumDisimpan,
    judul: adaProsesAi ? "Penyusunan realisasi masih berjalan" : "Narasi realisasi belum disimpan",
    pesan: adaProsesAi
      ? "AI masih menyusun draf narasi realisasi per RHK. Jika Anda meninggalkan halaman sekarang, hasilnya bisa terputus."
      : pesanBelumDisimpan,
    labelTetap: "Lanjutkan menyunting",
  });

  // Cari dan saring kartu; disimpan di URL tanpa memuat ulang data.
  const params = useSearchParams();
  const [modeKesiapan, setModeKesiapan] = useState(() => params.get("mode") === "kesiapan");
  const [cari, setCari] = useState(() => (params.get("cari") ?? "").slice(0, 100));
  const [status, setStatus] = useState<StatusSaring>(() => {
    const s = params.get("status");
    return s && s in STATUS_SARING ? (s as StatusSaring) : "semua";
  });
  const toggleModeKesiapan = () => {
    const berikutnya = !modeKesiapan;
    setModeKesiapan(berikutnya);
    const q = new URLSearchParams(window.location.search);
    if (berikutnya) q.set("mode", "kesiapan");
    else q.delete("mode");
    window.history.replaceState(null, "", `${window.location.pathname}${q.size ? `?${q}` : ""}`);
  };
  const tulisUrl = (c: string, st: StatusSaring) => {
    const q = new URLSearchParams(window.location.search);
    if (c.trim()) q.set("cari", c.trim());
    else q.delete("cari");
    if (st !== "semua") q.set("status", st);
    else q.delete("status");
    window.history.replaceState(null, "", `${window.location.pathname}${q.size ? `?${q}` : ""}`);
  };
  const nonaktifIds = useMemo(() => {
    if (props.periode === "Tahunan") return new Set<string>();
    return new Set(
      (props.nonaktif ?? [])
        .filter((n) => n.periode === props.periode && (props.logsByRhk?.[n.rhk_id]?.length ?? 0) === 0)
        .map((n) => n.rhk_id),
    );
  }, [props.nonaktif, props.periode, props.logsByRhk]);

  const narasiUntukAudit = useMemo(() => {
    const m: Record<string, string> = {};
    for (const r of props.rhk) {
      m[r.id] = narasiAktifOverrides[r.id] ?? drafItems[r.code]?.narasi ?? tersimpan[r.id] ?? "";
    }
    return m;
  }, [props.rhk, narasiAktifOverrides, drafItems, tersimpan]);

  const ringkasanAudit = useMemo(
    () =>
      hitungRingkasanAuditKonsistensi({
        periode: props.periode,
        rhk: props.rhk,
        logsByRhk: props.logsByRhk ?? {},
        narasiByRhk: narasiUntukAudit,
        nonaktifIds,
        folderUtama: props.folderUtama ?? null,
        umpanBalikByRhk: umpanBalikMap,
      }),
    [props.periode, props.rhk, props.logsByRhk, narasiUntukAudit, nonaktifIds, props.folderUtama, umpanBalikMap],
  );

  const handleNarasiAktifChange = useCallback((rhkId: string, nilai: string) => {
    setNarasiAktifOverrides((prev) => (prev[rhkId] === nilai ? prev : { ...prev, [rhkId]: nilai }));
  }, []);

  const tampilKartu = (r: Rhk) => {
    if (!cocokTeks(cari, r.code, r.shortTitle, r.title)) return false;
    const adaTeks = Boolean(tersimpan[r.id]?.trim());
    if (status === "tersimpan") return adaTeks;
    if (status === "belum") return !adaTeks && !nonaktifIds.has(r.id);
    if (status === "kesenjangan") return Boolean(ringkasanAudit.hasilPerRhk[r.id]?.kesenjangan.length);
    return true;
  };
  const jumlahTampil = props.rhk.filter(tampilKartu).length;

  function batalkanSemuaProses() {
    dibatalkanRef.current = true;
    for (const c of abortSetRef.current) {
      c.abort();
    }
    abortSetRef.current.clear();
  }

  /** Menyusun draf realisasi AI untuk satu RHK; dipakai oleh tombol baris maupun antrean semua RHK. */
  async function susunSatuRhk(rhkCode: string, putaranId?: string): Promise<"ok" | "kredit" | "batal" | "gagal"> {
    const controller = new AbortController();
    abortSetRef.current.add(controller);
    setSibukRhk((prev) => ({ ...prev, [rhkCode]: true }));
    setTahapRhk((prev) => ({ ...prev, [rhkCode]: `Menyiapkan ${rhkCode}…` }));
    try {
      const res = await fetch("/api/realisasi", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        signal: controller.signal,
        body: JSON.stringify({
          periode: props.periode,
          tahun: props.tahun,
          rhkCode,
          ...(putaranId ? { putaranId } : {}),
        }),
      });
      const hasil = await bacaResponSseAtauJson<{
        item?: ItemRealisasi;
        berjalan?: boolean;
        galat?: string;
        kreditHabis?: boolean;
      }>(res, (_tahap, pesan) => {
        setTahapRhk((prev) => ({ ...prev, [rhkCode]: pesan }));
      });
      if (!hasil.ok) {
        if (hasil.dibatalkan) return "batal";
        if (hasil.status === 402 && hasil.kreditHabis) {
          setKreditHabis(hasil.galat);
          return "kredit";
        }
        throw new Error(hasil.galat ?? `Narasi ${rhkCode} belum bisa disusun. Coba ulangi beberapa saat lagi.`);
      }
      const json = hasil.data;
      if (!json.item) throw new Error(`Narasi ${rhkCode} belum bisa disusun. Coba ulangi beberapa saat lagi.`);
      setDrafItems((prev) => ({ ...prev, [rhkCode]: json.item! }));
      if (json.berjalan) setBerjalan(true);
      return "ok";
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return "batal";
      }
      const pesan = err instanceof Error ? err.message : "Narasi belum bisa disusun. Periksa koneksi lalu coba lagi.";
      setGalat((prev) => (prev ? `${prev}; ${rhkCode}: ${pesan}` : `${rhkCode}: ${pesan}`));
      return "gagal";
    } finally {
      abortSetRef.current.delete(controller);
      setSibukRhk((prev) => ({ ...prev, [rhkCode]: false }));
      setTahapRhk((prev) => {
        const salinan = { ...prev };
        delete salinan[rhkCode];
        return salinan;
      });
    }
  }

  async function susunBaris(rhkCode: string) {
    setGalat(null);
    setKreditHabis(null);
    dibatalkanRef.current = false;
    const hasil = await susunSatuRhk(rhkCode);
    if (hasil === "batal") {
      tampilToast(`Penyusunan ${rhkCode} dibatalkan.`);
      return;
    }
    router.refresh();
  }

  async function susunSemua() {
    setGalat(null);
    setKreditHabis(null);
    dibatalkanRef.current = false;
    setSibukSemua(true);
    let berhenti = false;
    const putaranId = crypto.randomUUID();
    const total = props.rhk.length;
    let selesaiCount = 0;
    setProgressTeks(`0 dari ${total} RHK selesai`);

    const antrean = [...props.rhk];

    async function worker() {
      while (antrean.length > 0 && !berhenti && !dibatalkanRef.current) {
        const rhk = antrean.shift();
        if (!rhk) break;
        const hasil = await susunSatuRhk(rhk.code, putaranId);
        if (hasil === "kredit" || hasil === "batal") berhenti = true;
        if (hasil !== "batal") {
          selesaiCount++;
          setProgressTeks(`${selesaiCount} dari ${total} RHK selesai`);
        }
      }
    }

    const pool = Array.from({ length: Math.min(3, antrean.length) }, () => worker());
    await Promise.all(pool);

    setSibukSemua(false);
    setProgressTeks(null);
    if (dibatalkanRef.current) {
      dibatalkanRef.current = false;
      tampilToast("Penyusunan realisasi AI dibatalkan.");
      return;
    }
    router.refresh();
  }

  const auditKualitas = useMemo(() => {
    if (!props.logsByRhk) return null;
    const semuaLog = Object.entries(props.logsByRhk).flatMap(([rhkId, daftar]) =>
      daftar.map((l) => ({ ...l, rhk_id: rhkId })),
    );
    if (semuaLog.length === 0) return null;
    const rhkMap = new Map(props.rhk.map((r) => [r.id, { id: r.id, code: r.code, link_bukti: r.linkBukti ?? null }]));
    const tglAcuan = props.hariIni ?? hariIniJakarta();
    return {
      hasil: auditKualitasLog(semuaLog, rhkMap, props.folderUtama ?? null, tglAcuan),
      evaluasi: statusEvaluasiTriwulan(props.periode, props.tahun, tglAcuan),
    };
  }, [props.logsByRhk, props.rhk, props.folderUtama, props.hariIni, props.periode, props.tahun]);

  const perkiraanSusun = props.rhk.length * 8;
  const kesiapan = useMemo(() => {
    const semuaLog = Object.entries(props.logsByRhk ?? {}).flatMap(([rhkId, daftar]) =>
      daftar.map((l) => ({ ...l, rhk_id: rhkId })),
    );
    return hitungKesiapanPeriode({
      periode: props.periode,
      tahun: props.tahun,
      hariIni: props.hariIni ?? hariIniJakarta(),
      rhk: props.rhk,
      logs: semuaLog,
      tersimpan,
      nonaktif: props.nonaktif ?? [],
      folderUtama: props.folderUtama ?? null,
      jumlahMenungguRhk: props.jumlahMenungguRhk ?? 0,
    });
  }, [props.logsByRhk, props.periode, props.tahun, props.hariIni, props.rhk, tersimpan, props.nonaktif, props.folderUtama, props.jumlahMenungguRhk]);
  const semuaKekurangan = Object.values(drafItems).flatMap((it) => it.kekurangan ?? []);
  const sudahAdaDraf = Object.keys(drafItems).length > 0;
  const menunggu = props.jumlahMenungguRhk ?? 0;

  return (
    <div className="space-y-5">
      <PageHeader
        icon="📊"
        title={`Realisasi ${props.tahun}`}
        description={`Penyusunan narasi realisasi capaian periodik dari log harian yang sudah terhubung ke RHK untuk ${LABEL_PERIODE[props.periode]}.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Tag color="gray">OSDM</Tag>
            {sibukSemua && progressTeks && (
              <span className="text-[13px] font-medium text-blue-700">{progressTeks}</span>
            )}
            {adaProsesAi && (
              <Button
                type="button"
                variant="white"
                size="sm"
                onClick={batalkanSemuaProses}
                className="h-8 gap-1 border-red-200 text-[12.5px] text-red-700 hover:bg-red-50"
              >
                <X className="size-3.5" aria-hidden />
                <span>Batalkan</span>
              </Button>
            )}
            <a
              href={`/api/arsip?tahun=${props.tahun}&format=pdf`}
              download
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-[13px] font-medium text-slate-700 hover:bg-slate-50"
            >
              <FileDown className="size-3.5" />
              <span>Arsip PDF</span>
            </a>
            <a
              href={`/api/arsip?tahun=${props.tahun}&format=zip`}
              download
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-[13px] font-medium text-slate-700 hover:bg-slate-50"
            >
              <FileDown className="size-3.5" />
              <span>Arsip ZIP</span>
            </a>
            <Button
              variant="blue"
              size="sm"
              onClick={susunSemua}
              loading={sibukSemua}
              disabled={adaProsesAi}
              className="h-8 gap-1.5 text-[13px]"
            >
              {!sibukSemua && <Sparkles className="size-3.5" />}
              <span>
                {sibukSemua
                  ? progressTeks ?? "Menyusun… (maks. 3 RHK bersamaan)"
                  : sudahAdaDraf
                    ? "Susun Ulang AI"
                    : "Susun dengan AI"}
              </span>
            </Button>
          </div>
        }
      />

      {/* Period tabs */}
      <div className="border-b border-slate-200">
        <ViewTabs>
          {PERIODE.map((p) => {
            const active = p === props.periode;
            return (
              <ViewTab
                key={p}
                active={active}
                onClick={() => {
                  const q = new URLSearchParams(window.location.search);
                  q.set("periode", p);
                  const tujuan = `/realisasi?${q}`;
                  navigasiDenganPenjaga(tujuan, () => router.push(tujuan));
                }}
              >
                {LABEL_PERIODE[p]}
              </ViewTab>
            );
          })}
        </ViewTabs>
      </div>

      {/* Bilah Mode Kesiapan */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-[13px]">
        <div className="flex flex-wrap items-center gap-2">
          <ClipboardCheck className="size-4 text-blue-600 shrink-0" aria-hidden="true" />
          <span className="font-medium text-slate-800">
            Kesiapan {props.periode === "Tahunan" ? "Akhir Tahun" : props.periode}:{" "}
            <strong className="tabular-nums">
              {kesiapan.rhkSiap}/{kesiapan.totalRhk} RHK siap
            </strong>{" "}
            ({kesiapan.persenSiap}%)
          </span>
          <Tag color={kesiapan.gap.totalGap === 0 ? "green" : "yellow"}>
            {kesiapan.gap.totalGap === 0 ? "Siap evaluasi" : `${kesiapan.gap.totalGap} gap`}
          </Tag>
          <Tag
            color={
              ringkasanAudit.rataSkor >= 85 && ringkasanAudit.totalKesenjangan === 0
                ? "green"
                : ringkasanAudit.rataSkor >= 60
                  ? "yellow"
                  : "red"
            }
          >
            Konsistensi {ringkasanAudit.rataSkor}/100
          </Tag>
        </div>
        <button
          type="button"
          aria-expanded={modeKesiapan}
          onClick={toggleModeKesiapan}
          className="inline-flex h-7 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-[12px] font-medium text-slate-700 hover:bg-slate-50 transition-colors"
        >
          <span>{modeKesiapan ? "Tutup Mode Kesiapan" : "Mode Kesiapan"}</span>
        </button>
      </div>

      {modeKesiapan && <PanelKesiapan ringkasan={kesiapan} />}

      {menunggu > 0 && (
        <Callout icon="🗂️" tone="yellow">
          <p className="text-[13px] text-yellow-950">
            Ada <strong>{menunggu} log harian</strong> di {LABEL_PERIODE[props.periode]} yang masih berstatus{" "}
            <strong>Menunggu RHK</strong> sehingga belum masuk hitungan Realisasi.{" "}
            <Link
              href={props.periode === "Tahunan" ? `/log/petakan?tahun=${props.tahun}` : `/log?tw=${props.periode}`}
              className="font-medium text-blue-700 hover:underline"
            >
              Hubungkan dengan RHK sekarang →
            </Link>
          </p>
        </Callout>
      )}

      {props.kredit != null && !kreditHabis && (
        <p className="text-[12px] text-slate-600">
          Saldo {props.kredit.toLocaleString("id-ID")} kredit. Menyusun semua {props.rhk.length} RHK biasanya memakai sekitar{" "}
          {perkiraanSusun} kredit (atau gunakan tombol <strong>Susun dengan AI</strong> pada baris RHK tertentu saja).
          {props.kredit < PERKIRAAN_KREDIT.realisasi && " Kredit Anda mungkin tidak cukup."}
        </p>
      )}

      {auditKualitas &&
        (auditKualitas.hasil.duplikatIds.size > 0 || auditKualitas.hasil.tanpaBuktiIds.size > 0) && (
          <Callout icon="🔎" tone="yellow">
            <p className="text-[13px] text-yellow-950">
              {auditKualitas.evaluasi.mendekatiEvaluasi && auditKualitas.evaluasi.label ? (
                <>
                  <strong>{auditKualitas.evaluasi.label}:</strong>{" "}
                </>
              ) : (
                <>
                  <strong>Pemeriksaan kualitas data {LABEL_PERIODE[props.periode]}:</strong>{" "}
                </>
              )}
              {auditKualitas.hasil.duplikatIds.size > 0 && (
                <>
                  terdeteksi <strong>{auditKualitas.hasil.duplikatIds.size} log kemungkinan duplikat</strong>
                </>
              )}
              {auditKualitas.hasil.duplikatIds.size > 0 && auditKualitas.hasil.tanpaBuktiIds.size > 0 && " dan "}
              {auditKualitas.hasil.tanpaBuktiIds.size > 0 && (
                <>
                  <strong>{auditKualitas.hasil.tanpaBuktiIds.size} log tanpa bukti dukung</strong>
                </>
              )}
              . Periksa sebelum menyusun narasi realisasi agar hasil lebih akurat.{" "}
              {auditKualitas.hasil.duplikatIds.size > 0 && (
                <Link
                  href={`/log?${props.periode === "Tahunan" ? "tw=semua" : `tw=${props.periode}`}&jenis=Duplikat`}
                  className="font-medium text-blue-700 hover:underline mr-3"
                >
                  Tinjau duplikat →
                </Link>
              )}
              {auditKualitas.hasil.tanpaBuktiIds.size > 0 && (
                <Link
                  href={`/log?${props.periode === "Tahunan" ? "tw=semua" : `tw=${props.periode}`}&jenis=TanpaBukti`}
                  className="font-medium text-blue-700 hover:underline"
                >
                  Lengkapi bukti dukung →
                </Link>
              )}
            </p>
          </Callout>
        )}

      {kreditHabis && <KreditHabis pesan={kreditHabis} waAdmin={props.waAdmin ?? null} telegramAdmin={props.telegramAdmin ?? null} />}

      {galat && (
        <Callout icon="⚠️" tone="red">
          <p className="text-[13px] text-red-700">{galat}</p>
        </Callout>
      )}

      {berjalan && sudahAdaDraf && (
        <Callout icon="ℹ️" tone="yellow">
          <p className="text-[13px] text-yellow-900">
            Periode ini belum berakhir; draf realisasi bersifat sementara (disusun s.d. hari ini).
          </p>
        </Callout>
      )}

      {semuaKekurangan.length > 0 && (
        <Callout icon="⚠️" tone="yellow">
          <p className="font-semibold text-[13px] text-yellow-950">Kekurangan yang perlu dilengkapi:</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[13px] text-yellow-900">
            {semuaKekurangan.map((k, i) => (
              <li key={i}>{k}</li>
            ))}
          </ul>
        </Callout>
      )}

      {/* Cari dan saring RHK */}
      {props.rhk.length > 3 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-sm flex-1" role="search">
            <Search className="pointer-events-none absolute left-2.5 top-2 size-4 text-slate-400" />
            <input
              type="search"
              value={cari}
              onChange={(e) => {
                setCari(e.target.value);
                tulisUrl(e.target.value, status);
              }}
              placeholder="Cari kode atau judul RHK…"
              aria-label="Cari RHK"
              className={`${inputClass} h-8 pl-8 text-[13px]`}
            />
          </div>
          <div className="flex items-center gap-1 text-[13px]">
            {(Object.keys(STATUS_SARING) as StatusSaring[]).map((st) => (
              <button
                key={st}
                type="button"
                aria-pressed={status === st}
                onClick={() => {
                  setStatus(st);
                  tulisUrl(cari, st);
                }}
                className={`rounded-full px-2.5 py-1 ${
                  status === st ? "bg-blue-50 font-medium text-blue-800" : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {STATUS_SARING[st]}
              </button>
            ))}
          </div>
        </div>
      )}
      {(cari.trim() || status !== "semua") && (
        <p className="-mt-2 px-1 text-[13px] text-slate-500">
          Menampilkan <strong className="text-slate-800">{jumlahTampil}</strong> dari {props.rhk.length} RHK.{" "}
          <button
            type="button"
            onClick={() => {
              setCari("");
              setStatus("semua");
              tulisUrl("", "semua");
            }}
            className="text-blue-600 hover:underline"
          >
            Hapus filter
          </button>
        </p>
      )}

      {/* RHK Cards */}
      <div className="space-y-4">
        {props.rhk.map((r) => (
          <div key={r.id} id={`rhk-${r.code}`} className="scroll-mt-20" hidden={!tampilKartu(r)}>
            <KartuRealisasi
              rhk={r}
              logsRhk={props.logsByRhk?.[r.id] ?? []}
              item={drafItems[r.code] ?? null}
              sedangDisusun={Boolean(sibukRhk[r.code]) || (sibukSemua && !drafItems[r.code])}
              pesanProgres={tahapRhk[r.code] ?? null}
              tersimpan={tersimpan[r.id] ?? ""}
              umpanBalik={umpanBalikMap[r.id] ?? { teks: "", ditindaklanjuti: false }}
              nonaktif={nonaktifIds.has(r.id)}
              folderUtama={props.folderUtama ?? null}
              periode={props.periode}
              tahun={props.tahun}
              onTersimpan={(teks) => setTersimpan((t) => ({ ...t, [r.id]: teks }))}
              onUmpanBalikTersimpan={(u) => setUmpanBalikMap((prev) => ({ ...prev, [r.id]: u }))}
              onNarasiAktifChange={handleNarasiAktifChange}
              onSusunAi={() => susunBaris(r.code)}
              onItem={(it) => setDrafItems((prev) => ({ ...prev, [r.code]: it }))}
              onBatalDraf={() =>
                setDrafItems((prev) => {
                  const next = { ...prev };
                  delete next[r.code];
                  return next;
                })
              }
              onKotorChange={(kotor) =>
                setKotorCodes((prev) => (prev[r.code] === kotor ? prev : { ...prev, [r.code]: kotor }))
              }
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function KartuRealisasi(props: {
  rhk: Rhk;
  logsRhk: LogRingkasRealisasi[];
  item: Item | null;
  sedangDisusun?: boolean;
  pesanProgres?: string | null;
  tersimpan: string;
  umpanBalik: { teks: string; ditindaklanjuti: boolean };
  nonaktif: boolean;
  folderUtama?: string | null;
  periode: Periode;
  tahun: number;
  onTersimpan: (teks: string) => void;
  onUmpanBalikTersimpan: (umpanBalik: { teks: string; ditindaklanjuti: boolean }) => void;
  onNarasiAktifChange: (rhkId: string, teks: string) => void;
  onSusunAi: () => void;
  onItem: (item: Item) => void;
  onBatalDraf: () => void;
  onKotorChange: (kotor: boolean) => void;
}) {
  const { rhk, logsRhk, item, onKotorChange, onNarasiAktifChange } = props;
  const [teks, setTeks] = useState(item?.narasi ?? props.tersimpan ?? "");
  const [drafItemAsal, setDrafItemAsal] = useState<Item | null>(item);
  const [tersimpanAsal, setTersimpanAsal] = useState(props.tersimpan);
  const [sibukSimpan, setSibukSimpan] = useState(false);
  const [sibukUmpanBalik, setSibukUmpanBalik] = useState(false);
  const [konfirmasiTimpa, setKonfirmasiTimpa] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [logDipilihId, setLogDipilihId] = useState<string | null>(null);
  const [tampilSemuaLog, setTampilSemuaLog] = useState(false);
  const { tampilToast } = useToast();

  // Draf baru dari AI menggantikan isi editor, kecuali saat periode ini kosong log dan sudah ada teks tersimpan.
  if (item && item !== drafItemAsal) {
    setDrafItemAsal(item);
    if (item.kondisi === "dikosongkan" && !item.narasi.trim() && props.tersimpan.trim()) {
      setTeks(props.tersimpan);
    } else {
      setTeks(item.narasi);
    }
  } else if (!item && drafItemAsal !== null) {
    setDrafItemAsal(null);
  }
  if (!item && props.tersimpan !== tersimpanAsal) {
    setTersimpanAsal(props.tersimpan);
    setTeks(props.tersimpan);
  }

  const kotor = teks !== props.tersimpan && (teks.trim().length > 0 || props.tersimpan.length > 0);
  const mengosongkan = Boolean(props.tersimpan) && !teks.trim();
  useEffect(() => {
    onKotorChange(kotor);
  }, [kotor, onKotorChange]);

  useEffect(() => {
    onNarasiAktifChange(rhk.id, teks);
  }, [rhk.id, teks, onNarasiAktifChange]);

  const audit = useMemo(
    () =>
      auditKonsistensiRhk({
        rhk,
        logs: logsRhk,
        narasi: teks,
        periode: props.periode,
        folderUtama: props.folderUtama ?? null,
        nonaktif: props.nonaktif,
        umpanBalik: props.umpanBalik,
      }),
    [rhk, logsRhk, teks, props.periode, props.folderUtama, props.nonaktif, props.umpanBalik],
  );

  async function simpanUmpanBalik(teksUmpan: string, ditindaklanjuti: boolean) {
    setSibukUmpanBalik(true);
    try {
      const res = await fetch("/api/realisasi/simpan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rhkId: rhk.id,
          periode: props.periode,
          tahun: props.tahun,
          teks: props.tersimpan,
          umpanBalikAtasan: teksUmpan,
          umpanBalikDitindaklanjuti: ditindaklanjuti,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.galat ?? "Gagal menyimpan catatan umpan balik.");
      props.onUmpanBalikTersimpan({ teks: teksUmpan, ditindaklanjuti });
      tampilToast(`Catatan umpan balik ${rhk.code} tersimpan.`);
    } finally {
      setSibukUmpanBalik(false);
    }
  }

  function batalkanDraf() {
    props.onBatalDraf();
    setDrafItemAsal(null);
    setTeks(props.tersimpan);
    setGalat(null);
    tampilToast(`Draf ${rhk.code} dibatalkan.`);
  }

  async function eksekusiSimpan() {
    const teksSimpan = teks.trim() ? teks : "";
    setGalat(null);
    setSibukSimpan(true);
    try {
      const res = await fetch("/api/realisasi/simpan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rhkId: rhk.id, periode: props.periode, tahun: props.tahun, teks: teksSimpan }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.galat ?? "Gagal menyimpan.");
      setTeks(teksSimpan);
      setTersimpanAsal(teksSimpan);
      props.onTersimpan(teksSimpan);
      setKonfirmasiTimpa(false);
      tampilToast(teksSimpan ? `Realisasi ${rhk.code} tersimpan.` : `Realisasi ${rhk.code} dikosongkan.`);
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal menyimpan.");
      setKonfirmasiTimpa(false);
    } finally {
      setSibukSimpan(false);
    }
  }

  function simpan() {
    if (props.tersimpan) {
      setKonfirmasiTimpa(true);
      return;
    }
    void eksekusiSimpan();
  }

  const adaPeringatanBukti = teks.includes("⚠");
  const narasiDasar = teks.trim() ? teks : props.tersimpan;
  const logTerpilih = logsRhk.find((l) => l.id === logDipilihId) ?? null;
  const pilTampil = tampilSemuaLog ? logsRhk : logsRhk.slice(0, MAKS_PIL_LOG);
  const sisaLog = logsRhk.length - pilTampil.length;

  async function kirimChat(pesan: string, riwayat: RiwayatChat[]) {
    const res = await fetch("/api/realisasi/revisi", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ periode: props.periode, tahun: props.tahun, rhkCode: rhk.code, narasi: narasiDasar, pesan, riwayat }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.galat ?? "Gagal memperbaiki narasi.");
    props.onItem(json.item);
    return {
      balasan: json.balasan,
      tambahan: <p className="text-[12px] text-emerald-800">Narasi di editor sudah diganti. Periksa, lalu simpan.</p>,
    };
  }

  const judulRhk = judulTampilRhk(rhk.title, rhk.shortTitle);

  return (
    <div
      id={`rhk-${rhk.code}`}
      className={`scroll-mt-20 rounded-lg border bg-white p-4 transition-colors ${
        props.sedangDisusun
          ? "border-blue-300 ring-1 ring-blue-100"
          : "border-slate-200 hover:border-slate-300"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <Tag color={rhk.jenis === "Tambahan" ? "orange" : "default"}>{rhk.code}</Tag>
          <span className="font-semibold text-[14px] text-slate-800">
            {judulRhk.utama}
          </span>
          {item && <Tag color={WARNA_KONDISI[item.kondisi]}>{item.kondisi}</Tag>}
          {props.tersimpan && !kotor && (
            <span className="inline-flex items-center gap-1 text-[12px] font-medium text-green-700">
              <Check className="size-3.5" />
              <span>Sudah Tersimpan</span>
            </span>
          )}
          {kotor && <Tag color="yellow">Belum disimpan</Tag>}
        </div>

        <Button
          type="button"
          variant="white"
          size="sm"
          loading={Boolean(props.sedangDisusun)}
          disabled={Boolean(props.sedangDisusun) || sibukSimpan}
          onClick={props.onSusunAi}
          aria-label={
            props.sedangDisusun
              ? undefined
              : item || props.tersimpan
                ? `Susun ulang ${rhk.code} dengan AI`
                : `Susun ${rhk.code} dengan AI`
          }
          className="h-7 gap-1.5 text-[12px]"
        >
          {!props.sedangDisusun && <Sparkles className="size-3.5 text-blue-700" aria-hidden />}
          <span>
            {props.sedangDisusun
              ? (props.pesanProgres || "Menyusun…")
              : item || props.tersimpan
                ? `Susun ulang ${rhk.code}`
                : `Susun ${rhk.code} dengan AI`}
          </span>
        </Button>
      </div>

      {judulRhk.subjudul && (
        <p className="mt-2 text-[12px] text-slate-500 line-clamp-1">{judulRhk.subjudul}</p>
      )}

      {/* Tombol-tombol kecil log harian yang terhubung dengan RHK ini */}
      <div className="mt-3 rounded-md border border-slate-200/80 bg-slate-50/60 p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-slate-600">
          <span className="font-medium text-slate-700">Log harian terhubung ({logsRhk.length})</span>
          {logsRhk.length === 0 && <span className="text-[11px] text-slate-500">Belum ada log kerja di periode ini</span>}
        </div>
        {logsRhk.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {pilTampil.map((l) => {
              const aktif = logDipilihId === l.id;
              return (
                <button
                  key={l.id}
                  type="button"
                  aria-pressed={aktif}
                  onClick={() => setLogDipilihId(aktif ? null : l.id)}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] transition-colors ${
                    aktif
                      ? "border-blue-600 bg-blue-50 font-medium text-blue-800"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <span className="font-mono text-[10px] text-slate-500">{l.tanggal.slice(5)}</span>
                  <span className="max-w-[180px] truncate">{l.nama_aktivitas}</span>
                </button>
              );
            })}
            {sisaLog > 0 && (
              <button
                type="button"
                onClick={() => setTampilSemuaLog(true)}
                className="rounded-full border border-dashed border-slate-300 bg-white px-2.5 py-0.5 text-[11px] text-slate-600 hover:bg-slate-50"
              >
                +{sisaLog} lainnya
              </button>
            )}
          </div>
        )}

        {logTerpilih && (
          <div className="mt-2 rounded-md border border-blue-200 bg-white p-2.5 text-[12px]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] text-slate-500">{logTerpilih.tanggal}</span>
                  <span className="font-semibold text-slate-800">{logTerpilih.nama_aktivitas}</span>
                </div>
                {logTerpilih.indikator_teks && (
                  <p className="mt-1 text-[11px] font-medium text-slate-700">
                    Output SKP: {logTerpilih.indikator_teks}
                  </p>
                )}
                <p className="mt-1 whitespace-pre-wrap text-slate-700">{logTerpilih.deskripsi}</p>
                {(() => {
                  const daftarBukti = [...new Set([...logTerpilih.dokumen_pendukung, ...(logTerpilih.link_bukti ? [logTerpilih.link_bukti] : [])].map((s) => s.trim()).filter(Boolean))];
                  return (
                    <p className="mt-1 text-[11px] text-slate-500">
                      Output: {logTerpilih.kuantitas ?? 1} {logTerpilih.satuan || "Kegiatan"}
                      {daftarBukti.length > 0 && ` · Bukti: ${daftarBukti.join("; ")}`}
                    </p>
                  );
                })()}
              </div>
              <button
                type="button"
                aria-label="Tutup pratinjau log"
                onClick={() => setLogDipilihId(null)}
                className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="size-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Editor manual selalu aktif */}
      <div className="mt-3 space-y-2.5">
        <label className="block text-[13px]">
          <span className="font-medium text-slate-700">
            {item
              ? item.kondisi === "dikosongkan"
                ? item.narasi.trim()
                  ? "Alasan tidak aktif (dari Anda):"
                  : props.tersimpan
                    ? "Narasi Realisasi Tersimpan (tidak ada log terhubung di periode ini):"
                    : "Tidak ada log terhubung di periode ini:"
                : "Draf Baru Hasil Susunan AI:"
              : props.tersimpan
                ? "Narasi Realisasi Tersimpan (Edit Manual):"
                : `Narasi Realisasi ${rhk.code} (Edit Manual):`}
          </span>
          <textarea
            value={teks}
            onChange={(e) => setTeks(e.target.value)}
            rows={4}
            placeholder={`Tulis realisasi ${rhk.code} secara manual atau klik "Susun dengan AI" di pojok kanan kartu…`}
            className="mt-1.5 w-full rounded-md border border-slate-200 bg-white p-3 font-mono text-[13px] leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </label>

        {item && item.kondisi === "dikosongkan" && !item.narasi.trim() && props.tersimpan.trim() && teks === props.tersimpan && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-[12px] text-slate-700">
            <span>Tidak ada log harian pada periode ini. Narasi tersimpan tetap dipertahankan.</span>
            <button
              type="button"
              onClick={() => setTeks("")}
              className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[11.5px] font-medium text-slate-700 hover:bg-slate-100"
            >
              Kosongkan editor
            </button>
          </div>
        )}

        <div className="flex items-center justify-between text-[12px] text-slate-500">
          <span>{teks.length} karakter</span>
          {item?.jejak && <span>Sumber data: {item.jejak}</span>}
        </div>

        {item && item.peringatan.length > 0 && (
          <div className="rounded-md border border-amber-200 bg-amber-50 p-2.5 text-[12px] text-amber-900">
            {item.peringatan.map((p, i) => (
              <div key={i} className="flex items-start gap-1.5">
                <AlertCircle className="size-3.5 text-amber-600 shrink-0 mt-0.5" />
                <span>{p}</span>
              </div>
            ))}
          </div>
        )}

        {adaPeringatanBukti && (
          <p className="text-[12px] text-amber-800">
            Narasi masih memuat tanda ⚠. Lengkapi tautan bukti atau sesuaikan sebelum disalin ke e-SKP.
          </p>
        )}

        <PanelAuditKonsistensi
          audit={audit}
          periode={props.periode}
          umpanBalik={props.umpanBalik}
          sedangSimpanUmpan={sibukUmpanBalik}
          onSimpanUmpanBalik={simpanUmpanBalik}
        />

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button
            type="button"
            variant="blue"
            size="sm"
            onClick={simpan}
            disabled={sibukSimpan || !kotor}
            className="h-8 gap-1.5 text-[13px]"
          >
            <Save className="size-3.5" />
            <span>
              {sibukSimpan
                ? "Menyimpan…"
                : mengosongkan
                  ? "Kosongkan realisasi"
                  : props.tersimpan
                    ? "Simpan (timpa)"
                    : "Simpan"}
            </span>
          </Button>
          {(Boolean(item) || kotor) && (
            <Button
              type="button"
              variant="white"
              size="sm"
              onClick={batalkanDraf}
              disabled={sibukSimpan || Boolean(props.sedangDisusun)}
              className="h-8 gap-1.5 text-[13px]"
            >
              <X className="size-3.5" aria-hidden="true" />
              <span>Batal</span>
            </Button>
          )}
          {teks.trim() && (
            <TombolSalinDenganAudit nilai={teks} label={`realisasi ${rhk.code}`} audit={audit} />
          )}
          {galat && <span className="text-[13px] text-red-600">{galat}</span>}
        </div>
      </div>

      <DialogKonfirmasi
        open={konfirmasiTimpa}
        onOpenChange={setKonfirmasiTimpa}
        judul={mengosongkan ? `Kosongkan realisasi ${rhk.code}?` : `Timpa realisasi ${rhk.code}?`}
        pesan={
          mengosongkan
            ? "Narasi realisasi yang tersimpan untuk RHK ini pada periode ini akan dikosongkan."
            : "Narasi realisasi yang sudah tersimpan untuk RHK ini akan diganti dengan teks di editor."
        }
        labelKonfirmasi={mengosongkan ? "Ya, Kosongkan" : "Ya, Timpa"}
        varianKonfirmasi="blue"
        sibuk={sibukSimpan}
        onKonfirmasi={eksekusiSimpan}
      />

      {narasiDasar.trim() !== "" && (
        <div className="mt-3">
          <PanelChat
            ringkas
            judul={`Perbaiki narasi ${rhk.code} lewat chat`}
            placeholder="Mis. perpendek jadi 2 kalimat, atau: SK penugasan nomor 12/UN/2026 sudah terbit"
            contoh={["Perpendek narasinya", "Jangan tulis persentase", "Tegaskan bukti hasilnya"]}
            sibukTeks="AI sedang menyusun ulang narasi…"
            onKirim={kirimChat}
          />
        </div>
      )}
    </div>
  );
}
