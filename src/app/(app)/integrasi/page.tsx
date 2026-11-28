import { PageHeader } from "@/components/notion/ui";
import { bacaKontakAdmin } from "@/lib/kontak";
import { URL_EKSTENSI } from "@/lib/portal";
import { ambilProfilCached, serverSupabase } from "@/lib/sesi-server";
import { konteksTahun } from "@/lib/tahun-server";
import { NavPengaturan } from "../pengaturan/nav-pengaturan";
import { KartuIntegrasi } from "./kartu-integrasi";

export const metadata = { title: "Integrasi — Jejak Kinerja" };

export default async function HalamanIntegrasi() {
  const [supabase, profile, { tahun, pilihan }] = await Promise.all([
    serverSupabase(),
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
  ]);

  return (
    <div className="mx-auto max-w-3xl space-y-6 py-2">
      <NavPengaturan />
      <PageHeader
        icon="🔌"
        title="Integrasi"
        description="Pusat tautan Google Drive bukti dukung, ekspor kalender iCal (.ics), ekstensi portal e-Kinerja, dan status Bot Telegram."
      />
      <KartuIntegrasi
        folderAwal={profile?.folder_drive_utama ?? ""}
        tahunAktif={tahun}
        pilihanTahun={pilihan}
        jumlahLogTahun={jumlahLogTahun ?? 0}
        jumlahLogPortal={jumlahLogPortal ?? 0}
        pernahBeli={(jumlahBayar ?? 0) > 0}
        urlEkstensi={URL_EKSTENSI || null}
        telegramAdmin={bacaKontakAdmin().telegram}
        telegramAwal={{
          botUsername: process.env.TELEGRAM_BOT_USERNAME?.trim() || null,
          terhubung: Boolean(tautanTelegram?.aktif),
          username: (tautanTelegram?.username as string | null) ?? null,
          kodeAktif: (kodeTelegram?.kode as string | null) ?? null,
          berlakuSampai: (kodeTelegram?.berlaku_sampai as string | null) ?? null,
        }}
      />
    </div>
  );
}
