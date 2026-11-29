"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";

export type JenisToast = "sukses" | "peringatan";

interface ItemToast {
  id: number;
  pesan: string;
  jenis: JenisToast;
}

type ToastContextValue = {
  tampilToast: (pesan: string, jenis?: JenisToast) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

/** Provider notifikasi ringan kanan-bawah; hilang otomatis dalam 3,2 detik. */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [daftar, setDaftar] = useState<ItemToast[]>([]);

  const hapus = useCallback((id: number) => {
    setDaftar((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const tampilToast = useCallback(
    (pesan: string, jenis: JenisToast = "sukses") => {
      const id = Date.now() + Math.random();
      setDaftar((prev) => [...prev.slice(-2), { id, pesan, jenis }]);
      window.setTimeout(() => hapus(id), 3200);
    },
    [hapus],
  );

  return (
    <ToastContext.Provider value={{ tampilToast }}>
      {children}
      {daftar.length > 0 && (
        <div
          aria-live="polite"
          aria-label="Notifikasi singkat"
          className="pointer-events-none fixed bottom-4 right-4 z-[65] flex max-w-sm flex-col gap-2"
        >
          {daftar.map((item) => (
            <div
              key={item.id}
              role="status"
              className="pointer-events-auto jk-toast-in flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-[13px] font-medium text-slate-800 shadow-lg"
            >
              {item.jenis === "peringatan" ? (
                <AlertCircle className="size-4 shrink-0 text-amber-600" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="size-4 shrink-0 text-emerald-600" aria-hidden="true" />
              )}
              <span className="min-w-0 flex-1">{item.pesan}</span>
              <button
                type="button"
                onClick={() => hapus(item.id)}
                aria-label="Tutup notifikasi"
                className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}
    </ToastContext.Provider>
  );
}

/** Mengembalikan fungsi tampilToast (no-op aman bila dipakai di luar ToastProvider). */
export function useToast(): ToastContextValue {
  return useContext(ToastContext) ?? { tampilToast: () => {} };
}
