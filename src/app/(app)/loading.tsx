// Kerangka halaman saat berpindah menu: tampil seketika sementara server menyusun halaman tujuan.
export default function Memuat() {
  return (
    <div role="status" aria-live="polite" className="animate-pulse motion-reduce:animate-none">
      <span className="sr-only">Memuat halaman…</span>
      <div className="mb-3 size-[52px] rounded-lg bg-slate-100" />
      <div className="h-9 w-64 max-w-full rounded-md bg-slate-100" />
      <div className="mt-3 h-4 w-[28rem] max-w-full rounded bg-slate-100" />
      <div className="mt-8 space-y-3">
        <div className="h-24 rounded-lg bg-slate-100/80" />
        <div className="h-24 rounded-lg bg-slate-100/80" />
        <div className="h-24 rounded-lg bg-slate-100/60" />
      </div>
    </div>
  );
}
