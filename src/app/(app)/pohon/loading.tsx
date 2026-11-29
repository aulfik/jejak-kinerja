/** Kerangka skeleton khusus halaman Pohon Kinerja. */
export default function MemuatPohon() {
  return (
    <div role="status" aria-live="polite" className="jk-fade-in space-y-5">
      <span className="sr-only">Memuat Pohon Kinerja…</span>
      <div className="space-y-3">
        <div className="jk-shimmer size-[52px] rounded-lg" />
        <div className="jk-shimmer h-9 w-60 rounded-md" />
        <div className="jk-shimmer h-4 w-96 max-w-full rounded" />
      </div>
      <div className="flex flex-wrap gap-1.5">
        <div className="jk-shimmer h-7 w-20 rounded-full" />
        <div className="jk-shimmer h-7 w-14 rounded-full" />
        <div className="jk-shimmer h-7 w-14 rounded-full" />
        <div className="jk-shimmer h-7 w-44 rounded-full" />
      </div>
      <div className="jk-shimmer h-20 max-w-xl rounded-lg" />
      <div className="ml-6 space-y-3 border-l border-slate-200 pl-6">
        <div className="jk-shimmer h-24 max-w-2xl rounded-lg" />
        <div className="jk-shimmer h-24 max-w-2xl rounded-lg" />
      </div>
    </div>
  );
}
