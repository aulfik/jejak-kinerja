import { statusHari, tanggalPanjang, type HariLibur, type LogKalender } from "@/lib/kalender";
import { mundurHari, rentangPeriode, type Periode } from "@/lib/periode";

// Pengingat di dalam aplikasi (setara HEARTBEAT.md): dihitung saat halaman dibuka, tanpa AI dan tanpa notifikasi luar.

export const HARI_DIPERIKSA = 14;

export type Pengingat = { jenis: "log" | "realisasi"; pesan: string; tautan: string; label: string };

export function susunPengingat(o: {
  hariIni: string;
  mulaiPeriode: string;
  tahun: number;
  logs: LogKalender[];
  libur: HariLibur[];
  /** Periode yang sudah punya realisasi tersimpan (minimal satu RHK). */
  realisasiAda: Set<string>;
  jumlahRhk: number;
}): Pengingat[] {
  const hasil: Pengingat[] = [];
  const liburPer = new Map(o.libur.map((l) => [l.tanggal, l]));

  // Hari kerja tanpa log dalam 14 hari terakhir (hari ini belum dihitung).
  const kosong: string[] = [];
  for (let i = HARI_DIPERIKSA; i >= 1; i--) {
    const t = mundurHari(o.hariIni, i);
    const s = statusHari(t, {
      hariIni: o.hariIni,
      mulaiPeriode: o.mulaiPeriode,
      logs: o.logs.filter((l) => l.tanggal === t),
      libur: liburPer.get(t) ?? null,
    });
    if (s === "belum_diisi") kosong.push(t);
  }
  if (kosong.length) {
    const contoh = kosong.slice(-3).map((t) => tanggalPanjang(t)).join(", ");
    hasil.push({
      jenis: "log",
      pesan: `${kosong.length} hari kerja dalam ${HARI_DIPERIKSA} hari terakhir belum ada log${kosong.length > 3 ? `, terakhir ${contoh}` : `: ${contoh}`}.`,
      tautan: `/catat?tanggal=${kosong[kosong.length - 1]}`,
      label: "Catat sekarang",
    });
  }

  if (o.jumlahRhk > 0) {
    for (const tw of ["TW1", "TW2", "TW3", "TW4"] as Periode[]) {
      const { akhir } = rentangPeriode(tw, o.tahun);
      const selisih = (Date.parse(akhir) - Date.parse(o.hariIni)) / 86_400_000;
      if (o.realisasiAda.has(tw)) continue;
      if (selisih < 0 && selisih >= -30) {
        hasil.push({
          jenis: "realisasi",
          pesan: `${tw} sudah berakhir (${tanggalPanjang(akhir)}), realisasinya belum disusun.`,
          tautan: `/realisasi?periode=${tw}`,
          label: "Susun realisasi",
        });
      } else if (selisih >= 0 && selisih <= 14) {
        hasil.push({
          jenis: "realisasi",
          pesan: `${tw} berakhir ${tanggalPanjang(akhir)}. Lengkapi log dan bukti, lalu susun realisasinya.`,
          tautan: `/realisasi?periode=${tw}`,
          label: "Buka realisasi",
        });
      }
    }
  }
  return hasil;
}
