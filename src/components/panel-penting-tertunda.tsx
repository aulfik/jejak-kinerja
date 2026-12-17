import React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, ClockAlert } from "lucide-react";
import { Tag } from "@/components/notion/ui";
import type { ItemPentingTertunda, UrgensiTertunda } from "@/lib/kesiapan";

const WARNA_URGENSI: Record<UrgensiTertunda, "red" | "yellow" | "blue"> = {
  kritis: "red",
  tinggi: "yellow",
  sedang: "blue",
};

const LABEL_URGENSI: Record<UrgensiTertunda, string> = {
  kritis: "Kritis",
  tinggi: "Tinggi",
  sedang: "Sedang",
};

/** Panel agregasi tindakan penting yang masih tertunda, diurutkan menurut urgensi tenggat. */
export function PanelPentingTertunda({
  items,
  labelPeriode,
  ringkas = false,
  batasTampil = 5,
}: {
  items: ItemPentingTertunda[];
  labelPeriode: string;
  ringkas?: boolean;
  batasTampil?: number;
}) {
  const daftar = items.slice(0, batasTampil);
  const sisa = Math.max(0, items.length - daftar.length);

  return (
    <section
      aria-label="Penting tapi tertunda"
      className="rounded-lg border border-slate-200 bg-white p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ClockAlert className="size-4 text-amber-600 shrink-0" aria-hidden="true" />
          <h2 className="text-[14px] font-semibold text-slate-900">Penting tapi tertunda</h2>
          <Tag color={items.length === 0 ? "green" : items[0].urgensi === "kritis" ? "red" : "yellow"}>
            {items.length === 0 ? "Tuntas" : `${items.length} prioritas`}
          </Tag>
        </div>
        <span className="text-[12px] text-slate-500">Diurutkan menurut urgensi ({labelPeriode})</span>
      </div>

      {items.length === 0 ? (
        <div className="flex items-center gap-2 rounded-md border border-green-200 bg-green-50/70 px-3 py-2 text-[12.5px] text-green-900">
          <CheckCircle2 className="size-4 shrink-0 text-green-600" aria-hidden="true" />
          <span>Tidak ada pekerjaan penting yang tertunda pada periode ini.</span>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-md border border-slate-200">
          {daftar.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-start justify-between gap-3 px-3 py-2.5 text-[12.5px]"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Tag color={WARNA_URGENSI[item.urgensi]}>{LABEL_URGENSI[item.urgensi]}</Tag>
                  <span className="font-medium text-slate-900">{item.judul}</span>
                </div>
                {!ringkas && <p className="text-[11.5px] text-slate-600">{item.dampak}</p>}
              </div>
              <Link
                href={item.tautan}
                className="inline-flex shrink-0 items-center gap-1 pt-0.5 text-[12px] font-medium text-blue-700 hover:underline"
              >
                <span>{item.labelAksi}</span>
                <ArrowRight className="size-3" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {sisa > 0 && (
        <p className="text-[11.5px] text-slate-500">
          +{sisa} item tertunda lainnya dapat ditinjau di halaman{" "}
          <Link href="/realisasi?mode=kesiapan" className="font-medium text-blue-700 hover:underline">
            Mode Kesiapan →
          </Link>
        </p>
      )}
    </section>
  );
}
