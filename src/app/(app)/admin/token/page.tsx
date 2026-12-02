import { PageHeader } from "@/components/notion/ui";
import {
  ambilDataTokenAdmin,
  ambilHargaLayananServer,
  ambilSnapshotRiverConsole,
} from "@/lib/token-admin-server";
import { DashboardToken } from "./dashboard-token";

export const metadata = { title: "Token & Biaya AI · Admin · Jejak Kinerja" };

export default async function HalamanAdminToken() {
  const [data, riverAwal, hargaLayananAwal] = await Promise.all([
    ambilDataTokenAdmin(30),
    ambilSnapshotRiverConsole(),
    ambilHargaLayananServer(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        icon="📈"
        title="Token & Biaya River AI"
        description="Terhubung ke River Console API untuk saldo real-time, tarif model resmi, ekspor biaya per request, dan pengaturan harga tambahan layanan kredit pengguna."
      />
      <DashboardToken awal={data} riverAwal={riverAwal} hargaLayananAwal={hargaLayananAwal} />
    </div>
  );
}
