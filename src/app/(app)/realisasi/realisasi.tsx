"use client";

import React, { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { cocokTeks } from "@/lib/saring-log";
import type { ItemRealisasi } from "@/lib/ai/realisasi";
import { LABEL_PERIODE, PERIODE, type Periode } from "@/lib/periode";
import { TombolSalin } from "@/components/tombol-salin";
import { PanelChat, type RiwayatChat } from "@/components/panel-chat";
import { KreditHabis } from "@/components/kredit-habis";
import { usePenjagaPerubahan } from "@/components/penjaga-perubahan";
import { useToast } from "@/components/toast";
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
import { Sparkles, AlertCircle, Save, Check, Search, FileDown } from "lucide-react";

type Rhk = {
  id: string;
  code: string;
  shortTitle: string;
  title?: string;
  jenis?: "Utama" | "Tambahan";
};

type Item = ItemRealisasi;

const STATUS_SARING = { semua: "Semua", belum: "Belum tersimpan", tersimpan: "Tersimpan" } as const;
type StatusSaring = keyof typeof STATUS_SARING;

const WARNA_KONDISI: Record<Item["kondisi"], TagColor> = {
  terisi: "green",
  "perlu bukti": "yellow",
  dikosongkan: "gray",
};

export function Realisasi(props: {
  periode: Periode;
  tahun: number;
  rhk: Rhk[];
  tersimpan: Record<string, string>;
  waAdmin?: string | null;
  telegramAdmin?: string | null;
  /** Saldo kredit saat halaman dimuat. */
  kredit?: number | null;
}) {
  const router = useRouter();
  const [tersimpan, setTersimpan] = useState(props.tersimpan);
  const [drafItems, setDrafItems] = useState<Record<string, ItemRealisasi>>({});
  const [berjalan, setBerjalan] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [progressTeks, setProgressTeks] = useState<string | null>(null);
  const [kreditHabis, setKreditHabis] = useState<string | null>(null);
  const [kotorCodes, setKotorCodes] = useState<Record<string, boolean>>({});

  const adaNarasiBelumDisimpan = Object.values(kotorCodes).some(Boolean);
  const { navigasiDenganPenjaga } = usePenjagaPerubahan({
    aktif: sibuk || adaNarasiBelumDisimpan,
    judul: sibuk ? "Penyusunan realisasi masih berjalan" : "Narasi realisasi belum disimpan",
    pesan: sibuk
      ? "AI masih menyusun draf narasi realisasi per RHK. Jika Anda meninggalkan halaman sekarang, hasilnya bisa terputus."
      : "Masih ada draf narasi realisasi hasil AI atau suntingan Anda yang belum disimpan.",
    labelTetap: "Lanjutkan menyunting",
  });

  // Cari dan saring kartu; disimpan di URL tanpa memuat ulang data.
  const params = useSearchParams();
  const [cari, setCari] = useState(() => (params.get("cari") ?? "").slice(0, 100));
  const [status, setStatus] = useState<StatusSaring>(() => {
    const s = params.get("status");
    return s && s in STATUS_SARING ? (s as StatusSaring) : "semua";
  });
  const tulisUrl = (c: string, st: StatusSaring) => {
    const q = new URLSearchParams(window.location.search);
    if (c.trim()) q.set("cari", c.trim());
    else q.delete("cari");
    if (st !== "semua") q.set("status", st);
    else q.delete("status");
    window.history.replaceState(null, "", `${window.location.pathname}${q.size ? `?${q}` : ""}`);
  };
  const tampilKartu = (r: Rhk) =>
    cocokTeks(cari, r.code, r.shortTitle, r.title) &&
    (status === "semua" || (status === "tersimpan") === Boolean(tersimpan[r.id]));
  const jumlahTampil = props.rhk.filter(tampilKartu).length;

  async function susun() {
    setGalat(null);
    setKreditHabis(null);
    setSibuk(true);
    let berhenti = false;
    const putaranId = crypto.randomUUID();
    const total = props.rhk.length;
    let selesaiCount = 0;
    setProgressTeks(`0 dari ${total} RHK selesai`);

    const antrean = [...props.rhk];
    const gagalList: string[] = [];

    async function worker() {
      while (antrean.length > 0 && !berhenti) {
        const rhk = antrean.shift();
        if (!rhk) break;

        try {
          const res = await fetch("/api/realisasi", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              periode: props.periode,
              tahun: props.tahun,
              rhkCode: rhk.code,
              putaranId,
            }),
          });
          const json = await res.json();
          if (res.status === 402 && json.kreditHabis) {
            // Kredit habis di tengah putaran: hentikan antrean, RHK yang sudah tersusun tetap tampil.
            berhenti = true;
            setKreditHabis(json.galat);
            continue;
          }
          if (!res.ok) throw new Error(json.galat ?? `Gagal untuk ${rhk.code}`);
          setDrafItems((prev) => ({ ...prev, [rhk.code]: json.item }));
          if (json.berjalan) setBerjalan(true);
        } catch (err) {
          gagalList.push(`${rhk.code}: ${err instanceof Error ? err.message : "Gagal"}`);
        } finally {
          selesaiCount++;
          setProgressTeks(`${selesaiCount} dari ${total} RHK selesai`);
        }
      }
    }

    // Jalankan maksimal 3 bersamaan
    const pool = Array.from({ length: Math.min(3, antrean.length) }, () => worker());
    await Promise.all(pool);

    if (gagalList.length > 0) {
      setGalat(`Beberapa RHK gagal: ${gagalList.join("; ")}`);
    }
    setSibuk(false);
    setProgressTeks(null);
    router.refresh();
  }

  const perkiraanSusun = props.rhk.length * 8;
  const semuaKekurangan = Object.values(drafItems).flatMap((it) => it.kekurangan ?? []);
  const sudahAdaDraf = Object.keys(drafItems).length > 0;

  return (
    <div className="space-y-5">
      <PageHeader
        icon="📊"
        title={`Realisasi ${props.tahun}`}
        description={`Penyusunan narasi realisasi capaian periodik dari kumpulan log harian untuk ${LABEL_PERIODE[props.periode]}.`}
        actions={
          (
            <div className="flex flex-wrap items-center gap-2">
              {sibuk && progressTeks && (
                <span className="text-[13px] font-medium text-blue-700">{progressTeks}</span>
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
                onClick={susun}
                loading={sibuk}
                className="h-8 gap-1.5 text-[13px]"
              >
                {!sibuk && <Sparkles className="size-3.5" />}
                <span>
                  {sibuk
                    ? progressTeks ?? "Menyusun… (maks. 3 RHK bersamaan)"
                    : sudahAdaDraf
                    ? "Susun Ulang AI"
                    : "Susun dengan AI"}
                </span>
              </Button>
            </div>
          )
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

      {props.kredit != null && !kreditHabis && (
        <p className="text-[12px] text-slate-600">
          Saldo {props.kredit.toLocaleString("id-ID")} kredit. Menyusun {props.rhk.length} RHK biasanya memakai sekitar{" "}
          {perkiraanSusun} kredit (dipotong sesuai pemakaian AI; RHK tanpa log tidak memakai kredit).
          {props.kredit < PERKIRAAN_KREDIT.realisasi && " Kredit Anda mungkin tidak cukup."}
        </p>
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

      {/* RHK Cards: yang tidak cocok disembunyikan, bukan dilepas, supaya draf yang sedang diedit tidak hilang. */}
      <div className="space-y-4">
        {props.rhk.map((r) => (
          <div key={r.id} hidden={!tampilKartu(r)}>
            <KartuRealisasi
              rhk={r}
              item={drafItems[r.code] ?? null}
              sedangDisusun={sibuk && !drafItems[r.code]}
              tersimpan={tersimpan[r.id] ?? ""}
              periode={props.periode}
              tahun={props.tahun}
              onTersimpan={(teks) => setTersimpan((t) => ({ ...t, [r.id]: teks }))}
              onItem={(it) => setDrafItems((prev) => ({ ...prev, [r.code]: it }))}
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
  item: Item | null;
  sedangDisusun?: boolean;
  tersimpan: string;
  periode: Periode;
  tahun: number;
  onTersimpan: (teks: string) => void;
  onItem: (item: Item) => void;
  onKotorChange: (kotor: boolean) => void;
}) {
  const { rhk, item, onKotorChange } = props;
  const [teks, setTeks] = useState(item?.narasi ?? "");
  const [drafAsal, setDrafAsal] = useState(item?.narasi);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const { tampilToast } = useToast();

  // Draf baru dari AI menggantikan isi editor.
  if (item && item.narasi !== drafAsal) {
    setDrafAsal(item.narasi);
    setTeks(item.narasi);
  }

  const kotor = Boolean(item) && teks.trim().length > 0 && teks !== props.tersimpan;
  useEffect(() => {
    onKotorChange(kotor);
  }, [kotor, onKotorChange]);

  async function simpan() {
    if (props.tersimpan && !window.confirm("Timpa realisasi yang sudah tersimpan untuk RHK ini?")) {
      return;
    }
    setGalat(null);
    setSibuk(true);
    try {
      const res = await fetch("/api/realisasi/simpan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rhkId: rhk.id, periode: props.periode, tahun: props.tahun, teks }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.galat ?? "Gagal menyimpan.");
      props.onTersimpan(teks);
      tampilToast(`Realisasi ${rhk.code} tersimpan.`);
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setSibuk(false);
    }
  }

  const adaPeringatanBukti = teks.includes("⚠");
  // Chat bekerja pada narasi yang sedang dipegang: draf di editor, atau narasi tersimpan bila belum ada draf.
  const narasiDasar = item?.narasi.trim() ? teks : props.tersimpan;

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
            {rhk.shortTitle}
          </span>
          {item && (
            <Tag color={WARNA_KONDISI[item.kondisi]}>
              {item.kondisi}
            </Tag>
          )}
        </div>

        {props.tersimpan && (
          <div className="flex items-center gap-2">
            <span className="text-[12px] font-medium text-green-700 inline-flex items-center gap-1">
              <Check className="size-3.5" />
              <span>Sudah Tersimpan</span>
            </span>
          </div>
        )}
      </div>

      {rhk.title && rhk.title !== rhk.shortTitle && (
        <p className="mt-2 text-[12px] text-slate-500 line-clamp-1">{rhk.title}</p>
      )}

      {/* Tersimpan block */}
      {props.tersimpan && (
        <div className="mt-3 rounded-md border border-slate-200/80 bg-slate-50/70 p-3">
          <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-slate-200/60 text-[11px] font-medium uppercase tracking-wider text-slate-500">
            <span>Narasi Realisasi Tersimpan</span>
            <TombolSalin nilai={props.tersimpan} label={`realisasi ${rhk.code}`} />
          </div>
          <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-slate-800 select-all font-mono">
            {props.tersimpan}
          </p>
        </div>
      )}

      {/* Draft editor block */}
      {item && (item.kondisi !== "dikosongkan" || item.narasi.trim() !== "") && (
        <div className="jk-fade-up mt-3 space-y-2.5">
          <label className="block text-[13px]">
            <span className="font-medium text-slate-700">
              {item.kondisi === "dikosongkan" ? "Alasan tidak aktif (dari Anda):" : "Draf Baru Hasil Susunan AI:"}
            </span>
            <textarea
              value={teks}
              onChange={(e) => setTeks(e.target.value)}
              rows={5}
              className="mt-1.5 w-full rounded-md border border-slate-200 bg-white p-3 font-mono text-[13px] leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </label>

          <div className="flex items-center justify-between text-[12px] text-slate-500">
            <span>{teks.length} karakter</span>
            {item.jejak && <span>Sumber data: {item.jejak}</span>}
          </div>

          {item.peringatan.length > 0 && (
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
              Narasi masih memuat tanda ⚠. Lengkapi tautan bukti atau sesuaikan sebelum disalin ke
              e-SKP.
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              type="button"
              variant="blue"
              size="sm"
              onClick={simpan}
              disabled={sibuk || !teks.trim() || teks === props.tersimpan}
              className="h-8 gap-1.5 text-[13px]"
            >
              <Save className="size-3.5" />
              <span>{sibuk ? "Menyimpan…" : props.tersimpan ? "Simpan (timpa)" : "Simpan"}</span>
            </Button>
            <TombolSalin nilai={teks} label={`draf ${rhk.code}`} />
            {galat && <span className="text-[13px] text-red-600">{galat}</span>}
          </div>
        </div>
      )}

      {item?.kondisi === "dikosongkan" && !item.narasi.trim() && (
        <p className="mt-3 text-[13px] text-slate-500 italic">
          Dikosongkan: tidak ada log kegiatan pada periode ini.
        </p>
      )}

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

      {!item && !props.tersimpan && (
        <p className="mt-3 text-[13px] text-slate-500 italic">
          Belum disusun. Klik &ldquo;Susun dengan AI&rdquo; di atas untuk menyusun narasi realisasi otomatis.
        </p>
      )}
    </div>
  );
}
