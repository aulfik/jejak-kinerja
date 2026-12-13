/** Kerangka skeleton khusus halaman Catat agar tidak terjadi lonjakan tata letak. */
export default function MemuatCatat() {
  return (
    <div role="status" aria-live="polite" className="jk-fade-in space-y-5">
      <span className="sr-only">Memuat halaman catat…</span>
      <div className="space-y-3">
        <div className="jk-shimmer size-[52px] rounded-lg" />
        <div className="jk-shimmer h-9 w-52 rounded-md" />
        <div className="jk-shimmer h-4 w-80 max-w-full rounded" />
      </div>
      <div className="space-y-3 rounded-lg border border-slate-200 p-4">
        <div className="jk-shimmer h-16 rounded-lg" />
        <div className="jk-shimmer h-20 rounded-lg" />
        <div className="jk-shimmer h-24 rounded-lg" />
      </div>
    </div>
  );
}
