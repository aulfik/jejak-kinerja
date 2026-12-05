import { redirect } from "next/navigation";
import { PageHeader } from "@/components/notion/ui";
import { ambilNotifikasiPengguna, sinkronkanNotifikasiPengguna } from "@/lib/notifikasi-server";
import { ambilUserCached, serverSupabase } from "@/lib/sesi-server";
import { konteksTahun } from "@/lib/tahun-server";
import { DaftarAktivitas } from "./daftar-aktivitas";

export const metadata = { title: "Aktivitas & Notifikasi · Jejak Kinerja" };

export default async function HalamanAktivitas() {
  const [user, supabase, { tahun, hariIni }] = await Promise.all([
    ambilUserCached(),
    serverSupabase(),
    konteksTahun(),
  ]);
  if (!user) redirect("/masuk");

  await sinkronkanNotifikasiPengguna(supabase, user.id, tahun, hariIni);
  const { items } = await ambilNotifikasiPengguna(supabase);

  return (
    <div className="jk-wadah-app mx-auto max-w-3xl space-y-6 py-2">
      <PageHeader
        icon="🔔"
        title="Aktivitas & Notifikasi"
        description="Pengingat hari kerja kosong, tenggat triwulan SKP, saldo kredit AI, tinjauan ingatan, serta hasil impor log massal."
      />
      <DaftarAktivitas awalItems={items} />
    </div>
  );
}
