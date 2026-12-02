import { teksBukti } from "@/lib/bukti";
import { isTerjadwal, rentangPeriode, type Periode } from "@/lib/periode";

export interface LogUntukAudit {
  id: string;
  tanggal: string;
  rhk_id?: string | null;
  nama_aktivitas: string;
  deskripsi?: string;
  dokumen_pendukung?: string[] | null;
  link_bukti?: string | null;
  is_holiday?: boolean;
}

export interface RhkUntukAudit {
  id?: string;
  code?: string;
  link_bukti?: string | null;
}

export interface KelompokDuplikatLog {
  kunci: string;
  alasan: "tanggal_sama" | "mirip_berdekatan";
  tanggalUtama: string;
  namaAktivitas: string;
  logIds: string[];
}

export interface HasilAuditLog {
  duplikatIds: Set<string>;
  tanpaBuktiIds: Set<string>;
  kelompokDuplikat: KelompokDuplikatLog[];
  jumlahDiperiksa: number;
}

export interface StatusEvaluasiTriwulan {
  mendekatiEvaluasi: boolean;
  sisaHari: number | null;
  label: string | null;
}

const STOPWORDS_ID = new Set([
  "dan",
  "atau",
  "yang",
  "dengan",
  "untuk",
  "dari",
  "pada",
  "dalam",
  "kegiatan",
  "pelaksanaan",
  "penyusunan",
  "pengisian",
]);

export function normalisasiTeksLog(teks: string): string {
  return teks
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function himpunanKata(norm: string): Set<string> {
  const kata = norm
    .split(" ")
    .filter((k) => k.length >= 3 && !STOPWORDS_ID.has(k));
  return new Set(kata.length >= 2 ? kata : norm.split(" ").filter((k) => k.length >= 2));
}

function jaccardKata(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let irisan = 0;
  for (const x of a) {
    if (b.has(x)) irisan++;
  }
  return irisan / (a.size + b.size - irisan);
}

function selisihHari(tglA: string, tglB: string): number {
  const msA = Date.parse(`${tglA}T00:00:00Z`);
  const msB = Date.parse(`${tglB}T00:00:00Z`);
  if (!Number.isFinite(msA) || !Number.isFinite(msB)) return 999;
  return Math.abs(Math.round((msA - msB) / 86_400_000));
}

/**
 * Audit deterministik tanpa AI untuk mendeteksi:
 * 1) Log tanpa bukti dukung (tidak ada dokumen pendukung, tautan bukti, folder RHK, maupun folder utama).
 * 2) Kemungkinan log duplikat (sama di tanggal yang sama, atau sangat mirip pada rentang <= 2 hari di RHK yang sama).
 */
export function auditKualitasLog<L extends LogUntukAudit>(
  logs: L[],
  rhkMap: Map<string, RhkUntukAudit>,
  folderUtama: string | null | undefined,
  hariIni: string,
): HasilAuditLog {
  const duplikatIds = new Set<string>();
  const tanpaBuktiIds = new Set<string>();
  const kerja = logs.filter((l) => !l.is_holiday);

  for (const log of kerja) {
    const rhk = log.rhk_id ? rhkMap.get(log.rhk_id) : undefined;
    if (!isTerjadwal(log, hariIni) && !teksBukti(log, rhk?.link_bukti, folderUtama)) {
      tanpaBuktiIds.add(log.id);
    }
  }

  const perTanggal = new Map<string, L[]>();
  for (const log of kerja) {
    const norm = normalisasiTeksLog(log.nama_aktivitas);
    if (!norm) continue;
    const kunci = `${log.tanggal}::${log.rhk_id ?? "-"}::${norm}`;
    const arr = perTanggal.get(kunci) ?? [];
    arr.push(log);
    perTanggal.set(kunci, arr);
  }

  const kelompokDuplikat: KelompokDuplikatLog[] = [];
  for (const [kunci, grup] of perTanggal.entries()) {
    if (grup.length < 2) continue;
    for (const item of grup) duplikatIds.add(item.id);
    kelompokDuplikat.push({
      kunci,
      alasan: "tanggal_sama",
      tanggalUtama: grup[0].tanggal,
      namaAktivitas: grup[0].nama_aktivitas,
      logIds: grup.map((g) => g.id),
    });
  }

  // Deteksi kemiripan tinggi (Jaccard >= 0.85 atau judul normalisasi identik) pada RHK sama dalam jarak 1-2 hari.
  const fitur = kerja.map((log) => {
    const norm = normalisasiTeksLog(log.nama_aktivitas);
    return {
      log,
      norm,
      kata: himpunanKata(norm),
    };
  });

  const pasanganSudah = new Set<string>();
  for (let i = 0; i < fitur.length; i++) {
    const a = fitur[i];
    if (!a.norm || a.kata.size < 3) continue;
    for (let j = i + 1; j < fitur.length; j++) {
      const b = fitur[j];
      if (!b.norm || b.kata.size < 3) continue;
      if (a.log.tanggal === b.log.tanggal && (a.log.rhk_id ?? null) === (b.log.rhk_id ?? null) && a.norm === b.norm) {
        continue; // Sudah tercakup dalam kelompok tanggal_sama.
      }
      if ((a.log.rhk_id ?? null) !== (b.log.rhk_id ?? null)) continue;
      const jarak = selisihHari(a.log.tanggal, b.log.tanggal);
      if (jarak > 2) continue;
      const mirip = a.norm === b.norm || jaccardKata(a.kata, b.kata) >= 0.85;
      if (!mirip) continue;

      duplikatIds.add(a.log.id);
      duplikatIds.add(b.log.id);
      const idPair = [a.log.id, b.log.id].sort().join(":");
      if (!pasanganSudah.has(idPair)) {
        pasanganSudah.add(idPair);
        kelompokDuplikat.push({
          kunci: `mirip:${idPair}`,
          alasan: "mirip_berdekatan",
          tanggalUtama: a.log.tanggal,
          namaAktivitas: a.log.nama_aktivitas,
          logIds: [a.log.id, b.log.id],
        });
      }
    }
  }

  return {
    duplikatIds,
    tanpaBuktiIds,
    kelompokDuplikat,
    jumlahDiperiksa: kerja.length,
  };
}

/**
 * Cek apakah hari ini mendekati akhir periode evaluasi triwulan (<= 14 hari menuju tanggal akhir TW,
 * atau triwulan baru berakhir <= 14 hari yang lalu saat penyusunan laporan).
 */
export function statusEvaluasiTriwulan(
  periode: Exclude<Periode, "Tahunan"> | "ALL" | "Tahunan",
  tahun: number,
  hariIni: string,
): StatusEvaluasiTriwulan {
  if (periode === "ALL" || periode === "Tahunan") {
    return { mendekatiEvaluasi: false, sisaHari: null, label: null };
  }
  const { mulai, akhir } = rentangPeriode(periode, tahun);
  const msSekarang = Date.parse(`${hariIni}T00:00:00Z`);
  const msMulai = Date.parse(`${mulai}T00:00:00Z`);
  const msAkhir = Date.parse(`${akhir}T00:00:00Z`);
  if (!Number.isFinite(msSekarang) || !Number.isFinite(msMulai) || !Number.isFinite(msAkhir)) {
    return { mendekatiEvaluasi: false, sisaHari: null, label: null };
  }

  const sisaHari = Math.round((msAkhir - msSekarang) / 86_400_000);
  if (msSekarang >= msMulai && sisaHari >= 0 && sisaHari <= 14) {
    return {
      mendekatiEvaluasi: true,
      sisaHari,
      label:
        sisaHari === 0
          ? `Hari terakhir ${periode} ${tahun}`
          : `${sisaHari} hari menjelang akhir ${periode} ${tahun}`,
    };
  }
  if (sisaHari < 0 && sisaHari >= -14) {
    return {
      mendekatiEvaluasi: true,
      sisaHari,
      label: `Masa evaluasi ${periode} ${tahun} baru masuk`,
    };
  }
  return { mendekatiEvaluasi: false, sisaHari: null, label: null };
}
