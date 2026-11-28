"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const MENU = [
  { href: "/catat", label: "Catat" },
  { href: "/log", label: "Log" },
  { href: "/realisasi", label: "Realisasi" },
  { href: "/rencana", label: "Rencana SKP" },
];

export function NavUtama() {
  const path = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto text-sm" aria-label="Menu utama">
      {MENU.map((m) => {
        const aktif = path === m.href || path.startsWith(`${m.href}/`);
        return (
          <Link
            key={m.href}
            href={m.href}
            aria-current={aktif ? "page" : undefined}
            className={`whitespace-nowrap rounded-md px-3 py-1.5 ${
              aktif ? "bg-teal-50 font-medium text-teal-800" : "text-stone-600 hover:bg-stone-100"
            }`}
          >
            {m.label}
          </Link>
        );
      })}
    </nav>
  );
}
