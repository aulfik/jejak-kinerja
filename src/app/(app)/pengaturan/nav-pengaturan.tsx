"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bot, Coins, KeyRound, Plug, UserRound } from "lucide-react";

const MENU = [
  { href: "/pengaturan", label: "Profil", icon: UserRound },
  { href: "/pengaturan/akun", label: "Akun", icon: KeyRound },
  { href: "/pengaturan/asisten", label: "Asisten", icon: Bot },
  { href: "/integrasi", label: "Integrasi", icon: Plug },
  { href: "/langganan", label: "Kredit & Paket", icon: Coins },
] as const;

/** Navigasi antarbagian Pengaturan. Kredit & Paket tetap di /langganan. */
export function NavPengaturan() {
  const path = usePathname();
  return (
    <nav aria-label="Bagian pengaturan" className="border-b border-slate-200">
      <ul className="flex items-end gap-0.5 overflow-x-auto">
        {MENU.map(({ href, label, icon: Icon }) => {
          const aktif = path === href;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={aktif ? "page" : undefined}
                className={`flex h-9 shrink-0 items-center gap-1.5 rounded-t-md px-2.5 text-[14px] whitespace-nowrap transition-colors hover:bg-slate-100 ${
                  aktif ? "font-medium text-slate-800 shadow-[inset_0_-2px_0_#37352f]" : "text-slate-600"
                }`}
              >
                <Icon className="size-4 shrink-0" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
