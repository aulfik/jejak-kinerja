/** Kerangka skeleton khusus halaman Realisasi agar tidak terjadi lonjakan tata letak. */
export default function MemuatRealisasi() {
  return (
    <div role="status" aria-live="polite" className="jk-fade-in space-y-5">
      <span className="sr-only">Memuat realisasi SKP…</span>
      <div className="space-y-3">
        <div className="jk-shimmer size-[52px] rounded-lg" />
        <div className="jk-shimmer h-9 w-60 rounded-md" />
        <div className="jk-shimmer h-4 w-96 max-w-full rounded" />
      </div>
      <div className="flex flex-wrap gap-2">
        <div className="jk-shimmer h-8 w-20 rounded-md" />
        <div className="jk-shimmer h-8 w-20 rounded-md" />
        <div className="jk-shimmer h-8 w-20 rounded-md" />
        <div className="jk-shimmer h-8 w-20 rounded-md" />
      </div>
      <div className="space-y-3">
        <div className="jk-shimmer h-36 rounded-lg" />
        <div className="jk-shimmer h-36 rounded-lg" />
        <div className="jk-shimmer h-36 rounded-lg" />
      </div>
    </div>
  );
}
