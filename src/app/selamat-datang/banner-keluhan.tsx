import { Fragment } from "react";

export const LABEL_BANNER_KELUHAN = "Keluhan yang paling sering berulang:";

export const KELUHAN_BERULANG = [
  "jurnal harian tidak sempat ditulis",
  "bukti dukung menumpuk di akhir tahun",
  "narasi realisasi sulit dirangkai",
  "Desember jadi bulan kejar-kejaran",
  "data pribadi telanjur diunggah ke AI",
] as const;

export function BannerKeluhan() {
  return (
    <section
      aria-label="Keluhan yang paling sering berulang"
      className="border-t border-amber-200/70 bg-amber-50/70 px-5 py-3.5 sm:py-4"
    >
      <div className="mx-auto max-w-4xl text-center">
        <p className="text-balance text-[12px] leading-relaxed text-slate-700 sm:text-[13px]">
          <strong className="font-semibold text-amber-900">{LABEL_BANNER_KELUHAN}</strong>{" "}
          {KELUHAN_BERULANG.map((keluhan, idx) => (
            <Fragment key={keluhan}>
              {idx > 0 && (
                <span aria-hidden="true" className="mx-1.5 text-amber-700">
                  ·
                </span>
              )}
              {keluhan}
            </Fragment>
          ))}
        </p>
      </div>
    </section>
  );
}
