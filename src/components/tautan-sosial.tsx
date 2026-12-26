import React from "react";
import { ArrowUpRight } from "lucide-react";
import type { IdSosial, TautanSosialItem } from "@/lib/sosial";

function IkonSosial({ id, className = "size-4" }: { id: IdSosial; className?: string }) {
  switch (id) {
    case "github":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M12 1.5a10.5 10.5 0 0 0-3.32 20.46c.53.1.72-.23.72-.51v-1.8c-2.92.64-3.54-1.41-3.54-1.41-.48-1.22-1.17-1.54-1.17-1.54-.95-.65.07-.64.07-.64 1.06.07 1.61 1.09 1.61 1.09.94 1.61 2.46 1.14 3.06.87.09-.68.37-1.14.67-1.4-2.33-.27-4.78-1.16-4.78-5.19 0-1.15.41-2.09 1.08-2.82-.11-.27-.47-1.33.1-2.78 0 0 .88-.28 2.89 1.08a10 10 0 0 1 5.26 0c2.01-1.36 2.89-1.08 2.89-1.08.57 1.45.21 2.51.1 2.78.67.73 1.08 1.67 1.08 2.82 0 4.04-2.46 4.92-4.8 5.18.38.33.72.97.72 1.96v2.9c0 .28.19.62.73.51A10.5 10.5 0 0 0 12 1.5Z" />
        </svg>
      );
    case "instagram":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case "facebook":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.87.24-1.46 1.49-1.46h1.59V4.45c-.28-.04-1.22-.12-2.32-.12-2.3 0-3.87 1.4-3.87 3.98v2.19H7.8v3h2.59V21h3.11Z" />
        </svg>
      );
    case "youtube":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M21.6 7.2a2.7 2.7 0 0 0-1.9-1.9C18 4.8 12 4.8 12 4.8s-6 0-7.7.5a2.7 2.7 0 0 0-1.9 1.9C2 8.9 2 12 2 12s0 3.1.4 4.8a2.7 2.7 0 0 0 1.9 1.9c1.7.5 7.7.5 7.7.5s6 0 7.7-.5a2.7 2.7 0 0 0 1.9-1.9c.4-1.7.4-4.8.4-4.8s0-3.1-.4-4.8ZM10 15.2V8.8L15.6 12 10 15.2Z" />
        </svg>
      );
    case "x":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M18.24 3H21l-6.56 7.5L22 21h-5.93l-4.64-6.07L6.12 21H3.36l7.01-8.02L3 3h6.08l4.2 5.55L18.24 3Zm-1.04 16.2h1.53L8.14 4.7H6.5l10.7 14.5Z" />
        </svg>
      );
    case "linkedin":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M6.5 8.5A1.75 1.75 0 1 1 6.5 5a1.75 1.75 0 0 1 0 3.5ZM5 10h3v9H5v-9Zm5 0h2.88v1.23h.04c.4-.76 1.38-1.56 2.84-1.56C18.8 9.67 19.5 11.67 19.5 14.27V19h-3v-4.2c0-1-.02-2.29-1.4-2.29-1.4 0-1.61 1.09-1.61 2.22V19h-3v-9Z" />
        </svg>
      );
    case "tiktok":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M15.8 3c.35 2.02 1.56 3.56 3.5 4.02v2.7a6.6 6.6 0 0 1-3.5-1.03v6.14a5.33 5.33 0 1 1-4.58-5.27v2.79a2.6 2.6 0 1 0 1.88 2.48V3h2.7Z" />
        </svg>
      );
  }
}

/** Deretan tautan media sosial dan repositori resmi Jejak Kinerja. */
export function TautanSosial({
  items,
  varian = "ringkas",
  className = "",
}: {
  items: readonly TautanSosialItem[];
  varian?: "ringkas" | "kartu";
  className?: string;
}) {
  if (items.length === 0) return null;

  if (varian === "kartu") {
    return (
      <div className={`grid gap-3 sm:grid-cols-2 ${className}`}>
        {items.map((item) => (
          <a
            key={item.id}
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex min-w-0 items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300 hover:bg-slate-50"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-700 transition-colors group-hover:text-slate-900">
                <IkonSosial id={item.id} className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[14px] font-semibold text-slate-900">{item.nama}</p>
                <p className="truncate text-[12px] text-slate-600">{item.keterangan}</p>
              </div>
            </div>
            <ArrowUpRight className="size-4 shrink-0 text-slate-400 transition-colors group-hover:text-slate-700" aria-hidden="true" />
          </a>
        ))}
      </div>
    );
  }

  return (
    <ul className={`flex flex-wrap items-center gap-2 ${className}`} aria-label="Tautan media sosial">
      {items.map((item) => (
        <li key={item.id}>
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${item.nama} Jejak Kinerja (buka di tab baru)`}
            title={`${item.nama} — ${item.keterangan}`}
            className="inline-flex size-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900"
          >
            <IkonSosial id={item.id} className="size-4" />
          </a>
        </li>
      ))}
    </ul>
  );
}
