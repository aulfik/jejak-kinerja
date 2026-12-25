"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, FolderOpen, Sparkles } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/notion/dialog";
import { Pill, Tag, inputClass } from "@/components/notion/ui";
import { TombolSalin } from "@/components/tombol-salin";
import { tautanBukti, tautanHttpsAman, teksBukti } from "@/lib/bukti";
import { LABEL_PERIODE } from "@/lib/periode";
import { judulTampilRhk } from "@/lib/rencana";
import {
  DAFTAR_TW,
  susunPohon,
  type Kelompok,
  type LogPohon,
  type RhkPohon,
  type SimpulRhk,
  type SimpulTw,
  type TW,
} from "@/lib/pohon";

type Realisasi = { rhk_id: string; periode: string; teks: string };

const subscribeLebar = (cb: () => void) => {
  const mq = window.matchMedia("(min-width: 1024px)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
const getSnapshotLebar = () => window.matchMedia("(min-width: 1024px)").matches;

const TAG_STATUS: Record<SimpulTw["status"], { warna: "green" | "gray" | "yellow" | "default"; label: string }> = {
  tercapai: { warna: "green", label: "Ada log" },
  nonaktif: { warna: "gray", label: "Tidak aktif" },
  belum: { warna: "yellow", label: "Belum ada log" },
  mendatang: { warna: "default", label: "Belum dimulai" },
};

export function PohonKinerja({
  tahun,
  rhk,
  logs,
  nonaktif,
  realisasi,
  hariIni,
  folderUtama,
}: {
  tahun: number;
  rhk: RhkPohon[];
  logs: LogPohon[];
  nonaktif: { rhk_id: string; periode: string; alasan: string }[];
  realisasi: Realisasi[];
  hariIni: string;
  folderUtama: string | null;
}) {
  const [daftarNonaktif, setDaftarNonaktif] = useState(nonaktif);
  const [prevNonaktif, setPrevNonaktif] = useState(nonaktif);
  if (prevNonaktif !== nonaktif) {
    setPrevNonaktif(nonaktif);
    setDaftarNonaktif(nonaktif);
  }

  const pohon = useMemo(
    () => susunPohon({ rhk, logs, nonaktif: daftarNonaktif, hariIni, tahun }),
    [rhk, logs, daftarNonaktif, hariIni, tahun],
  );

  const ubahNonaktif = (rhkId: string, periode: string, alasanBaru: string | null) => {
    setDaftarNonaktif((prev) => {
      const tanpa = prev.filter((n) => !(n.rhk_id === rhkId && n.periode === periode));
      return alasanBaru !== null ? [...tanpa, { rhk_id: rhkId, periode, alasan: alasanBaru }] : tanpa;
    });
  };
  const petaRealisasi = useMemo(
    () => new Map(realisasi.filter((r) => r.teks.trim()).map((r) => [`${r.rhk_id}|${r.periode}`, r.teks])),
    [realisasi],
  );

  const [filterTw, setFilterTw] = useState<TW | "semua">("semua");
  const [hanyaKurang, setHanyaKurang] = useState(false);
  const [terbuka, setTerbuka] = useState<Record<string, boolean>>({});
  // Di layar lebar RHK terbuka semua; di ponsel tertutup supaya daftar tetap ringkas.
  const lebar = useSyncExternalStore(subscribeLebar, getSnapshotLebar, () => false);
  const [kelompokDibuka, setKelompokDibuka] = useState<{ rhk: SimpulRhk; tw: SimpulTw; kelompok: Kelompok } | null>(null);

  const totalLog = pohon.reduce((a, p) => a + p.rhk.reduce((b, r) => b + r.totalLog, 0), 0);
  const jumlahRhk = pohon.reduce((a, p) => a + p.rhk.length, 0);
  const jumlahKurang = pohon.reduce(
    (a, p) => a + p.rhk.reduce((b, r) => b + r.tw.filter((t) => t.status === "belum").length, 0),
    0,
  );

  const twTampil = (r: SimpulRhk) =>
    r.tw.filter((t) => (filterTw === "semua" || t.tw === filterTw) && (!hanyaKurang || t.status === "belum"));

  const setSemua = (buka: boolean) =>
    setTerbuka(Object.fromEntries(pohon.flatMap((p) => p.rhk.map((r) => [r.id, buka]))));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1.5">
        <Pill active={filterTw === "semua"} onClick={() => setFilterTw("semua")}>
          Semua TW
        </Pill>
        {DAFTAR_TW.map((t) => (
          <Pill key={t} active={filterTw === t} onClick={() => setFilterTw(t)}>
            {t}
          </Pill>
        ))}
        <Pill active={hanyaKurang} onClick={() => setHanyaKurang((x) => !x)} aria-pressed={hanyaKurang}>
          Hanya yang belum ada log ({jumlahKurang})
        </Pill>
        <span className="ml-auto flex gap-1">
          <button type="button" onClick={() => setSemua(true)} className="rounded px-2 py-1 text-[12px] text-slate-600 hover:bg-slate-100">
            Buka semua
          </button>
          <button type="button" onClick={() => setSemua(false)} className="rounded px-2 py-1 text-[12px] text-slate-600 hover:bg-slate-100">
            Tutup semua
          </button>
        </span>
      </div>

      {/* Akar */}
      <div className="max-w-xl rounded-lg bg-slate-100/80 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span aria-hidden>🎯</span>
            <h2 className="text-[15px] font-semibold text-slate-800">Rencana SKP {tahun}</h2>
          </div>
          {tautanHttpsAman(folderUtama) && (
            <a href={tautanHttpsAman(folderUtama)!} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[12px] text-slate-700 underline-offset-2 hover:underline">
              <FolderOpen className="size-3.5" aria-hidden />
              Folder utama
            </a>
          )}
        </div>
        <p className="mt-1 text-[13px] text-slate-600">
          {jumlahRhk} RHK · {totalLog} log terlaksana · {jumlahKurang} triwulan berjalan tanpa log
        </p>
      </div>

      <ul className="ml-3 space-y-5 border-l border-slate-200 pl-3 sm:ml-6 sm:pl-6">
        {pohon.map((p) => (
          <li key={p.nama} className="relative">
            <span className="absolute -left-3 top-3 h-px w-3 bg-slate-200 sm:-left-6 sm:w-6" aria-hidden />
            <h3 className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[13px] text-slate-700">
              <span className="text-slate-600">Pemberi penugasan:</span>
              <span className="font-semibold text-slate-800">{p.nama}</span>
              <span className="text-slate-600">· {p.rhk.length} RHK</span>
            </h3>

            <ul className="mt-3 ml-3 space-y-3 border-l border-slate-200 pl-3 sm:ml-5 sm:pl-6">
              {p.rhk.map((r) => {
                const buka = terbuka[r.id] ?? lebar;
                const daftarTw = twTampil(r);
                if (hanyaKurang && daftarTw.length === 0) return null;
                const folder = tautanBukti({}, r.link_bukti, folderUtama);
                return (
                  <li key={r.id} className="relative">
                    <span className="absolute -left-3 top-5 h-px w-3 bg-slate-200 sm:-left-6 sm:w-6" aria-hidden />
                    <div className="max-w-2xl rounded-lg border border-slate-200 bg-white">
                      <button
                        type="button"
                        onClick={() => setTerbuka((t) => ({ ...t, [r.id]: !buka }))}
                        aria-expanded={buka}
                        className="flex w-full items-start justify-between gap-3 px-3.5 py-3 text-left"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-1.5">
                            <Tag color={r.jenis === "Tambahan" ? "orange" : "default"}>{r.code}</Tag>
                            <Tag color={r.totalLog > 0 ? "green" : "gray"}>
                              {r.totalLog > 0 ? `${r.totalLog} log · ${r.totalVolume} ${r.satuan}` : "Belum ada log"}
                            </Tag>
                          </span>
                          <span className="mt-1 block text-[14px] font-semibold leading-snug text-slate-800">{judulTampilRhk(r.title, r.short_title).utama}</span>
                          {r.target_deskripsi && <span className="mt-0.5 block text-[12px] text-slate-600">Target: {r.target_deskripsi}</span>}
                        </span>
                        <ChevronDown className={`mt-1 size-4 shrink-0 text-slate-500 transition-transform ${buka ? "" : "-rotate-90"}`} aria-hidden />
                      </button>
                      {folder && tautanHttpsAman(folder.tautan) && (
                        <div className="border-t border-slate-100 px-3.5 py-1.5">
                          <a href={tautanHttpsAman(folder.tautan)!} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[12px] text-slate-700 underline-offset-2 hover:underline">
                            <FolderOpen className="size-3.5" aria-hidden />
                            {folder.sumber === "rhk" ? "Folder bukti RHK" : "Folder utama"}
                          </a>
                        </div>
                      )}
                    </div>

                    <div className="jk-collapse" data-buka={buka}>
                      <div>
                        <ul className="mt-2.5 ml-3 space-y-2 border-l border-slate-200 pl-3 sm:ml-5 sm:pl-6">
                          {daftarTw.map((t) => (
                            <SimpulTriwulan
                              key={t.tw}
                              rhk={r}
                              tw={t}
                              realisasi={petaRealisasi.get(`${r.id}|${t.tw}`) ?? null}
                              folderUtama={folderUtama}
                              onBukaKelompok={(k) => setKelompokDibuka({ rhk: r, tw: t, kelompok: k })}
                              onUbahNonaktif={(alasanBaru) => ubahNonaktif(r.id, t.tw, alasanBaru)}
                            />
                          ))}
                        </ul>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ul>

      <Dialog open={kelompokDibuka !== null} onOpenChange={(o) => !o && setKelompokDibuka(null)}>
        <DialogContent className="max-h-[85vh] max-w-[calc(100%-2rem)] overflow-y-auto p-5 md:max-w-[560px]">
          {kelompokDibuka && (
            <>
              <DialogHeader>
                <DialogTitle className="text-[16px] font-semibold text-slate-800">
                  {kelompokDibuka.rhk.code} · {kelompokDibuka.kelompok.aktivitas}
                </DialogTitle>
                <DialogDescription className="text-[13px] text-slate-600">
                  {kelompokDibuka.kelompok.bulan} · {kelompokDibuka.kelompok.logs.length} log ({kelompokDibuka.kelompok.volume}{" "}
                  {kelompokDibuka.kelompok.satuan})
                </DialogDescription>
              </DialogHeader>
              <ul className="mt-3 space-y-2.5">
                {kelompokDibuka.kelompok.logs.map((l) => {
                  const bukti = teksBukti(l, kelompokDibuka.rhk.link_bukti, folderUtama);
                  return (
                    <li key={l.id} className="rounded-md border border-slate-200 p-3 text-[13px]">
                      <div className="text-[12px] text-slate-600">{l.tanggal}</div>
                      <div className="font-medium text-slate-800">{l.nama_aktivitas}</div>
                      {l.indikator_teks && <div className="mt-0.5 text-[12px] font-medium text-slate-600">Output SKP: {l.indikator_teks}</div>}
                      <p className="mt-1 text-slate-700">{l.deskripsi}</p>
                      {bukti && (
                        <div className="mt-1.5 flex items-start justify-between gap-2 text-[12px] text-slate-600">
                          <span className="min-w-0 break-all">Bukti: {bukti}</span>
                          <TombolSalin nilai={bukti} label="bukti" />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SimpulTriwulan({
  rhk,
  tw,
  realisasi,
  folderUtama,
  onBukaKelompok,
  onUbahNonaktif,
}: {
  rhk: SimpulRhk;
  tw: SimpulTw;
  realisasi: string | null;
  folderUtama: string | null;
  onBukaKelompok: (k: Kelompok) => void;
  onUbahNonaktif: (alasan: string | null) => void;
}) {
  const s = TAG_STATUS[tw.status];
  const narasiSiap = Boolean(realisasi?.trim());
  const kurangBukti = tw.logs.filter((l) => !teksBukti(l, rhk.link_bukti, folderUtama)).length;
  const latar =
    tw.status === "tercapai" ? "bg-white" : tw.status === "belum" ? "bg-yellow-50/60 border-yellow-200" : "bg-slate-50";
  return (
    <li className="relative">
      <span className="absolute -left-3 top-5 h-px w-3 bg-slate-200 sm:-left-6 sm:w-6" aria-hidden />
      <div className={`max-w-xl rounded-lg border border-slate-200 px-3 py-2.5 ${latar}`}>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[13px] font-medium text-slate-800">{LABEL_PERIODE[tw.tw]}</span>
          <Tag color={s.warna}>
            {tw.status === "tercapai" ? `${tw.logs.length} log · ${tw.volume} ${tw.satuan}` : s.label}
          </Tag>
          {tw.status !== "mendatang" && tw.status !== "nonaktif" && (
            <>
              <Tag color={narasiSiap ? "green" : "yellow"}>{narasiSiap ? "Narasi ✓" : "Narasi belum"}</Tag>
              {tw.logs.length > 0 && (
                <Tag color={kurangBukti === 0 ? "green" : "yellow"}>
                  {kurangBukti === 0 ? "Bukti ✓" : `${kurangBukti} tanpa bukti`}
                </Tag>
              )}
            </>
          )}
        </div>

        {tw.status === "nonaktif" && <p className="mt-1 text-[12px] italic text-slate-700">{tw.alasan}</p>}
        {tw.status === "belum" && <p className="mt-1 text-[12px] text-yellow-900">Triwulan berjalan/selesai tanpa log untuk RHK ini.</p>}

        {tw.kelompok.length > 0 && (
          <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {tw.kelompok.map((k) => (
              <button
                key={k.kunci}
                type="button"
                onClick={() => onBukaKelompok(k)}
                className="rounded-md bg-white px-2.5 py-1.5 text-left shadow-[0_0_0_1px_rgba(15,15,15,0.08)] hover:bg-slate-50"
              >
                <span className="block text-[11px] text-slate-600">{k.bulan}</span>
                <span className="block truncate text-[13px] font-medium text-slate-800">{k.aktivitas}</span>
                <span className="block text-[12px] text-slate-600">
                  {k.logs.length}× ({k.volume} {k.satuan})
                </span>
              </button>
            ))}
          </div>
        )}

        <div className="mt-2 flex flex-wrap items-center gap-2">
          {tw.status !== "mendatang" && (
            <Link
              href={`/realisasi?periode=${tw.tw}#rhk-${rhk.code}`}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[12px] text-slate-700 hover:bg-slate-50"
            >
              <Sparkles className="size-3" aria-hidden />
              {realisasi ? "Buka realisasi" : "Susun realisasi"}
            </Link>
          )}
          {realisasi && <TombolSalin nilai={realisasi} label={`realisasi ${rhk.code} ${tw.tw}`} />}
          {tw.status === "belum" && (
            <Link href="/catat" className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[12px] text-slate-700 hover:bg-slate-50">
              Catat kegiatan
            </Link>
          )}
          <TandaNonaktif rhk={rhk} tw={tw} onUbahNonaktif={onUbahNonaktif} />
        </div>
      </div>
    </li>
  );
}

function TandaNonaktif({
  rhk,
  tw,
  onUbahNonaktif,
}: {
  rhk: SimpulRhk;
  tw: SimpulTw;
  onUbahNonaktif: (alasan: string | null) => void;
}) {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [alasan, setAlasan] = useState(tw.alasan ?? "");
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  // RHK yang sudah punya log tidak perlu ditandai tidak aktif.
  if (tw.status === "tercapai") return null;

  async function kirim(metode: "POST" | "DELETE") {
    setSibuk(true);
    setGalat(null);
    const res = await fetch(
      metode === "DELETE" ? `/api/rhk/${rhk.id}/nonaktif?periode=${tw.tw}` : `/api/rhk/${rhk.id}/nonaktif`,
      {
        method: metode,
        headers: { "Content-Type": "application/json" },
        body: metode === "POST" ? JSON.stringify({ periode: tw.tw, alasan }) : undefined,
      },
    ).catch(() => null);
    setSibuk(false);
    if (!res?.ok) {
      const data = await res?.json().catch(() => ({}));
      setGalat(data?.galat ?? "Gagal menyimpan. Coba lagi.");
      return;
    }
    onUbahNonaktif(metode === "POST" ? alasan.trim() : null);
    setBuka(false);
    router.refresh();
  }

  if (tw.status === "nonaktif" && !buka) {
    return (
      <>
        <button type="button" onClick={() => setBuka(true)} className="rounded px-2 py-1 text-[12px] text-slate-600 hover:bg-slate-100">
          Ubah alasan
        </button>
        <button type="button" disabled={sibuk} onClick={() => kirim("DELETE")} className="rounded px-2 py-1 text-[12px] text-slate-600 hover:bg-slate-100">
          Aktifkan lagi
        </button>
        {galat && <span role="alert" className="text-[12px] text-red-700">{galat}</span>}
      </>
    );
  }

  if (!buka) {
    return (
      <button
        type="button"
        onClick={() => setBuka(true)}
        className="rounded px-2 py-1 text-[12px] text-slate-600 hover:bg-slate-100"
      >
        Tandai tidak aktif<span className="sr-only">{` (${rhk.code} ${tw.tw})`}</span>
      </button>
    );
  }

  return (
    <form
      className="w-full space-y-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        kirim("POST");
      }}
    >
      <label className="block text-[12px] font-medium text-slate-700">
        Alasan {rhk.code} tidak aktif di {tw.tw}
        <input
          value={alasan}
          onChange={(e) => setAlasan(e.target.value)}
          maxLength={300}
          placeholder="mis. Belum ada penugasan mahasiswa bimbingan"
          className={`${inputClass} mt-1`}
        />
      </label>
      <p className="text-[11px] text-slate-600">Alasan ini dipakai apa adanya sebagai realisasi bila tidak ada log.</p>
      {galat && (
        <p role="alert" className="text-[12px] text-red-700">
          {galat}
        </p>
      )}
      <div className="flex gap-2">
        <button type="submit" disabled={sibuk} className="rounded-md bg-blue-700 px-3 py-1 text-[12px] font-medium text-white hover:bg-blue-800 disabled:opacity-60">
          {sibuk ? "Menyimpan…" : "Simpan"}
        </button>
        <button type="button" onClick={() => setBuka(false)} className="rounded-md border border-slate-200 bg-white px-3 py-1 text-[12px] text-slate-600 hover:bg-slate-50">
          Batal
        </button>
      </div>
    </form>
  );
}
