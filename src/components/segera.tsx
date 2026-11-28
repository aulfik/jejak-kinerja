export function Segera({ judul, keterangan }: { judul: string; keterangan: string }) {
  return (
    <section className="space-y-2">
      <h1 className="text-2xl font-semibold">{judul}</h1>
      <p className="text-stone-600">{keterangan}</p>
      <p className="inline-block rounded-md bg-amber-50 px-3 py-1 text-sm text-amber-900">
        Sedang dibangun
      </p>
    </section>
  );
}
