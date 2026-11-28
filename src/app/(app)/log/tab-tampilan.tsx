import { CalendarDays, List } from "lucide-react";
import { TabNav } from "@/components/tab-nav";

/** Tab Daftar | Kalender di halaman Log (Fase 4, Q11). */
export function TabTampilan({ aktif }: { aktif: "daftar" | "kalender" }) {
  return (
    <TabNav
      label="Tampilan log"
      items={[
        { href: "/log", label: "Daftar", icon: List, aktif: aktif === "daftar" },
        { href: "/log?tampilan=kalender", label: "Kalender", icon: CalendarDays, aktif: aktif === "kalender" },
      ]}
    />
  );
}
