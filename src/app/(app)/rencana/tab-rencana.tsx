import { List, Network } from "lucide-react";
import { TabNav } from "@/components/tab-nav";

/** Tab Daftar RHK | Pohon Kinerja di halaman Rencana SKP. */
export function TabRencana({ aktif }: { aktif: "daftar" | "pohon" }) {
  return (
    <TabNav
      label="Tampilan Rencana SKP"
      items={[
        { href: "/rencana", label: "Daftar RHK", icon: List, aktif: aktif === "daftar" },
        { href: "/rencana?tampilan=pohon", label: "Pohon Kinerja", icon: Network, aktif: aktif === "pohon" },
      ]}
    />
  );
}
