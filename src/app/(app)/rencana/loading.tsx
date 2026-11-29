/** Kerangka skeleton khusus halaman Rencana SKP. */
export default function MemuatRencana() {
  return (
    <div role="status" aria-live="polite" className="jk-fade-in space-y-5">
      <span className="sr-only">Memuat Rencana SKP…</span>
      <div className="space-y-3">
        <div className="jk-shimmer size-[52px] rounded-lg" />
        <div className="jk-shimmer h-9 w-64 rounded-md" />
        <div className="jk-shimmer h-4 w-80 max-w-full rounded" />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="jk-shimmer h-8 w-72 max-w-full rounded-md" />
        <div className="flex gap-2">
          <div className="jk-shimmer h-7 w-20 rounded-full" />
          <div className="jk-shimmer h-7 w-20 rounded-full" />
          <div className="jk-shimmer h-7 w-24 rounded-full" />
        </div>
      </div>
      <div className="space-y-3">
        <div className="jk-shimmer h-28 rounded-lg" />
        <div className="jk-shimmer h-28 rounded-lg" />
        <div className="jk-shimmer h-28 rounded-lg" />
      </div>
    </div>
  );
}
