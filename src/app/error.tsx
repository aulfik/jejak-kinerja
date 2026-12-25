"use client";

import * as Sentry from "@sentry/nextjs";
import Link from "next/link";
import { useEffect } from "react";

export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-white px-5">
      <div className="max-w-md text-center">
        <p className="text-[48px] leading-none select-none" aria-hidden="true">
          ⚠️
        </p>
        <h1 className="mt-4 text-[24px] font-bold tracking-[-0.02em] text-slate-800">
          Terjadi gangguan tak terduga
        </h1>
        <p className="mt-2 text-[14px] leading-relaxed text-slate-600">
          Halaman gagal dimuat sementara. Data log, rencana, dan realisasi Anda tetap aman.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex h-9 items-center rounded-md bg-blue-600 px-4 text-[14px] font-medium text-white hover:bg-blue-700"
          >
            Coba lagi
          </button>
          <Link
            href="/"
            className="inline-flex h-9 items-center rounded-md border border-slate-200 px-4 text-[14px] text-slate-700 hover:bg-slate-50"
          >
            Ke Beranda
          </Link>
        </div>
      </div>
    </main>
  );
}
