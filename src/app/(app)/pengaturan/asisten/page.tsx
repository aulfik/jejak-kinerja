import { ambilUserCached, serverSupabase } from "@/lib/sesi-server";
import { PageHeader } from "@/components/notion/ui";
import { ambilIsianPersona } from "@/lib/persona-server";
import { ambilIngatan } from "@/lib/konteks-pengguna";
import { konteksTahun } from "@/lib/tahun-server";
import { usulkanPembaruanKodeIngatan, type Ingatan, type RhkRingkasPemetaan } from "@/lib/ingatan";
import { FormPersona } from "../form-persona";
import { FormIngatan } from "../form-ingatan";
import { FormKunciAi } from "../form-kunci-ai";
import { ambilRingkasanKunciAi } from "@/lib/kunci-ai-server";

export const metadata = { title: "Asisten · Pengaturan · Jejak Kinerja" };

export default async function HalamanAsisten() {
  const [supabase, user, { tahun, denganRencana, hariIni, rencanaId }] = await Promise.all([
    serverSupabase(),
    ambilUserCached(),
    konteksTahun(),
  ]);

  const adaTahunLebihLama = denganRencana.some((t) => t < tahun);
  const tahunLama = adaTahunLebihLama ? Math.max(...denganRencana.filter((t) => t < tahun)) : null;
  const [persona, ingatan, ringkasKunciAi, rencanaBaru, rencanaLama] = await Promise.all([
    ambilIsianPersona(supabase, user?.id ?? ""),
    ambilIngatan(supabase, user?.id ?? "").catch(() => []),
    ambilRingkasanKunciAi(supabase),
    adaTahunLebihLama
      ? (() => {
          let q = supabase
            .from("rencana_skp")
            .select("created_at, rhk(code, title, short_title)")
            .eq("tahun", tahun)
            .eq("status", "aktif");
          if (rencanaId) q = q.eq("id", rencanaId);
          else q = q.order("created_at", { ascending: false });
          return q.limit(1);
        })()
      : Promise.resolve({ data: null }),
    tahunLama !== null
      ? supabase
          .from("rencana_skp")
          .select("rhk(code, title, short_title)")
          .eq("tahun", tahunLama)
          .eq("status", "aktif")
          .order("created_at", { ascending: false })
          .limit(1)
      : Promise.resolve({ data: null }),
  ]);

  const rowBaru = (Array.isArray(rencanaBaru.data) ? rencanaBaru.data[0] : rencanaBaru.data) as
    | { created_at?: string; rhk?: RhkRingkasPemetaan[] }
    | null
    | undefined;
  const rowLama = (Array.isArray(rencanaLama.data) ? rencanaLama.data[0] : rencanaLama.data) as
    | { rhk?: RhkRingkasPemetaan[] }
    | null
    | undefined;
  const batasTinjauAt = rowBaru?.created_at ?? null;
  const rhkBaru = (rowBaru?.rhk ?? []) as RhkRingkasPemetaan[];
  const rhkLama = (rowLama?.rhk ?? []) as RhkRingkasPemetaan[];
  const saranKode = adaTahunLebihLama
    ? usulkanPembaruanKodeIngatan(ingatan as Ingatan[], rhkLama, rhkBaru)
    : [];

  return (
    <>
      <PageHeader
        icon="🤖"
        title="Asisten"
        description="Atur gaya bicara asisten dan hal yang perlu diingatnya. Berlaku lintas tahun SKP."
      />

      <section aria-labelledby="judul-persona" className="rounded-lg border border-slate-200 bg-white p-5 space-y-2">
        <h2 id="judul-persona" className="text-[15px] font-semibold text-slate-800">Gaya Bicara Asisten AI</h2>
        <p className="text-[13px] text-slate-600">Atur cara asisten menyapa dan membalas Anda di chat.</p>
        <FormPersona admin={persona.admin} awal={persona.pengguna} />
      </section>

      <section aria-labelledby="judul-kunci-ai" className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <h2 id="judul-kunci-ai" className="text-[15px] font-semibold text-slate-800">
          Kunci API Pribadi (Anthropic &amp; OpenAI)
        </h2>
        <p className="text-[13px] text-slate-600">
          Opsional: gunakan kunci API Anthropic atau OpenAI milik Anda sendiri agar pemanggilan AI langsung memakai
          kuota API pribadi tanpa memotong kredit platform.
        </p>
        <FormKunciAi awal={ringkasKunciAi} />
      </section>

      <section aria-labelledby="judul-ingatan" className="rounded-lg border border-slate-200 bg-white p-5 space-y-2">
        <h2 id="judul-ingatan" className="text-[15px] font-semibold text-slate-800">Ingatan Asisten</h2>
        <p className="text-[13px] text-slate-600">
          Hal yang perlu diingat asisten di setiap chat: tugas unit kerja, aplikasi yang dikelola, mata kuliah dan kelas,
          SK penugasan, atau kebiasaan pencatatan Anda. Dipakai untuk melengkapi draf; cerita Anda tetap yang utama.
        </p>
        <FormIngatan
          awal={ingatan}
          tahunBaru={tahun}
          hariIni={hariIni}
          batasTinjauAt={batasTinjauAt}
          cekKonten={adaTahunLebihLama}
          saranKode={saranKode}
        />
      </section>
    </>
  );
}
