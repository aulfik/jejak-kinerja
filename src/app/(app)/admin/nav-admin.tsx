"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, BarChart3, CreditCard, Settings2, Users } from "lucide-react";

const MENU = [
  { href: "/admin", label: "Ikhtisar", icon: BarChart3 },
  { href: "/admin/token", label: "Token & Biaya", icon: Activity },
  { href: "/admin/pengguna", label: "Pengguna", icon: Users },
  { href: "/admin/pembayaran", label: "Pembayaran", icon: CreditCard },
  { href: "/admin/pengaturan", label: "Pengaturan Global", icon: Settings2 },
] as const;

/** Navigasi sub-halaman Panel Admin mengikuti pola NavPengaturan. */
export function NavAdmin() {
  const path = usePathname();
  return (
    <nav aria-label="Bagian admin" className="border-b border-slate-200">
      <ul className="flex items-end gap-0.5 overflow-x-auto">
        {MENU.map(({ href, label, icon: Icon }) => {
          const aktif = path === href;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={aktif ? "page" : undefined}
                aria-label={label}
                title={label}
                className={`flex h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-t-md px-3 text-[14px] whitespace-nowrap transition-colors hover:bg-slate-100 sm:h-9 sm:min-w-0 sm:justify-start sm:px-2.5 ${
                  aktif ? "font-medium text-slate-800 border-b-2 border-blue-600" : "text-slate-600"
                }`}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
