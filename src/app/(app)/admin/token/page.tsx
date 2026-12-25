import { notFound } from "next/navigation";
import { PageHeader } from "@/components/notion/ui";
import { adalahAdminCached } from "@/lib/admin-server";
import { ambilRiwayatCronAdmin } from "@/lib/cron-server";
import {
  ambilDataTokenAdmin,
  ambilHargaLayananServer,
  ambilSnapshotRiverConsole,
} from "@/lib/token-admin-server";
import { DashboardToken } from "./dashboard-token";
import { KartuCronAdmin } from "./kartu-cron-admin";

export const metadata = { title: "Token & Biaya AI · Admin · Jejak Kinerja" };

export default async function HalamanAdminToken() {
  const admin = await adalahAdminCached();
  if (!admin) notFound();

  const [data, riverAwal, hargaLayananAwal, riwayatCronAwal] = await Promise.all([
    ambilDataTokenAdmin(30),
    ambilSnapshotRiverConsole(),
    ambilHargaLayananServer(),
    ambilRiwayatCronAdmin(15),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        icon="📈"
        title="Token & Biaya River AI"
        description="Terhubung ke River Console API untuk saldo real-time, tarif model resmi, ekspor biaya per request, pengaturan harga layanan, dan pemeliharaan otomatis harian."
      />
      <DashboardToken awal={data} riverAwal={riverAwal} hargaLayananAwal={hargaLayananAwal} />
      <KartuCronAdmin
        cronSecretTerpasang={Boolean(process.env.CRON_SECRET?.trim())}
        riwayatAwal={riwayatCronAwal}
      />
    </div>
  );
}
