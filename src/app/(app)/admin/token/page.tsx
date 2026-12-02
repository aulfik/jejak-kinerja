import { PageHeader } from "@/components/notion/ui";
import { ambilDataTokenAdmin } from "@/lib/token-admin-server";
import { DashboardToken } from "./dashboard-token";

export const metadata = { title: "Token & Biaya AI · Admin · Jejak Kinerja" };

export default async function HalamanAdminToken() {
  const data = await ambilDataTokenAdmin(30);

  return (
    <div className="space-y-6">
      <PageHeader
        icon="📈"
        title="Token & Biaya River AI"
        description="Pantau estimasi sisa saldo, efisiensi cache prompt, margin kredit vs biaya token, log request ID, dan rekonsiliasi River Console."
      />
      <DashboardToken awal={data} />
    </div>
  );
}
