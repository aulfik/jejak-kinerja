"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Sparkles, Check } from "lucide-react";
import { Button, Callout, selectClass } from "@/components/notion/ui";
import type { LogMenunggu, RhkPilihan } from "@/lib/petakan-log";

type Baris = LogMenunggu & { tanggalLabel: string; tebakan: string | null };
type Asal = "tebakan" | "ai" | "pilihan";

/**
 * Daftar log menunggu RHK dengan satu pilihan RHK per log. Isian awal dari tebakan kata yang mirip;
 * "Usulkan dengan AI" mengganti isian yang belum diubah pengguna. Hanya log yang RHK-nya dipilih yang disimpan.
 */
export function PetakanLog(props: { tahun: number; rhk: RhkPilihan[]; logs: Baris[]; total: number }) {
  const router = useRouter();
  const [pilihan, setPilihan] = useState<Record<string, string>>(() =>
    Object.fromEntries(props.logs.map((l) => [l.id, l.tebakan ?? ""])),
  );
  const [asal, setAsal] = useState<Record<string, Asal>>(() =>
    Object.fromEntries(props.logs.filter((l) => l.tebakan).map((l) => [l.id, "tebakan" as Asal])),
  );
  const [alasan, setAlasan] = useState<Record<string, string>>({});
  const [sibukAI, setSibukAI] = useState(false);
  const [sibukSimpan, setSibukSimpan] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [pesan, setPesan] = useState<string | null>(null);

  const kodeRhk = useMemo(() => new Map(props.rhk.map((r) => [r.id, r.code])), [props.rhk]);
  const terpilih = props.logs.filter((l) => pilihan[l.id]);

  async function usulkanAI() {
    setGalat(null);
    setPesan(null);
    setSibukAI(true);
    try {
      const res = await fetch("/api/log/petakan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tahun: props.tahun }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.galat ?? "Usulan AI gagal.");
      const usulan = data.usulan as Record<string, { rhkId: string | null; alasan: string }>;
      // Pilihan yang sudah diubah pengguna tidak ditimpa.
      setPilihan((p) => {
        const baru = { ...p };
        for (const [id, u] of Object.entries(usulan)) if (asal[id] !== "pilihan") baru[id] = u.rhkId ?? "";
        return baru;
      });
      setAsal((a) => {
        const baru = { ...a };
        for (const id of Object.keys(usulan)) if (a[id] !== "pilihan") baru[id] = "ai";
        return baru;
      });
      setAlasan(Object.fromEntries(Object.entries(usulan).map(([id, u]) => [id, u.alasan])));
      const n = Object.values(usulan).filter((u) => u.rhkId).length;
      setPesan(`AI mengusulkan RHK untuk ${n} dari ${Object.keys(usulan).length} log. Periksa lalu tekan Terapkan.`);
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Usulan AI gagal.");
    } finally {
      setSibukAI(false);
    }
  }

  async function terapkan() {
    setGalat(null);
    setPesan(null);
    setSibukSimpan(true);
    try {
      const res = await fetch("/api/log/petakan", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tahun: props.tahun,
          pasangan: terpilih.map((l) => ({ id: l.id, rhkId: pilihan[l.id] })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.galat ?? "Gagal menyimpan.");
      setPesan(
        data.sisa
          ? `${data.diterapkan} log sudah diberi RHK. ${data.sisa} log masih menunggu.`
          : `${data.diterapkan} log sudah diberi RHK. Tidak ada lagi log yang menunggu.`,
      );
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
        <p className="font-medium">{pesan ?? `Tidak ada log ${props.tahun} yang menunggu RHK.`}</p>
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
      <div className="sticky top-0 z-10 -mx-1 flex flex-wrap items-center gap-2 rounded-md bg-white/95 px-1 py-2 backdrop-blur">
        <p className="mr-auto text-[13px] text-slate-600" aria-live="polite">
          <strong className="text-slate-800">{terpilih.length}</strong> dari {props.logs.length} log sudah dipilih RHK-nya
          {props.total > props.logs.length ? ` (${props.total} log menunggu, ${props.logs.length} pertama ditampilkan)` : ""}.
        </p>
        <Button
          type="button"
          variant="hint"
          size="sm"
          className="h-8 gap-1.5 border border-slate-200 text-[13px] text-slate-700"
          onClick={usulkanAI}
          disabled={sibukAI || sibukSimpan}
        >
          <Sparkles className="size-3.5" />
          {sibukAI ? "Menyusun usulan…" : "Usulkan dengan AI"}
        </Button>
        <Button
          type="button"
          variant="blue"
          size="sm"
          className="h-8 gap-1.5 text-[13px]"
          onClick={terapkan}
          disabled={!terpilih.length || sibukAI || sibukSimpan}
        >
          <Check className="size-3.5" />
          {sibukSimpan ? "Menyimpan…" : `Terapkan (${terpilih.length})`}
        </Button>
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

      <ul className="space-y-2">
        {props.logs.map((l) => {
          const nilai = pilihan[l.id] ?? "";
          const a = asal[l.id];
          const catatan =
            alasan[l.id] && a === "ai"
              ? `AI: ${alasan[l.id]}`
              : a === "tebakan" && nilai
                ? `Tebakan dari kata yang mirip dengan RHK ${kodeRhk.get(nilai) ?? ""}. Periksa sebelum menerapkan.`
                : null;
          return (
            <li key={l.id} className="rounded-lg border border-slate-200 bg-white p-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] text-slate-600">{l.tanggalLabel}</p>
                  <p className="text-[14px] font-medium text-slate-800">{l.nama_aktivitas}</p>
                  {l.deskripsi && <p className="mt-0.5 line-clamp-2 text-[12px] text-slate-600">{l.deskripsi}</p>}
                  {l.kuantitas != null && (
                    <p className="mt-0.5 text-[12px] text-slate-600">
                      {l.kuantitas} {l.satuan ?? ""}
                    </p>
                  )}
                </div>
                <div className="w-full shrink-0 sm:w-64">
                  <select
                    value={nilai}
                    aria-label={`RHK untuk ${l.nama_aktivitas}, ${l.tanggalLabel}`}
                    onChange={(e) => {
                      setPilihan((p) => ({ ...p, [l.id]: e.target.value }));
                      setAsal((s) => ({ ...s, [l.id]: "pilihan" }));
                    }}
                    className={`${selectClass} w-full`}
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
    </div>
  );
}
