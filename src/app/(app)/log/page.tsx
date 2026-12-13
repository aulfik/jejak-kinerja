import { ambilRencanaAktifCached } from "@/lib/data";
import { ambilKredit } from "@/lib/kredit-server";
import { ambilProfilCached, serverSupabase } from "@/lib/sesi-server";
import { PERIODE, rentangPeriode, triwulanDari, type Periode } from "@/lib/periode";
import { konteksTahun } from "@/lib/tahun-server";
import { tahunDari } from "@/lib/tahun";
import Link from "next/link";
import { Callout } from "@/components/notion/ui";
import { ambilHariLiburRentang } from "@/lib/libur-server";
import { bacaBulan, mulaiPeriodeRencana, rentangBulan } from "@/lib/kalender";
import { TabelLog } from "./tabel-log";
import { KalenderLog } from "./kalender-log";
import { TabTampilan } from "./tab-tampilan";
import { ChatLog } from "./chat-log";
import { KiatHalaman, Istilah } from "@/components/onboarding";
import { ARTI_ISTILAH } from "@/lib/onboarding";

const KIAT_LOG = (
  <KiatHalaman kunci="kiat:log" judul="Menyalin ke portal">
    <p>
      Tekan <strong>Salin Berurutan</strong> untuk menyalin log kolom demi kolom ke formulir e-Kinerja. Saring per{" "}
      <Istilah arti={ARTI_ISTILAH.TW}>TW</Istilah> atau bulan, dan impor log lama lewat tombol <strong>Impor</strong>.
    </p>
  </KiatHalaman>
);

const PILIHAN = PERIODE.filter((p) => p !== "Tahunan") as Exclude<Periode, "Tahunan">[];

export const metadata = { title: "Log Harian · Jejak Kinerja" };

export default async function HalamanLog({
  searchParams,
}: {
  searchParams: Promise<{ tw?: string; tampilan?: string; bulan?: string }>;
}) {
  const [supabase, { tahun, hariIni }, { tw: twParam, tampilan, bulan: bulanParam }] = await Promise.all([
    serverSupabase(),
    konteksTahun(),
    searchParams,
  ]);
  const rencana = await ambilRencanaAktifCached(tahun);
  const tahunIni = tahunDari(hariIni);
  // Membuka tahun lalu → bawaan akhir tahun (TW4/Desember); tahun depan → awal tahun.
  const tanggalAcuan = tahun === tahunIni ? hariIni : tahun < tahunIni ? `${tahun}-12-31` : `${tahun}-01-01`;

  if (tampilan === "kalender") {
    const bParam = bacaBulan(bulanParam);
    const b = bParam && bParam.tahun === tahun ? bParam : { tahun, bulan: Number(tanggalAcuan.slice(5, 7)) };
    const { mulai, akhir } = rentangBulan(b.tahun, b.bulan);
    const [profil, { data: logs }, libur] = await Promise.all([
      ambilProfilCached(),
      supabase
        .from("logs")
        .select("id, tanggal, rhk_id, indikator_teks, nama_aktivitas, deskripsi, kuantitas, satuan, dokumen_pendukung, link_bukti, is_holiday, menunggu_rhk, diinput_portal_at")
        .gte("tanggal", mulai)
        .lte("tanggal", akhir)
        .order("created_at"),
      ambilHariLiburRentang(supabase, mulai, akhir),
    ]);
    return (
      <>
        {KIAT_LOG}
        <KalenderLog
          key={`${b.tahun}-${b.bulan}`}
          tahun={b.tahun}
          bulan={b.bulan}
          logs={logs ?? []}
          libur={libur}
          rhkList={rencana?.rhk ?? []}
          hariIni={hariIni}
          mulaiPeriode={mulaiPeriodeRencana(rencana?.periode, tahun)}
          folderUtama={profil?.folder_drive_utama ?? null}
          panelChat={
            <ChatLog key={mulai} mulai={mulai} akhir={akhir} labelRentang={`bulan ${new Date(b.tahun, b.bulan - 1, 15).toLocaleString("id-ID", { month: "long" })} ${b.tahun}`} />
          }
        />
      </>
    );
  }
  // tw=semua: setahun penuh (dipakai tautan "log menunggu RHK").
  const tw: Exclude<Periode, "Tahunan"> | "ALL" =
    twParam === "semua" ? "ALL" : PILIHAN.includes(twParam as never) ? (twParam as Exclude<Periode, "Tahunan">) : triwulanDari(tanggalAcuan);
  const { mulai, akhir } = rentangPeriode(tw === "ALL" ? "Tahunan" : tw, tahun);

  const [profil, { data: logs }, menungguRes, kredit] = await Promise.all([
    ambilProfilCached(),
    supabase
      .from("logs")
      .select("id, tanggal, rhk_id, indikator_teks, nama_aktivitas, deskripsi, kuantitas, satuan, dokumen_pendukung, link_bukti, is_holiday, menunggu_rhk, diinput_portal_at")
      .gte("tanggal", mulai)
      .lte("tanggal", akhir)
      .order("tanggal", { ascending: false })
      .order("created_at", { ascending: false }),
    tw !== "ALL"
      ? supabase
          .from("logs")
          .select("id", { count: "exact", head: true })
          .eq("menunggu_rhk", true)
          .gte("tanggal", `${tahun}-01-01`)
          .lte("tanggal", `${tahun}-12-31`)
      : Promise.resolve({ count: null }),
    ambilKredit(supabase),
  ]);

  // Log tahun ini yang belum punya RHK (dicatat sebelum Rencana SKP-nya ada).
  const menunggu = tw === "ALL" ? (logs ?? []).filter((l) => l.menunggu_rhk).length : (menungguRes.count ?? 0);
  const infoTahun = !rencana ? (
    <Callout icon="🗂️" tone="blue">
      <p className="text-[13px] text-slate-700">
        Rencana SKP {tahun} belum dimasukkan. Log {tahun} disimpan sebagai <strong>menunggu RHK</strong>
        {menunggu ? ` (${menunggu} log)` : ""}.{" "}
        <Link href="/rencana/impor" className="font-medium text-blue-700 hover:underline">
          Masukkan Rencana SKP {tahun} →
        </Link>
      </p>
    </Callout>
  ) : menunggu ? (
    <Callout icon="🗂️" tone="blue">
      <p className="text-[13px] text-slate-700">
        <strong>{menunggu} log</strong> {tahun} masih menunggu RHK. Pilih RHK-nya sekaligus (AI bisa mengusulkan), atau
        satu per satu lewat <em>Ubah</em>.{" "}
        <Link href={`/log/petakan?tahun=${tahun}`} className="font-medium text-blue-700 hover:underline">
          Pilih RHK →
        </Link>
      </p>
    </Callout>
  ) : null;

  return (
    <>
      {KIAT_LOG}
      <TabelLog
        key={`${tahun}-${tw}`}
        logs={logs ?? []}
        rhkList={rencana?.rhk ?? []}
        currentTw={tw}
        tahun={tahun}
        hariIni={hariIni}
        folderUtama={profil?.folder_drive_utama ?? null}
        pernahBeli={Boolean(kredit?.pernahBeli)}
        tabTampilan={
          <>
            <TabTampilan aktif="daftar" />
            {infoTahun}
          </>
        }
        panelChat={<ChatLog key={`${tahun}-${tw}`} mulai={mulai} akhir={akhir} labelRentang={tw === "ALL" ? `tahun ${tahun}` : `${tw} ${tahun}`} />}
      />
    </>
  );
}
