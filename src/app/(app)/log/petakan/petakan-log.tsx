"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Sparkles, Check, Search } from "lucide-react";
import { Button, Callout, Pill, Tag, inputClass, selectClass } from "@/components/notion/ui";
import { useToast } from "@/components/toast";
import type { LogMenunggu, RhkPilihan } from "@/lib/petakan-log";

type Baris = LogMenunggu & {
  rhk_id: string | null;
  menunggu_rhk: boolean;
  tanggalLabel: string;
  tebakan: string | null;
};
type Asal = "sudah" | "tebakan" | "ai" | "pilihan";
type ModeTinjau = "menunggu" | "semua";

/**
 * Daftar tinjau & pemetaan RHK untuk log kerja tahunan:
 * menampilkan tab Menunggu RHK dan Semua Log supaya hubungan log dan RHK bisa ditinjau ulang kapan saja.
 */
export function PetakanLog(props: {
  tahun: number;
  rhk: RhkPilihan[];
  logs: Baris[];
  total: number;
  jumlahMenunggu?: number;
}) {
  const router = useRouter();
  const { tampilToast } = useToast();
  const hitungMenunggu = useMemo(
    () => props.jumlahMenunggu ?? props.logs.filter((l) => l.menunggu_rhk || !l.rhk_id).length,
    [props.jumlahMenunggu, props.logs],
  );

  const [mode, setMode] = useState<ModeTinjau>(() => (hitungMenunggu > 0 ? "menunggu" : "semua"));
  const [cari, setCari] = useState("");
  const [filterRhk, setFilterRhk] = useState("ALL");

  const [pilihan, setPilihan] = useState<Record<string, string>>(() =>
    Object.fromEntries(props.logs.map((l) => [l.id, l.rhk_id ?? l.tebakan ?? ""])),
  );
  const [asal, setAsal] = useState<Record<string, Asal>>(() =>
    Object.fromEntries(
      props.logs
        .filter((l) => l.rhk_id || l.tebakan)
        .map((l) => [l.id, (l.rhk_id ? "sudah" : "tebakan") as Asal]),
    ),
  );
  const [alasan, setAlasan] = useState<Record<string, string>>({});
  const [sibukAI, setSibukAI] = useState(false);
  const [sibukSimpan, setSibukSimpan] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [pesan, setPesan] = useState<string | null>(null);

  const kodeRhk = useMemo(() => new Map(props.rhk.map((r) => [r.id, r.code])), [props.rhk]);

  const logTampil = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return props.logs.filter((l) => {
      if (mode === "menunggu" && !(l.menunggu_rhk || !l.rhk_id)) return false;
      const rId = pilihan[l.id] ?? "";
      if (filterRhk === "KOSONG" && rId !== "") return false;
      if (filterRhk !== "ALL" && filterRhk !== "KOSONG" && rId !== filterRhk) return false;
      if (!q) return true;
      return (
        l.nama_aktivitas.toLowerCase().includes(q) ||
        l.deskripsi.toLowerCase().includes(q) ||
        l.tanggal.includes(q)
      );
    });
  }, [props.logs, mode, filterRhk, cari, pilihan]);

  const siapSimpan = useMemo(
    () =>
      props.logs.filter((l) => {
        const val = pilihan[l.id] ?? "";
        if (!val) return false;
        return l.menunggu_rhk || !l.rhk_id || val !== l.rhk_id;
      }),
    [props.logs, pilihan],
  );

  async function usulkanAI() {
    if (!logTampil.length) return;
    setGalat(null);
    setPesan(null);
    setSibukAI(true);
    try {
      const res = await fetch("/api/log/petakan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tahun: props.tahun,
          logIds: logTampil.slice(0, 150).map((l) => l.id),
          hanyaMenunggu: mode === "menunggu",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.galat ?? "Usulan AI gagal.");
      const usulan = (data.usulan ?? {}) as Record<string, { rhkId: string | null; alasan: string }>;
      // Pilihan yang sudah diubah manual oleh pengguna tidak ditimpa.
      setPilihan((p) => {
        const baru = { ...p };
        for (const [id, u] of Object.entries(usulan)) {
          if (asal[id] !== "pilihan" && u.rhkId) baru[id] = u.rhkId;
        }
        return baru;
      });
      setAsal((a) => {
        const baru = { ...a };
        for (const [id, u] of Object.entries(usulan)) {
          if (a[id] !== "pilihan" && u.rhkId) baru[id] = "ai";
        }
        return baru;
      });
      setAlasan((prev) => ({
        ...prev,
        ...Object.fromEntries(Object.entries(usulan).map(([id, u]) => [id, u.alasan])),
      }));
      const n = Object.values(usulan).filter((u) => u.rhkId).length;
      setPesan(`AI mengusulkan RHK untuk ${n} dari ${Object.keys(usulan).length} log. Periksa lalu tekan Terapkan.`);
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Usulan AI gagal.");
    } finally {
      setSibukAI(false);
    }
  }

  async function terapkan() {
    if (!siapSimpan.length) return;
    setGalat(null);
    setPesan(null);
    setSibukSimpan(true);
    try {
      const res = await fetch("/api/log/petakan", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tahun: props.tahun,
          pasangan: siapSimpan.map((l) => ({ id: l.id, rhkId: pilihan[l.id] })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.galat ?? "Gagal menyimpan.");
      const jumlahTersimpan = data.diterapkan ?? siapSimpan.length;
      const ringkas = data.sisa
        ? `${jumlahTersimpan} perubahan RHK disimpan. ${data.sisa} log masih menunggu.`
        : `${jumlahTersimpan} perubahan RHK disimpan. Semua log kerja terhubung ke RHK.`;
      setPesan(ringkas);
      tampilToast(`${jumlahTersimpan} hubungan RHK disimpan.`);
      router.refresh();
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Gagal menyimpan.");
    } finally {
      setSibukSimpan(false);
    }
  }

  if (!props.logs.length) {
    return (
      <Callout icon="✅" tone="green">
        <p className="font-medium">{pesan ?? `Belum ada log kerja di tahun ${props.tahun}.`}</p>
        <div className="mt-1 flex flex-wrap gap-x-4 text-[12px]">
          <Link href="/" className="font-medium text-blue-700 hover:underline">
            Kembali ke Beranda →
          </Link>
          <Link href="/log" className="font-medium text-blue-700 hover:underline">
            Buka Log Harian →
          </Link>
        </div>
      </Callout>
    );
  }

  return (
    <div className="space-y-3">
      <div className="sticky top-0 z-10 -mx-1 space-y-2 rounded-md border border-slate-200/80 bg-white/95 p-2.5 backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Pill active={mode === "menunggu"} onClick={() => setMode("menunggu")}>
              Menunggu RHK ({hitungMenunggu})
            </Pill>
            <Pill active={mode === "semua"} onClick={() => setMode("semua")}>
              Semua Log ({props.logs.length})
            </Pill>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="hint"
              size="sm"
              className="h-8 gap-1.5 border border-slate-200 text-[13px] text-slate-700"
              onClick={usulkanAI}
              disabled={!logTampil.length || sibukAI || sibukSimpan}
            >
              <Sparkles className="size-3.5 text-blue-700" />
              {sibukAI ? "Menyusun usulan…" : "Usulkan dengan AI"}
            </Button>
            <Button
              type="button"
              variant="blue"
              size="sm"
              className="h-8 gap-1.5 text-[13px]"
              onClick={terapkan}
              disabled={!siapSimpan.length || sibukAI || sibukSimpan}
            >
              <Check className="size-3.5" />
              {sibukSimpan ? "Menyimpan…" : `Terapkan (${siapSimpan.length})`}
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] max-w-xs flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-2 size-4 text-slate-400" aria-hidden="true" />
              <input
                type="search"
                value={cari}
                onChange={(e) => setCari(e.target.value)}
                placeholder="Cari tanggal, aktivitas, atau deskripsi…"
                aria-label="Cari log untuk ditinjau RHK-nya"
                className={`${inputClass} h-8 pl-8 text-[13px]`}
              />
            </div>
            <select
              aria-label="Saring berdasarkan RHK"
              value={filterRhk}
              onChange={(e) => setFilterRhk(e.target.value)}
              className={`${selectClass} h-8 max-w-[240px] text-[13px]`}
            >
              <option value="ALL">Semua RHK</option>
              <option value="KOSONG">Belum dipilih RHK</option>
              {props.rhk.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} · {r.short_title || r.title}
                </option>
              ))}
            </select>
          </div>
          <p className="text-[12px] text-slate-600" aria-live="polite">
            Menampilkan <strong className="text-slate-800">{logTampil.length}</strong> log
            {props.total > props.logs.length ? ` (dari ${props.total} total)` : ""} ·{" "}
            <strong className="text-slate-800">{siapSimpan.length}</strong> siap disimpan
          </p>
        </div>
      </div>

      {galat && (
        <p role="alert" className="text-[13px] text-red-600">
          {galat}
        </p>
      )}
      {pesan && (
        <p role="status" className="text-[13px] text-green-700">
          {pesan}
        </p>
      )}

      {logTampil.length === 0 ? (
        <Callout icon="✅" tone="green">
          <p className="font-medium">
            {mode === "menunggu"
              ? `Semua log kerja ${props.tahun} sudah terhubung ke RHK.`
              : "Tidak ada log yang cocok dengan saringan saat ini."}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-x-4 text-[12px]">
            {mode === "menunggu" && (
              <button
                type="button"
                onClick={() => setMode("semua")}
                className="font-medium text-blue-700 hover:underline"
              >
                Tinjau semua log ({props.logs.length}) →
              </button>
            )}
            <Link href="/log" className="font-medium text-blue-700 hover:underline">
              Buka Log Harian →
            </Link>
          </div>
        </Callout>
      ) : (
        <ul className="space-y-2">
          {logTampil.map((l) => {
            const nilai = pilihan[l.id] ?? "";
            const a = asal[l.id];
            const kodePilih = nilai ? kodeRhk.get(nilai) : undefined;
            const berubahDariAwal = Boolean(nilai && l.rhk_id && nilai !== l.rhk_id);
            const catatan =
              alasan[l.id] && a === "ai"
                ? `AI: ${alasan[l.id]}`
                : a === "tebakan" && nilai
                  ? `Tebakan dari kata yang mirip dengan RHK ${kodeRhk.get(nilai) ?? ""}. Periksa sebelum menerapkan.`
                  : berubahDariAwal && l.rhk_id
                    ? `Berubah dari ${kodeRhk.get(l.rhk_id) ?? "RHK sebelumnya"}. Tekan Terapkan untuk menyimpan.`
                    : null;
            return (
              <li key={l.id} className="rounded-lg border border-slate-200 bg-white p-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-[12px] text-slate-600">{l.tanggalLabel}</p>
                      {!nilai ? (
                        <Tag color="yellow">Menunggu RHK</Tag>
                      ) : kodePilih ? (
                        <Tag
                          color={
                            a === "ai"
                              ? "blue"
                              : berubahDariAwal
                                ? "blue"
                                : a === "sudah"
                                  ? "green"
                                  : "default"
                          }
                        >
                          {kodePilih}
                          {a === "ai"
                            ? " · AI"
                            : a === "tebakan"
                              ? " · Tebakan"
                              : berubahDariAwal
                                ? " · Diubah"
                                : a === "sudah"
                                  ? " · Saat ini"
                                  : ""}
                        </Tag>
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-[14px] font-medium text-slate-800">{l.nama_aktivitas}</p>
                    {l.deskripsi && <p className="mt-0.5 line-clamp-2 text-[12px] text-slate-600">{l.deskripsi}</p>}
                    {l.kuantitas != null && (
                      <p className="mt-0.5 text-[12px] text-slate-600">
                        {l.kuantitas} {l.satuan ?? ""}
                      </p>
                    )}
                  </div>
                  <div className="w-full shrink-0 sm:w-72">
                    <select
                      value={nilai}
                      aria-label={`RHK untuk ${l.nama_aktivitas}, ${l.tanggalLabel}`}
                      onChange={(e) => {
                        setPilihan((p) => ({ ...p, [l.id]: e.target.value }));
                        setAsal((s) => ({ ...s, [l.id]: "pilihan" }));
                      }}
                      className={`${selectClass} w-full min-w-0`}
                    >
                      <option value="">Belum dipilih</option>
                      {props.rhk.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.code} · {r.short_title || r.title}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                {catatan && <p className="mt-1.5 text-[12px] text-slate-600">{catatan}</p>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
