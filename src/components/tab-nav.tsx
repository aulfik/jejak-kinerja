import Link from "next/link";
import type { LucideIcon } from "lucide-react";

/** Navigasi tab berbentuk segmen (mis. Daftar | Kalender). Setiap tab adalah tautan biasa. */
export function TabNav({
  label,
  items,
}: {
  label: string;
  items: { href: string; label: string; icon: LucideIcon; aktif: boolean }[];
}) {
  return (
    <nav aria-label={label} className="inline-flex rounded-lg bg-slate-100 p-0.5">
      {items.map(({ href, label: teks, icon: Icon, aktif }) => (
        <Link
          key={href}
          href={href}
          aria-current={aktif ? "page" : undefined}
          className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-[13px] transition-colors ${
            aktif ? "bg-white font-medium text-slate-800 shadow-sm" : "text-slate-600 hover:text-slate-800"
          }`}
        >
          <Icon className="size-3.5" aria-hidden />
          {teks}
        </Link>
      ))}
    </nav>
  );
}
