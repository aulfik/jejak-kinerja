import { NextResponse } from "next/server";
import { SkemaTugasCron, verifikasiRahasiaCron, type TugasCron } from "@/lib/cron";
import { jalankanPemeliharaanHarian } from "@/lib/cron-server";

export const maxDuration = 60;

async function tanganiCron(request: Request) {
  const secretDiharapkan = process.env.CRON_SECRET?.trim();
  if (!secretDiharapkan) {
    console.error("[cron/pemeliharaan] CRON_SECRET belum dikonfigurasi.");
    return NextResponse.json(
      { galat: "Layanan pemeliharaan belum diaktifkan di server ini." },
      { status: 503 },
    );
  }

  const sah = verifikasiRahasiaCron(
    request.headers.get("authorization"),
    request.headers.get("x-cron-secret"),
    secretDiharapkan,
  );
  if (!sah) {
    return NextResponse.json({ galat: "Token cron tidak valid." }, { status: 401 });
  }

  const url = new URL(request.url);
  let tugasRaw: unknown = url.searchParams.get("tugas") ?? undefined;
  if (!tugasRaw && request.method === "POST") {
    const body = (await request.json().catch(() => null)) as { tugas?: unknown } | null;
    tugasRaw = body?.tugas;
  }

  const tugasParsed = SkemaTugasCron.safeParse(tugasRaw ?? "semua");
  if (!tugasParsed.success) {
    return NextResponse.json({ galat: "Parameter tugas cron tidak valid." }, { status: 400 });
  }

  const tugas: TugasCron = tugasParsed.data;
  const hasil = await jalankanPemeliharaanHarian({ tugas, pemicu: "cron_http" });

  return NextResponse.json(hasil, { status: hasil.ok ? 200 : 500 });
}

export async function POST(request: Request) {
  return tanganiCron(request);
}

export async function GET(request: Request) {
  return tanganiCron(request);
}
