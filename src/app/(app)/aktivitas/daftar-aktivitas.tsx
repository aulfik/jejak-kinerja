"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCheck, Trash2 } from "lucide-react";
import { Button, Tag } from "@/components/notion/ui";
import {
  LABEL_JENIS_NOTIFIKASI,
  WARNA_TAG_NOTIFIKASI,
  type JenisNotifikasi,
  type NotifikasiBaris,
} from "@/lib/notifikasi";
import { pancarkanJumlahNotifikasi } from "@/components/lonceng-notifikasi";

type FilterAktivitas = "semua" | "belum_dibaca" | JenisNotifikasi;

function waktuSingkat(iso: string): string {
  return new Date(iso).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  });
}

export function DaftarAktivitas({ awalItems }: { awalItems: NotifikasiBaris[] }) {
  const [items, setItems] = useState<NotifikasiBaris[]>(awalItems);
  const [filter, setFilter] = useState<FilterAktivitas>("semua");
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  const jumlahBelumDibaca = items.filter((i) => !i.dibaca_at).length;
  const jumlahSudahDibaca = items.length - jumlahBelumDibaca;

  useEffect(() => {
    pancarkanJumlahNotifikasi(jumlahBelumDibaca);
  }, [jumlahBelumDibaca]);

  const jenisAktif = [...new Set(items.map((i) => i.jenis))];

  const tampil = items.filter((i) => {
    if (filter === "belum_dibaca") return !i.dibaca_at;
    if (filter !== "semua") return i.jenis === filter;
    return true;
  });

  async function tandaiSemua() {
    setSibuk(true);
    setGalat(null);
    try {
      const res = await fetch("/api/notifikasi", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ semua: true }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal menandai notifikasi.");
      const kini = new Date().toISOString();
      setItems((prev) => prev.map((i) => ({ ...i, dibaca_at: i.dibaca_at ?? kini })));
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal menandai notifikasi.");
    } finally {
      setSibuk(false);
    }
  }

  async function ubahBacaSatu(id: string, dibaca: boolean) {
    setSibuk(true);
    setGalat(null);
    try {
      const res = await fetch("/api/notifikasi", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, dibaca }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal memperbarui notifikasi.");
      const kini = new Date().toISOString();
      setItems((prev) => prev.map((i) => (i.id === id ? { ...i, dibaca_at: dibaca ? kini : null } : i)));
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal memperbarui notifikasi.");
    } finally {
      setSibuk(false);
    }
  }

  async function hapusSatu(id: string) {
    setSibuk(true);
    setGalat(null);
    try {
      const res = await fetch(`/api/notifikasi?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal menghapus notifikasi.");
      setItems((prev) => prev.filter((i) => i.id !== id));
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal menghapus notifikasi.");
    } finally {
      setSibuk(false);
    }
  }

  async function hapusSudahDibaca() {
    setSibuk(true);
    setGalat(null);
    try {
      const res = await fetch("/api/notifikasi?sudahDibaca=1", { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal menghapus notifikasi.");
      setItems((prev) => prev.filter((i) => !i.dibaca_at));
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal menghapus notifikasi.");
    } finally {
      setSibuk(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="Saring aktivitas" className="flex flex-wrap gap-1.5">
          {(
            [
              ["semua", `Semua (${items.length})`],
              ["belum_dibaca", `Belum dibaca (${jumlahBelumDibaca})`],
              ...jenisAktif.map((j) => [j, LABEL_JENIS_NOTIFIKASI[j]] as const),
            ] as const
          ).map(([kunci, label]) => {
            const aktif = filter === kunci;
            return (
              <button
                key={kunci}
                type="button"
                aria-pressed={aktif}
                onClick={() => setFilter(kunci)}
                className={`rounded-full border px-3 py-1 text-[12px] transition-colors ${
                  aktif
                    ? "border-blue-600 bg-blue-600 font-medium text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-2">
          {jumlahBelumDibaca > 0 && (
            <Button type="button" variant="white" size="xs" disabled={sibuk} onClick={tandaiSemua}>
              <CheckCheck className="size-3.5" aria-hidden="true" />
              <span>Tandai semua dibaca</span>
            </Button>
          )}
          {jumlahSudahDibaca > 0 && (
            <Button type="button" variant="white" size="xs" disabled={sibuk} onClick={hapusSudahDibaca}>
              <Trash2 className="size-3.5" aria-hidden="true" />
              <span>Hapus yang sudah dibaca</span>
            </Button>
          )}
        </div>
      </div>

      {galat && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-900">
          {galat}
        </p>
      )}

      {tampil.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-[13px] text-slate-600">
          {filter === "belum_dibaca"
            ? "Seluruh pengingat sudah dibaca."
            : "Belum ada aktivitas atau pengingat untuk ditampilkan."}
        </div>
      ) : (
        <ul className="space-y-2.5">
          {tampil.map((item) => {
            const belum = !item.dibaca_at;
            return (
              <li
                key={item.id}
                className={`rounded-lg border bg-white p-4 transition-colors ${
                  belum ? "border-blue-300 shadow-[inset_3px_0_0_#2383e2]" : "border-slate-200"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Tag color={WARNA_TAG_NOTIFIKASI[item.jenis]}>{LABEL_JENIS_NOTIFIKASI[item.jenis]}</Tag>
                    {belum && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700">
                        <span className="size-1.5 rounded-full bg-blue-600" aria-hidden="true" />
                        Belum dibaca
                      </span>
                    )}
                  </div>
                  <time dateTime={item.created_at} className="text-[12px] text-slate-600 tabular-nums">
                    {waktuSingkat(item.created_at)} WIB
                  </time>
                </div>

                <h2 className="mt-2 text-[14px] font-semibold text-slate-900">{item.judul}</h2>
                {item.isi && <p className="mt-1 text-[13px] leading-relaxed text-slate-600">{item.isi}</p>}

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {item.tautan && (
                    <Link
                      href={item.tautan}
                      onClick={() => {
                        if (belum) void ubahBacaSatu(item.id, true);
                      }}
                      className="inline-flex h-7 items-center gap-1 rounded-[5px] bg-blue-600 px-2.5 text-[12px] font-medium text-white hover:bg-blue-700 transition-colors"
                    >
                      <span>Buka halaman terkait</span>
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  )}
                  <Button
                    type="button"
                    variant="white"
                    size="xs"
                    disabled={sibuk}
                    onClick={() => ubahBacaSatu(item.id, belum)}
                  >
                    {belum ? "Tandai dibaca" : "Tandai belum dibaca"}
                  </Button>
                  <Button
                    type="button"
                    variant="white"
                    size="xs"
                    disabled={sibuk}
                    onClick={() => hapusSatu(item.id)}
                    aria-label={`Hapus notifikasi ${item.judul}`}
                  >
                    Hapus
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
