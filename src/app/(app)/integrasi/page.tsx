import { PageHeader } from "@/components/notion/ui";
import { ambilStatusDrive } from "@/lib/drive-server";
import { ambilKontakAdmin } from "@/lib/kontak-server";
import { URL_EKSTENSI } from "@/lib/portal";
import { ambilProfilCached, ambilUserCached, serverSupabase } from "@/lib/sesi-server";
import { konteksTahun } from "@/lib/tahun-server";
import { NavPengaturan } from "../pengaturan/nav-pengaturan";
import { KartuIntegrasi } from "./kartu-integrasi";
import { KartuMcp } from "./kartu-mcp";
import type { BarisAuditMcp, BarisTokenMcp, StatusAuditMcp } from "@/lib/mcp-token";

export const metadata = { title: "Integrasi · Jejak Kinerja" };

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
    { count: jumlahBayar },
    { count: jumlahLogTahun },
    { count: jumlahLogPortal },
    { data: tautanTelegram },
    { data: kodeTelegram },
    { data: mcpTokensRaw },
    { data: mcpAuditRaw },
    driveAwal,
    kontakAdmin,
  ] = await Promise.all([
    supabase.from("pembayaran").select("id", { count: "exact", head: true }),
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
    supabase
      .from("mcp_token")
      .select("id, nama, prefix, scope, berlaku_sampai, terakhir_dipakai_at, revoked_at, created_at")
      .order("created_at", { ascending: false }),
    supabase
      .from("mcp_audit_log")
      .select("id, token_id, token_nama, tool, status, durasi_ms, ringkasan, created_at")
      .order("created_at", { ascending: false })
      .limit(25),
    user ? ambilStatusDrive(supabase, user.id) : null,
    ambilKontakAdmin(),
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
  const appUrl =
    process.env.APP_URL?.trim() || process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://jejakkinerja.id";

  const pesanDriveAwal = params.drive_galat
    ? { jenis: "galat" as const, teks: params.drive_galat }
    : params.drive === "terhubung"
      ? { jenis: "sukses" as const, teks: "Akun Google Drive berhasil ditautkan." }
      : null;

  return (
    <div className="mx-auto max-w-3xl space-y-6 py-2">
      <NavPengaturan />
      <PageHeader
        icon="🔌"
        title="Integrasi"
        description="Pusat tautan Google Drive, ekspor kalender iCal (.ics), ekstensi portal e-Kinerja, Bot Telegram, dan Server MCP."
      />
      <KartuIntegrasi
        folderAwal={profile?.folder_drive_utama ?? ""}
        driveAwal={driveAwal ?? undefined}
        pesanDriveAwal={pesanDriveAwal}
        tahunAktif={tahun}
        pilihanTahun={pilihan}
        jumlahLogTahun={jumlahLogTahun ?? 0}
        jumlahLogPortal={jumlahLogPortal ?? 0}
        pernahBeli={(jumlahBayar ?? 0) > 0}
        urlEkstensi={URL_EKSTENSI || null}
        telegramAdmin={kontakAdmin.telegram}
        telegramAwal={{
          botUsername: process.env.TELEGRAM_BOT_USERNAME?.trim() || null,
          terhubung: Boolean(tautanTelegram?.aktif),
          username: (tautanTelegram?.username as string | null) ?? null,
          kodeAktif: (kodeTelegram?.kode as string | null) ?? null,
          berlakuSampai: (kodeTelegram?.berlaku_sampai as string | null) ?? null,
        }}
      />
      <KartuMcp tokensAwal={mcpTokensAwal} auditAwal={mcpAuditAwal} appUrl={appUrl} />
    </div>
  );
}
