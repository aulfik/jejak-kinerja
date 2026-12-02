import { PageHeader } from "@/components/notion/ui";
import { serverSupabase } from "@/lib/sesi-server";
import { ambilIsianPersona } from "@/lib/persona-server";
import { bacaKontakAdmin, bersihkanHandleTelegram, bersihkanNomorWa } from "@/lib/kontak";
import { sedangProduksi } from "@/lib/ai-penyedia";
import { ambilDaftarPenyediaAdminUi, ambilKonfigAiGlobalServer } from "@/lib/ai-penyedia-server";
import { FormPersonaBawaan } from "./form-persona-bawaan";
import { FormPenyediaAi } from "./form-penyedia-ai";
import { FormKontakCs } from "./form-kontak-cs";

export const metadata = { title: "Pengaturan Global · Admin · Jejak Kinerja" };

export default async function HalamanAdminPengaturan() {
  const supabase = await serverSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [{ admin }, daftarPenyedia, konfigGlobal, { data: kontakRow }] = await Promise.all([
    ambilIsianPersona(supabase, user?.id ?? ""),
    ambilDaftarPenyediaAdminUi(supabase).catch(() => []),
    ambilKonfigAiGlobalServer(supabase),
    supabase.from("kontak_dukungan").select("telegram_admin, wa_admin").eq("id", "utama").maybeSingle(),
  ]);

  const kontakEnv = bacaKontakAdmin();
  const kontakDb = {
    telegram: bersihkanHandleTelegram((kontakRow?.telegram_admin as string | null) ?? null),
    wa: bersihkanNomorWa((kontakRow?.wa_admin as string | null) ?? null),
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon="⚙️"
        title="Pengaturan Global"
        description="Kelola penyedia AI utama dan cadangan, kontak CS publik, serta persona bawaan asisten AI."
      />

      <section aria-labelledby="judul-penyedia-ai" className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <div>
          <h2 id="judul-penyedia-ai" className="text-[15px] font-semibold text-slate-800">
            Penyedia AI, API Key &amp; Base URL (Utama &amp; Cadangan)
          </h2>
          <p className="mt-1 text-[13px] text-slate-600">
            Atur penyedia utama, daftar cadangan failover, Base URL kustom, dan uji koneksi tanpa menyentuh berkas environment server.
          </p>
        </div>
        <FormPenyediaAi
          daftarAwal={daftarPenyedia}
          konfigAwal={konfigGlobal}
          envProvider={process.env.AI_PROVIDER || "anthropic"}
          modeProduksi={sedangProduksi()}
        />
      </section>

      <section aria-labelledby="judul-kontak-cs" className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <div>
          <h2 id="judul-kontak-cs" className="text-[15px] font-semibold text-slate-800">
            Kontak CS (Telegram &amp; WhatsApp Bisnis CS)
          </h2>
          <p className="mt-1 text-[13px] text-slate-600">
            Tampil di halaman publik dan menu bantuan pembelian kredit. Jika dikosongkan, sistem otomatis mengikuti nilai environment server.
          </p>
        </div>
        <FormKontakCs awalDb={kontakDb} fallbackEnv={kontakEnv} />
      </section>

      <section aria-labelledby="judul-persona-bawaan" className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <div>
          <h2 id="judul-persona-bawaan" className="text-[15px] font-semibold text-slate-800">
            Persona Bawaan Asisten AI
          </h2>
          <p className="mt-1 text-[13px] text-slate-600">
            Berlaku untuk seluruh pengguna bila kolom tersebut dibiarkan mengikuti bawaan di Pengaturan → Asisten.
          </p>
        </div>
        <FormPersonaBawaan awal={admin} />
      </section>
    </div>
  );
}
