import { NextResponse } from "next/server";
import { wajibAdminApi } from "@/lib/admin-server";
import { SkemaTugasCron } from "@/lib/cron";
import { ambilRiwayatCronAdmin, jalankanPemeliharaanHarian } from "@/lib/cron-server";

export async function GET() {
  const auth = await wajibAdminApi();
  if (!auth.ok) return auth.response;

  const riwayat = await ambilRiwayatCronAdmin(15);
  return NextResponse.json({
    cronSecretTerpasang: Boolean(process.env.CRON_SECRET?.trim()),
    riwayat,
  });
}

export async function POST(request: Request) {
  const auth = await wajibAdminApi();
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as { tugas?: unknown } | null;
  const parsed = SkemaTugasCron.safeParse(body?.tugas ?? "semua");
  if (!parsed.success) {
    return NextResponse.json({ galat: "Jenis tugas pemeliharaan tidak valid." }, { status: 400 });
  }

  const hasil = await jalankanPemeliharaanHarian({
    tugas: parsed.data,
    pemicu: `admin:${auth.user.email ?? auth.user.id}`,
  });
  const riwayat = await ambilRiwayatCronAdmin(15);

  return NextResponse.json(
    { ...hasil, riwayat },
    { status: hasil.ok ? 200 : 500 },
  );
}
