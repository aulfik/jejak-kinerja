import { Suspense } from "react";
import { PageHeader } from "@/components/notion/ui";
import { ambilStatusDrive } from "@/lib/drive-server";
import { ambilKontakAdmin } from "@/lib/kontak-server";
import { ambilKredit } from "@/lib/kredit-server";
import { pengingatTelegramAktif } from "@/lib/onboarding";
import { URL_EKSTENSI } from "@/lib/portal";
import { ambilProfilCached, ambilUserCached, serverSupabase } from "@/lib/sesi-server";
import { konteksTahun } from "@/lib/tahun-server";
import { NavPengaturan } from "../pengaturan/nav-pengaturan";
import { KartuIntegrasi } from "./kartu-integrasi";
import { KartuMcp } from "./kartu-mcp";
import { KartuWebhook } from "./kartu-webhook";
import type { BarisAuditMcp, BarisTokenMcp, StatusAuditMcp } from "@/lib/mcp-token";
import type {
  BarisWebhookDelivery,
  BarisWebhookEndpoint,
  EventWebhook,
  EventWebhookAtauUji,
} from "@/lib/webhook";

export const metadata = { title: "Integrasi · Jejak Kinerja" };

function KerangkaKartuIntegrasi({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
      <div className="jk-shimmer h-5 w-48 rounded" />
      <div className="jk-shimmer h-4 w-full rounded" />
      <div className="jk-shimmer h-20 w-full rounded-md" />
    </div>
  );
}

async function BagianMcp({ appUrl }: { appUrl: string }) {
  const supabase = await serverSupabase();
  const [{ data: mcpTokensRaw }, { data: mcpAuditRaw }] = await Promise.all([
    supabase
      .from("mcp_token")
      .select("id, nama, prefix, scope, berlaku_sampai, terakhir_dipakai_at, revoked_at, created_at")
      .order("created_at", { ascending: false }),
    supabase
      .from("mcp_audit_log")
      .select("id, token_id, token_nama, tool, status, durasi_ms, ringkasan, created_at")
      .order("created_at", { ascending: false })
      .limit(25),
  ]);

  const mcpTokensAwal: BarisTokenMcp[] = (mcpTokensRaw ?? []).map((row) => ({
    id: row.id as string,
    nama: row.nama as string,
    prefix: row.prefix as string,
    scope: row.scope === "baca" ? "baca" : "tulis",
    berlakuSampai: (row.berlaku_sampai as string | null) ?? null,
    terakhirDipakaiAt: (row.terakhir_dipakai_at as string | null) ?? null,
    revokedAt: (row.revoked_at as string | null) ?? null,
    createdAt: row.created_at as string,
  }));

  const mcpAuditAwal: BarisAuditMcp[] = (mcpAuditRaw ?? []).map((row) => {
    const s = row.status as string;
    const status: StatusAuditMcp =
      s === "galat" || s === "ditolak_scope" || s === "duplikat" ? s : "sukses";
    return {
      id: row.id as string,
      tokenId: (row.token_id as string | null) ?? null,
      tokenNama: (row.token_nama as string | null) ?? null,
      tool: row.tool as string,
      status,
      durasiMs: (row.durasi_ms as number | null) ?? null,
      ringkasan: (row.ringkasan as string | null) ?? null,
      createdAt: row.created_at as string,
    };
  });

  return <KartuMcp tokensAwal={mcpTokensAwal} auditAwal={mcpAuditAwal} appUrl={appUrl} />;
}

async function BagianWebhook() {
  const supabase = await serverSupabase();
  const [{ data: webhookEndpointsRaw }, { data: webhookDeliveriesRaw }] = await Promise.all([
    supabase
      .from("webhook_endpoint")
      .select(
        "id, nama, url, events, secret_hint, aktif, terakhir_kirim_at, status_terakhir, galat_terakhir, gagal_beruntun, created_at, updated_at",
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("webhook_delivery")
      .select("id, endpoint_id, event, delivery_id, status_http, berhasil, percobaan, durasi_ms, galat, ringkasan, created_at")
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  const webhookEndpointsAwal: BarisWebhookEndpoint[] = (webhookEndpointsRaw ?? []).map((row) => {
    const eventsRaw = Array.isArray(row.events) ? row.events : [];
    const events = eventsRaw.filter(
      (e): e is EventWebhook => e === "log.tersimpan" || e === "log.diperbarui" || e === "realisasi.tersimpan",
    );
    return {
      id: row.id as string,
      nama: row.nama as string,
      url: row.url as string,
      events,
      secretHint: row.secret_hint as string,
      aktif: Boolean(row.aktif),
      terakhirKirimAt: (row.terakhir_kirim_at as string | null) ?? null,
      statusTerakhir: (row.status_terakhir as number | null) ?? null,
      galatTerakhir: (row.galat_terakhir as string | null) ?? null,
      gagalBeruntun: Number(row.gagal_beruntun ?? 0),
      createdAt: row.created_at as string,
      updatedAt: row.updated_at as string,
    };
  });

  const webhookDeliveriesAwal: BarisWebhookDelivery[] = (webhookDeliveriesRaw ?? []).map((row) => {
    const ev = row.event as string;
    const event: EventWebhookAtauUji =
      ev === "log.tersimpan" || ev === "log.diperbarui" || ev === "realisasi.tersimpan" || ev === "webhook.uji"
        ? ev
        : "webhook.uji";
    return {
      id: row.id as string,
      endpointId: row.endpoint_id as string,
      event,
      deliveryId: row.delivery_id as string,
      statusHttp: (row.status_http as number | null) ?? null,
      berhasil: Boolean(row.berhasil),
      percobaan: Number(row.percobaan ?? 1),
      durasiMs: (row.durasi_ms as number | null) ?? null,
      galat: (row.galat as string | null) ?? null,
      ringkasan: (row.ringkasan as string | null) ?? null,
      createdAt: row.created_at as string,
    };
  });

  return <KartuWebhook endpointsAwal={webhookEndpointsAwal} deliveriesAwal={webhookDeliveriesAwal} />;
}

export default async function HalamanIntegrasi({
  searchParams,
}: {
  searchParams: Promise<{ drive?: string; drive_galat?: string }>;
}) {
  const [params, supabase, user, profile, { tahun, pilihan }] = await Promise.all([
    searchParams,
    serverSupabase(),
    ambilUserCached(),
    ambilProfilCached(),
    konteksTahun(),
  ]);

  const sekarangIso = new Date().toISOString();
  const [
    kredit,
    { count: jumlahLogTahun },
    { count: jumlahLogPortal },
    { data: tautanTelegram },
    { data: kodeTelegram },
    driveAwal,
    kontakAdmin,
  ] = await Promise.all([
    ambilKredit(supabase),
    supabase
      .from("logs")
      .select("id", { count: "exact", head: true })
      .gte("tanggal", `${tahun}-01-01`)
      .lte("tanggal", `${tahun}-12-31`),
    supabase.from("logs").select("id", { count: "exact", head: true }).not("diinput_portal_at", "is", null),
    supabase.from("telegram_tautan").select("username, aktif").maybeSingle(),
    supabase
      .from("telegram_kode_tautan")
      .select("kode, berlaku_sampai")
      .is("dipakai_at", null)
      .gt("berlaku_sampai", sekarangIso)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    user ? ambilStatusDrive(supabase, user.id) : null,
    ambilKontakAdmin(),
  ]);

  const appUrl =
    process.env.APP_URL?.trim() || process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://jejakkinerja.id";

  const pesanDriveAwal = params.drive_galat
    ? { jenis: "galat" as const, teks: params.drive_galat }
    : params.drive === "terhubung"
      ? { jenis: "sukses" as const, teks: "Akun Google Drive berhasil ditautkan." }
      : null;

  return (
    <div className="jk-wadah-app mx-auto max-w-3xl space-y-6 py-2">
      <NavPengaturan />
      <PageHeader
        icon="🔌"
        title="Integrasi"
        description="Pusat tautan Google Drive, kalender iCal (.ics), ekstensi portal e-Kinerja, Bot Telegram, Server MCP, dan Outbound Webhook."
      />
      <KartuIntegrasi
        key={tahun}
        folderAwal={profile?.folder_drive_utama ?? ""}
        driveAwal={driveAwal ?? undefined}
        pesanDriveAwal={pesanDriveAwal}
        tahunAktif={tahun}
        pilihanTahun={[...new Set([...pilihan, tahun])].sort((a, b) => b - a)}
        jumlahLogTahun={jumlahLogTahun ?? 0}
        jumlahLogPortal={jumlahLogPortal ?? 0}
        pernahBeli={Boolean(kredit?.pernahBeli)}
        urlEkstensi={URL_EKSTENSI || null}
        telegramAdmin={kontakAdmin.telegram}
        telegramAwal={{
          botUsername: process.env.TELEGRAM_BOT_USERNAME?.trim() || null,
          terhubung: Boolean(tautanTelegram?.aktif),
          username: (tautanTelegram?.username as string | null) ?? null,
          kodeAktif: (kodeTelegram?.kode as string | null) ?? null,
          berlakuSampai: (kodeTelegram?.berlaku_sampai as string | null) ?? null,
          pengingatHarianAktif: pengingatTelegramAktif(profile?.onboarding),
        }}
      />
      <Suspense fallback={<KerangkaKartuIntegrasi label="Memuat integrasi Server MCP" />}>
        <BagianMcp appUrl={appUrl} />
      </Suspense>
      <Suspense fallback={<KerangkaKartuIntegrasi label="Memuat Outbound Webhook" />}>
        <BagianWebhook />
      </Suspense>
    </div>
  );
}
