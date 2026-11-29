// Kerangka halaman saat berpindah menu: tampil seketika sementara server menyusun halaman tujuan.
export default function Memuat() {
  return (
    <div role="status" aria-live="polite" className="jk-fade-in">
      <span className="sr-only">Memuat halaman…</span>
      <div className="jk-shimmer mb-3 size-[52px] rounded-lg" />
      <div className="jk-shimmer h-9 w-64 max-w-full rounded-md" />
      <div className="jk-shimmer mt-3 h-4 w-[28rem] max-w-full rounded" />
      <div className="mt-8 space-y-3">
        <div className="jk-shimmer h-24 rounded-lg" />
        <div className="jk-shimmer h-24 rounded-lg" />
        <div className="jk-shimmer h-24 rounded-lg" />
      </div>
    </div>
  );
}
