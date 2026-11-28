import Link from "next/link";

export const metadata = { title: "Halaman tidak ditemukan · Jejak Kinerja" };

export default function TidakDitemukan() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-white px-5">
      <div className="max-w-md text-center">
        <p className="text-[52px] leading-none select-none" aria-hidden="true">
          🧭
        </p>
        <p className="mt-4 text-[13px] font-medium tracking-wider text-slate-500">GALAT 404</p>
        <h1 className="mt-1 text-[26px] font-bold tracking-[-0.02em] text-slate-800">Halaman tidak ditemukan</h1>
        <p className="mt-2 text-[14px] leading-relaxed text-slate-500">
          Alamatnya mungkin salah ketik, atau halaman ini sudah dipindahkan. Data log dan realisasi Anda tetap aman.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link
            href="/"
            className="inline-flex h-9 items-center rounded-md bg-blue-600 px-4 text-[14px] font-medium text-white hover:bg-blue-700"
          >
            Ke Beranda
          </Link>
          <Link
            href="/catat"
            className="inline-flex h-9 items-center rounded-md border border-slate-200 px-4 text-[14px] text-slate-700 hover:bg-slate-50"
          >
            Catat kegiatan
          </Link>
        </div>
      </div>
    </main>
  );
}
