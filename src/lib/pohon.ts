// Susunan Pohon Kinerja (Fase 4 langkah 3): penugasan → RHK → TW → kelompok (bulan • aktivitas) → log.
// Murni, tanpa akses data.

import { rentangPeriode, triwulanDari } from "./periode";

export type TW = "TW1" | "TW2" | "TW3" | "TW4";
export const DAFTAR_TW: TW[] = ["TW1", "TW2", "TW3", "TW4"];

export type RhkPohon = {
  id: string;
  code: string;
  jenis: "Utama" | "Tambahan";
  short_title: string;
  title: string;
  target_deskripsi: string | null;
  default_satuan: string | null;
  penugasan_dari: string[];
  link_bukti: string | null;
};

export type LogPohon = {
  id: string;
  tanggal: string;
  rhk_id: string | null;
  indikator_teks?: string | null;
  nama_aktivitas: string;
  deskripsi: string;
  kuantitas: number | null;
  satuan: string | null;
  dokumen_pendukung: string[] | null;
  link_bukti: string | null;
  is_holiday: boolean;
};

export type StatusTw = "tercapai" | "nonaktif" | "belum" | "mendatang";

export type Kelompok = { kunci: string; bulan: string; aktivitas: string; logs: LogPohon[]; volume: number; satuan: string };

export type SimpulTw = {
  tw: TW;
  status: StatusTw;
  alasan: string | null; // diisi bila ditandai tidak aktif
  logs: LogPohon[];
  volume: number;
  satuan: string;
  kelompok: Kelompok[];
};

export type SimpulRhk = RhkPohon & { totalLog: number; totalVolume: number; satuan: string; tw: SimpulTw[] };
export type SimpulPenugasan = { nama: string; rhk: SimpulRhk[] };

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

/** "Mengajar Statistika (kelas B)" → "Mengajar Statistika". */
export function kategoriAktivitas(nama: string): string {
  const k = nama.split("(")[0].trim();
  return k || nama.trim() || "Aktivitas";
}

const vol = (l: LogPohon) => (typeof l.kuantitas === "number" && l.kuantitas > 0 ? l.kuantitas : 1);

export function susunPohon(o: {
  rhk: RhkPohon[];
  logs: LogPohon[];
  nonaktif: { rhk_id: string; periode: string; alasan: string }[];
  hariIni: string;
  tahun: number;
}): SimpulPenugasan[] {
  // Log terjadwal (setelah hari ini) dan log libur bukan realisasi.
  const logSah = o.logs.filter((l) => !l.is_holiday && l.rhk_id && l.tanggal <= o.hariIni);
  const alasan = new Map(o.nonaktif.map((n) => [`${n.rhk_id}|${n.periode}`, n.alasan]));

  const kelompokPenugasan = new Map<string, SimpulRhk[]>();
  for (const r of o.rhk) {
    const logRhk = logSah.filter((l) => l.rhk_id === r.id);
    const satuanBawaan = r.default_satuan || "Kegiatan";
    const tw: SimpulTw[] = DAFTAR_TW.map((t) => {
      const logTw = logRhk.filter((l) => l.tanggal.startsWith(String(o.tahun)) && triwulanDari(l.tanggal) === t);
      const alas = alasan.get(`${r.id}|${t}`) ?? null;
      const mulai = rentangPeriode(t, o.tahun).mulai;
      const status: StatusTw =
        logTw.length > 0 ? "tercapai" : alas ? "nonaktif" : o.hariIni < mulai ? "mendatang" : "belum";
      const peta = new Map<string, Kelompok>();
      for (const l of logTw) {
        const bulan = `${BULAN[Number(l.tanggal.slice(5, 7)) - 1]} ${l.tanggal.slice(0, 4)}`;
        const aktivitas = kategoriAktivitas(l.nama_aktivitas);
        const kunci = `${l.tanggal.slice(0, 7)} • ${aktivitas}`;
        const k = peta.get(kunci) ?? { kunci, bulan, aktivitas, logs: [], volume: 0, satuan: l.satuan || satuanBawaan };
        k.logs.push(l);
        k.volume += vol(l);
        peta.set(kunci, k);
      }
      return {
        tw: t,
        status,
        alasan: alas,
        logs: logTw,
        volume: logTw.reduce((a, l) => a + vol(l), 0),
        satuan: logTw[0]?.satuan || satuanBawaan,
        kelompok: [...peta.values()].sort((a, b) => a.kunci.localeCompare(b.kunci)),
      };
    });
    const simpul: SimpulRhk = {
      ...r,
      totalLog: tw.reduce((a, x) => a + x.logs.length, 0),
      totalVolume: tw.reduce((a, x) => a + x.volume, 0),
      satuan: tw.find((x) => x.logs.length > 0)?.satuan ?? satuanBawaan,
      tw,
    };
    const nama = r.penugasan_dari.map((p) => p.trim()).filter(Boolean).join(" / ") || "Tanpa pemberi penugasan";
    kelompokPenugasan.set(nama, [...(kelompokPenugasan.get(nama) ?? []), simpul]);
  }
  return [...kelompokPenugasan.entries()].map(([nama, rhk]) => ({ nama, rhk }));
}

/** Alasan nonaktif yang sah: 3–300 karakter setelah dirapikan. */
export function rapikanAlasan(s: unknown): string | null {
  if (typeof s !== "string") return null;
  const t = s.trim().replace(/\s+/g, " ");
  return t.length >= 3 && t.length <= 300 ? t : null;
}
