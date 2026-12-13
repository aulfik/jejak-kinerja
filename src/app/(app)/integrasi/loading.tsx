/** Kerangka skeleton khusus halaman Integrasi agar tidak terjadi lonjakan tata letak. */
export default function MemuatIntegrasi() {
  return (
    <div role="status" aria-live="polite" className="jk-wadah-app jk-fade-in mx-auto max-w-3xl space-y-6 py-2">
      <span className="sr-only">Memuat integrasi…</span>
      <div className="space-y-3">
        <div className="jk-shimmer size-[52px] rounded-lg" />
        <div className="jk-shimmer h-9 w-44 rounded-md" />
        <div className="jk-shimmer h-4 w-96 max-w-full rounded" />
      </div>
      <div className="jk-shimmer h-64 rounded-lg" />
      <div className="jk-shimmer h-56 rounded-lg" />
      <div className="jk-shimmer h-48 rounded-lg" />
    </div>
  );
}
