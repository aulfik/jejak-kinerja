import { ambilRencanaAktifCached } from "@/lib/data";
import { PERIODE, triwulanDari, type Periode } from "@/lib/periode";
import { konteksTahun } from "@/lib/tahun-server";
import { tahunDari } from "@/lib/tahun";
import { bacaKontakAdmin } from "@/lib/kontak";
import { RencanaBelumAda } from "@/components/rencana-belum-ada";
import { ambilKreditCached, serverSupabase } from "@/lib/sesi-server";
import { Realisasi } from "./realisasi";
import { KiatHalaman, Istilah } from "@/components/onboarding";
import { ARTI_ISTILAH } from "@/lib/onboarding";

export default async function HalamanRealisasi({
  searchParams,
}: {
  searchParams: Promise<{ periode?: string }>;
}) {
  const [supabase, { tahun, denganRencana, hariIni }] = await Promise.all([serverSupabase(), konteksTahun()]);
  const rencana = await ambilRencanaAktifCached(tahun);

  if (!rencana) {
    return (
      <RencanaBelumAda
        icon="📊"
        judul={`Realisasi ${tahun}`}
        tahun={tahun}
        tahunLain={denganRencana}
        keterangan="Realisasi disusun dari log yang sudah punya RHK."
      />
    );
  }

  const { periode: p } = await searchParams;
  const periode: Periode = PERIODE.includes(p as Periode)
    ? (p as Periode)
    : // Tahun lalu (mis. Januari 2027 membuka 2026) → TW4, tenggat yang sedang berjalan.
      triwulanDari(tahun < tahunDari(hariIni) ? `${tahun}-12-31` : hariIni);

  const [{ data: tersimpan }, kredit] = await Promise.all([
    supabase
      .from("realisasi")
      .select("rhk_id, teks, updated_at")
      .eq("periode", periode)
      .eq("tahun", rencana.tahun),
    ambilKreditCached(),
  ]);

  return (
    <>
      <KiatHalaman kunci="kiat:realisasi" judul="Cara menyusun realisasi">
        <p>Pilih periode (<Istilah arti={ARTI_ISTILAH.TW}>TW</Istilah> atau Tahunan), tekan <strong>Susun dengan AI</strong>, lalu periksa narasi setiap <Istilah arti={ARTI_ISTILAH.RHK}>RHK</Istilah>. Simpan, lalu salin ke portal.</p>
      </KiatHalaman>
      <Realisasi
        key={periode}
        periode={periode}
        tahun={rencana.tahun}
        rhk={rencana.rhk.map((r) => ({
          id: r.id,
          code: r.code,
          shortTitle: r.short_title,
          title: r.title,
          jenis: r.jenis,
        }))}
        tersimpan={Object.fromEntries((tersimpan ?? []).map((t) => [t.rhk_id, t.teks]))}
        waAdmin={bacaKontakAdmin().wa}
        telegramAdmin={bacaKontakAdmin().telegram}
        kredit={kredit?.saldo ?? null}
      />
    </>
  );
}
