import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { COOKIE_LEBAR } from "@/lib/tata-letak";
import { konteksTahun } from "@/lib/tahun-server";
import { ambilKreditCached, ambilProfilCached, ambilUserCached } from "@/lib/sesi-server";
import { adalahAdminCached } from "@/lib/admin-server";
import { hitungBelumDibacaCached } from "@/lib/notifikasi-server";
import { OnboardingProvider } from "@/components/onboarding";
import { rapikanOnboarding } from "@/lib/onboarding";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [user, { tahun, pilihan, pilihanTambahan, denganRencana, denganLog, logCount }, profile, kredit, isAdmin, notifBelumDibaca, tokoCookie] =
    await Promise.all([
      ambilUserCached(),
      konteksTahun(),
      ambilProfilCached(),
      ambilKreditCached(),
      adalahAdminCached(),
      hitungBelumDibacaCached(),
      cookies(),
    ]);
  if (!user) redirect("/masuk");

  // Pilihan Boxed/Layar Penuh dibaca di server supaya halaman tidak tampil lebar dulu lalu melompat.
  const awalPenuh = tokoCookie.get(COOKIE_LEBAR)?.value !== "boxed";

  return (
    <OnboardingProvider awal={rapikanOnboarding(profile?.onboarding)}>
      <AppShell
        profile={profile}
        tahun={tahun}
        pilihanTahun={pilihan}
        pilihanTahunTambahan={pilihanTambahan}
        denganRencana={denganRencana}
        denganLog={denganLog}
        logCount={logCount}
        kredit={kredit?.saldo ?? null}
        isAdmin={isAdmin}
        notifBelumDibaca={notifBelumDibaca}
        awalPenuh={awalPenuh}
      >
        {children}
      </AppShell>
    </OnboardingProvider>
  );
}
