import { z } from "zod";
import { selBulan, statusHari, type HariLibur, type LogKalender } from "@/lib/kalender";
import { rentangPeriode, triwulanDari } from "@/lib/periode";

export const JENIS_NOTIFIKASI = [
  "log_kosong",
  "tenggat_tw",
  "kredit_menipis",
  "usulan_ingatan",
  "impor_log",
  "sistem",
] as const;

export type JenisNotifikasi = (typeof JENIS_NOTIFIKASI)[number];

export const LABEL_JENIS_NOTIFIKASI: Record<JenisNotifikasi, string> = {
  log_kosong: "Log kosong",
  tenggat_tw: "Tenggat triwulan",
  kredit_menipis: "Kredit menipis",
  usulan_ingatan: "Tinjauan ingatan",
  impor_log: "Impor log",
  sistem: "Sistem",
};

export type WarnaTagNotifikasi = "yellow" | "blue" | "red" | "purple" | "green" | "gray";

export const WARNA_TAG_NOTIFIKASI: Record<JenisNotifikasi, WarnaTagNotifikasi> = {
  log_kosong: "yellow",
  tenggat_tw: "blue",
  kredit_menipis: "red",
  usulan_ingatan: "purple",
  impor_log: "green",
  sistem: "gray",
};

export interface NotifikasiBaris {
  id: string;
  jenis: JenisNotifikasi;
  judul: string;
  isi: string | null;
  tautan: string | null;
  dibaca_at: string | null;
  created_at: string;
}

export interface KandidatNotifikasi {
  kunci: string;
  jenis: JenisNotifikasi;
  judul: string;
  isi: string;
  tautan: string;
}

/** Hanya mengizinkan tautan internal aplikasi diawali `/` tunggal. */
export function validasiTautanInternal(tautan?: string | null): string | null {
  if (!tautan) return null;
  const bersih = tautan.trim();
  if (!bersih.startsWith("/") || bersih.startsWith("//") || /[\r\n]/.test(bersih) || bersih.length > 200) {
    return null;
  }
  return bersih;
}

export const SkemaTandaiNotifikasi = z.union([
  z.object({ semua: z.literal(true) }),
  z.object({ id: z.string().uuid(), dibaca: z.boolean() }),
]);

export interface MasukanPengingatOtomatis {
  hariIni: string;
  tahun: number;
  mulaiPeriode: string;
  punyaRencana: boolean;
  logsBulanIni: LogKalender[];
  liburBulanIni: HariLibur[];
  rhkAktifTanpaRealisasiTw: number;
  saldoKredit: number | null;
  jumlahIngatanKedaluwarsa: number;
  jumlahUsulanKoreksi?: number;
}

function selisihHariIso(awal: string, akhir: string): number {
  const tAwal = Date.parse(`${awal}T00:00:00Z`);
  const tAkhir = Date.parse(`${akhir}T00:00:00Z`);
  if (!Number.isFinite(tAwal) || !Number.isFinite(tAkhir)) return Number.POSITIVE_INFINITY;
  return Math.round((tAkhir - tAwal) / 86_400_000);
}

/**
 * Menghitung daftar pengingat otomatis deterministik dari kondisi SKP, kredit, dan ingatan.
 * Kunci per periode memungkinkan upsert idempoten tanpa menduplikasi notifikasi yang sama.
 */
export function hitungPengingatOtomatis(m: MasukanPengingatOtomatis): KandidatNotifikasi[] {
  const hasil: KandidatNotifikasi[] = [];
  const bulanKey = m.hariIni.slice(0, 7);
  const tahunBerjalanSesuai = m.hariIni.startsWith(`${m.tahun}-`);

  if (m.punyaRencana && tahunBerjalanSesuai) {
    const yr = Number(m.hariIni.slice(0, 4));
    const mo = Number(m.hariIni.slice(5, 7));
    const liburMap = new Map(m.liburBulanIni.map((l) => [l.tanggal, l]));
    const logPerTgl = new Map<string, LogKalender[]>();
    for (const l of m.logsBulanIni) {
      const arr = logPerTgl.get(l.tanggal) ?? [];
      arr.push(l);
      logPerTgl.set(l.tanggal, arr);
    }

    let belumDiisi = 0;
    for (const tgl of selBulan(yr, mo)) {
      if (!tgl) continue;
      const st = statusHari(tgl, {
        hariIni: m.hariIni,
        mulaiPeriode: m.mulaiPeriode,
        logs: logPerTgl.get(tgl) ?? [],
        libur: liburMap.get(tgl) ?? null,
      });
      if (st === "belum_diisi") belumDiisi += 1;
    }

    if (belumDiisi >= 3) {
      hasil.push({
        kunci: `log_kosong:${bulanKey}`,
        jenis: "log_kosong",
        judul: `${belumDiisi} hari kerja bulan ini belum ada catatan log`,
        isi: `Tinjau kalender kegiatan SKP ${m.tahun} untuk melengkapi hari kerja yang belum terisi atau tandai cuti.`,
        tautan: "/log?tampilan=kalender",
      });
    }
  }

  if (tahunBerjalanSesuai && m.rhkAktifTanpaRealisasiTw > 0) {
    const tw = triwulanDari(m.hariIni);
    const { akhir } = rentangPeriode(tw, m.tahun);
    const sisaHari = selisihHariIso(m.hariIni, akhir);
    if (sisaHari >= 0 && sisaHari <= 14) {
      hasil.push({
        kunci: `tenggat:${m.tahun}:${tw}`,
        jenis: "tenggat_tw",
        judul: `Tenggat ${tw} ${m.tahun} tinggal ${sisaHari} hari lagi`,
        isi: `Masih ada ${m.rhkAktifTanpaRealisasiTw} RHK aktif yang belum memiliki narasi realisasi tersimpan pada ${tw}.`,
        tautan: `/realisasi?periode=${tw}`,
      });
    }
  }

  if (m.saldoKredit !== null && m.saldoKredit <= 15) {
    const habis = m.saldoKredit <= 0;
    hasil.push({
      kunci: `kredit_menipis:${habis ? "habis" : "tipis"}:${bulanKey}`,
      jenis: "kredit_menipis",
      judul: habis ? "Saldo kredit AI habis" : `Saldo kredit AI tersisa ${m.saldoKredit} kredit`,
      isi: habis
        ? "Pengisian kredit diperlukan sebelum memakai fitur AI baru. Melihat, mengubah, dan mengekspor data tetap gratis."
        : "Pertimbangkan menambah paket kredit agar pencatatan log dan penyusunan realisasi tidak terhenti.",
      tautan: "/langganan",
    });
  }

  const totalTinjauan = m.jumlahIngatanKedaluwarsa + (m.jumlahUsulanKoreksi ?? 0);
  if (totalTinjauan > 0) {
    const rincian: string[] = [];
    if (m.jumlahIngatanKedaluwarsa > 0) rincian.push(`${m.jumlahIngatanKedaluwarsa} ingatan lewat masa berlaku`);
    if ((m.jumlahUsulanKoreksi ?? 0) > 0) rincian.push(`${m.jumlahUsulanKoreksi} usulan pola koreksi`);
    hasil.push({
      kunci: `ingatan_tinjau:${bulanKey}`,
      jenis: "usulan_ingatan",
      judul: "Ada ingatan asisten AI yang perlu ditinjau",
      isi: `Terdapat ${rincian.join(" dan ")} di Pengaturan Asisten.`,
      tautan: "/pengaturan/asisten",
    });
  }

  return hasil;
}
