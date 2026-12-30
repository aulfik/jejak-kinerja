"use client";

import { useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Layers, Loader2 } from "lucide-react";
import { Tag } from "@/components/notion/ui";
import { COOKIE_RENCANA } from "@/lib/tata-letak";
import type { ItemDaftarRencanaRingkas } from "@/lib/data";

/**
 * Selektor SKP aktif per tahun. Hanya tampil bila satu tahun memiliki lebih dari satu SKP aktif
 * (misalnya multi-portal OSDM + e-Kinerja BKN atau mutasi dalam tahun yang sama).
 */
export function PemilihRencana({
  daftarRencana,
  aktifId,
}: {
  daftarRencana: ItemDaftarRencanaRingkas[];
  aktifId: string;
}) {
  const router = useRouter();
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();
  const [sibuk, mulai] = useTransition();

  if (daftarRencana.length <= 1) return null;

  const pilihanAktif = daftarRencana.find((r) => r.id === aktifId) ?? daftarRencana[0];

  function gantiRencana(idBaru: string) {
    if (!idBaru || idBaru === pilihanAktif.id) return;
    const tujuanBaru = daftarRencana.find((r) => r.id === idBaru);
    const secure =
      typeof window !== "undefined" && window.location.protocol === "https:" ? "; secure" : "";
    document.cookie = `${COOKIE_RENCANA}=${idBaru}; path=/; max-age=31536000; samesite=lax${secure}`;

    const q = new URLSearchParams(searchParams?.toString() ?? "");
    q.set("rencana", idBaru);
    // Saat berpindah portal di /realisasi, reset parameter periode agar tidak bentrok.
    if (pathname.startsWith("/realisasi") && tujuanBaru && tujuanBaru.portal !== pilihanAktif.portal) {
      q.delete("periode");
      q.delete("tab");
    }
    const qs = q.toString();
    mulai(() => {
      router.replace(qs ? `${pathname}?${qs}` : pathname);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 text-[13px]">
      <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
        {sibuk ? (
          <Loader2 className="size-3.5 animate-spin text-slate-500" aria-hidden="true" />
        ) : (
          <Layers className="size-3.5 text-slate-500" aria-hidden="true" />
        )}
        <span>SKP aktif:</span>
      </span>
      <select
        aria-label="Pilih SKP aktif"
        disabled={sibuk}
        value={pilihanAktif.id}
        onChange={(e) => gantiRencana(e.target.value)}
        className="h-8 max-w-full rounded-md border border-slate-300 bg-white px-2.5 text-[13px] text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60"
      >
        {daftarRencana.map((r) => {
          const portalLabel = r.portal === "bkn" ? "e-Kinerja BKN" : "OSDM";
          const periode = r.labelPeriode || r.periode || `Tahun ${r.tahun}`;
          const jabatan = r.jabatan ? ` · ${r.jabatan.slice(0, 40)}` : "";
          return (
            <option key={r.id} value={r.id}>
              [{portalLabel}] {periode}{jabatan} (v{r.versi})
            </option>
          );
        })}
      </select>
      <Tag color={pilihanAktif.portal === "bkn" ? "blue" : "gray"}>
        {pilihanAktif.portal === "bkn" ? "e-Kinerja BKN" : "OSDM"}
      </Tag>
    </div>
  );
}
