import { PageHeader, Tag } from "@/components/notion/ui";
import { serverSupabase } from "@/lib/sesi-server";
import { ambilIsianPersona } from "@/lib/persona-server";
import { bacaKontakAdmin } from "@/lib/kontak";
import { FormPersonaBawaan } from "./form-persona-bawaan";

export const metadata = { title: "Pengaturan Global · Admin · Jejak Kinerja" };

export default async function HalamanAdminPengaturan() {
  const supabase = await serverSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { admin } = await ambilIsianPersona(supabase, user?.id ?? "");
  const kontak = bacaKontakAdmin();
  const aiProvider = process.env.AI_PROVIDER || "river";

  return (
    <div className="space-y-6">
      <PageHeader
        icon="⚙️"
        title="Pengaturan Global"
        description="Atur persona bawaan asisten AI untuk seluruh pengguna yang belum menyesuaikan persona pribadi, serta tinjau status konfigurasi server."
      />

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

      <section aria-labelledby="judul-status-sistem" className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <h2 id="judul-status-sistem" className="text-[15px] font-semibold text-slate-800">Status Konfigurasi</h2>
        <dl className="grid gap-3 text-[13px] sm:grid-cols-3">
          <div className="rounded-md border border-slate-200 bg-slate-50/60 p-3">
            <dt className="text-[11px] uppercase tracking-wider text-slate-500">Penyedia AI</dt>
            <dd className="mt-1 flex items-center gap-2 font-medium text-slate-900">
              <span>{aiProvider}</span>
              <Tag color={aiProvider === "palsu" ? "yellow" : "green"}>
                {aiProvider === "palsu" ? "Simulasi" : "Aktif"}
              </Tag>
            </dd>
          </div>
          <div className="rounded-md border border-slate-200 bg-slate-50/60 p-3">
            <dt className="text-[11px] uppercase tracking-wider text-slate-500">CS Telegram</dt>
            <dd className="mt-1 font-medium text-slate-900">
              {kontak.telegram ? `@${kontak.telegram}` : <span className="text-slate-600">Belum diatur</span>}
            </dd>
          </div>
          <div className="rounded-md border border-slate-200 bg-slate-50/60 p-3">
            <dt className="text-[11px] uppercase tracking-wider text-slate-500">WhatsApp Bisnis CS</dt>
            <dd className="mt-1 font-medium text-slate-900">
              {kontak.wa ? kontak.wa : <span className="text-slate-600">Belum diatur</span>}
            </dd>
          </div>
        </dl>
        <p className="text-[12px] text-slate-600">
          Nilai kunci API dan rahasia lingkungan sengaja tidak pernah ditampilkan di antarmuka web.
        </p>
      </section>
    </div>
  );
}
