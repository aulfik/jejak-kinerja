/** Kerangka skeleton khusus halaman Log Harian agar tidak terjadi lonjakan tata letak. */
export default function MemuatLog() {
  return (
    <div role="status" aria-live="polite" className="jk-fade-in space-y-5">
      <span className="sr-only">Memuat log harian…</span>
      <div className="space-y-3">
        <div className="jk-shimmer size-[52px] rounded-lg" />
        <div className="jk-shimmer h-9 w-56 rounded-md" />
        <div className="jk-shimmer h-4 w-96 max-w-full rounded" />
      </div>
      <div className="flex flex-wrap gap-2">
        <div className="jk-shimmer h-8 w-36 rounded-lg" />
        <div className="jk-shimmer h-8 w-64 rounded-lg" />
      </div>
      <div className="space-y-2 rounded-lg border border-slate-200 p-3">
        <div className="jk-shimmer h-10 rounded-md" />
        <div className="jk-shimmer h-12 rounded-md" />
        <div className="jk-shimmer h-12 rounded-md" />
        <div className="jk-shimmer h-12 rounded-md" />
        <div className="jk-shimmer h-12 rounded-md" />
      </div>
    </div>
  );
}
