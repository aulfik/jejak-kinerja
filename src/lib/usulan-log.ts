// Ubah usulan perubahan log dari model menjadi pasangan sebelum/sesudah yang aman diterapkan.
// Fungsi murni: usulan yang merujuk log atau RHK di luar data pengguna dibuang.

export type LogTersimpan = {
  id: string;
  tanggal: string;
  rhk_id: string | null;
  nama_aktivitas: string;
  deskripsi: string;
  kuantitas: number | null;
  satuan: string | null;
  dokumen_pendukung: string[] | null;
  link_bukti?: string | null;
  indikator_teks?: string | null;
  is_holiday: boolean;
};

type RhkKode = { id: string; code: string };

export type IsiLog = {
  tanggal: string;
  rhkId: string | null;
  rhkCode: string | null;
  namaAktivitas: string;
  deskripsi: string;
  kuantitas: number | null;
  satuan: string | null;
  dokumenPendukung: string[];
  isHoliday: boolean;
};

export type UsulanLog = {
  logId: string;
  aksi: "ubah" | "hapus";
  alasan: string;
  sebelum: IsiLog;
  sesudah: IsiLog | null;
  /** Nama field yang berubah, untuk ditandai di tampilan. */
  berubah: (keyof IsiLog)[];
};

export type UsulanModel = {
  logId: string;
  aksi: "ubah" | "hapus";
  alasan: string;
  tanggal: string | null;
  rhkCode: string | null;
  namaAktivitas: string | null;
  deskripsi: string | null;
  kuantitas: number | null;
  satuan: string | null;
  dokumenPendukung: string[] | null;
};

function keIsi(l: LogTersimpan, rhk: RhkKode[]): IsiLog {
  return {
    tanggal: l.tanggal,
    rhkId: l.rhk_id,
    rhkCode: rhk.find((r) => r.id === l.rhk_id)?.code ?? null,
    namaAktivitas: l.nama_aktivitas,
    deskripsi: l.deskripsi,
    kuantitas: l.kuantitas,
    satuan: l.satuan,
    dokumenPendukung: l.dokumen_pendukung ?? [],
    isHoliday: l.is_holiday,
  };
}

const sama = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function susunUsulanLog(
  dariModel: UsulanModel[],
  logs: LogTersimpan[],
  rhk: RhkKode[],
  opsi?: { tahunAktif?: number; semuaRhk?: RhkKode[] },
): { usulan: UsulanLog[]; ditolak: string[]; tanpaPerubahan: string[] } {
  const usulan: UsulanLog[] = [];
  const ditolak: string[] = [];
  // Nama aktivitas yang diusulkan diubah tetapi isinya sudah sama dengan log tersimpan.
  const tanpaPerubahan: string[] = [];
  const sudah = new Set<string>();
  const petaSemua = opsi?.semuaRhk ?? rhk;

  for (const u of dariModel) {
    const log = logs.find((l) => l.id === u.logId);
    if (!log) {
      ditolak.push(`Log ${u.logId} tidak ditemukan di rentang yang dibuka.`);
      continue;
    }
    // Satu usulan per log; usulan kedua untuk log yang sama diabaikan.
    if (sudah.has(u.logId)) continue;
    const sebelum = keIsi(log, petaSemua);

    if (u.aksi === "hapus") {
      sudah.add(u.logId);
      usulan.push({ logId: u.logId, aksi: "hapus", alasan: buangIdInternal(u.alasan), sebelum, sesudah: null, berubah: [] });
      continue;
    }

    const tanggalSesudah = u.tanggal && /^\d{4}-\d{2}-\d{2}$/.test(u.tanggal) ? u.tanggal : sebelum.tanggal;
    let rhkBaru: RhkKode | undefined;
    if (u.rhkCode) {
      if (opsi?.tahunAktif && Number(tanggalSesudah.slice(0, 4)) !== opsi.tahunAktif) {
        ditolak.push(
          `RHK ${u.rhkCode} (${opsi.tahunAktif}) tidak cocok untuk log bertanggal ${tanggalSesudah}.`,
        );
        continue;
      }
      rhkBaru = rhk.find((r) => r.code.toUpperCase() === u.rhkCode!.trim().toUpperCase());
      if (!rhkBaru) {
        ditolak.push(`RHK ${u.rhkCode} untuk "${log.nama_aktivitas}" tidak ada di Rencana SKP aktif.`);
        continue;
      }
    }
    const sesudah: IsiLog = {
      tanggal: tanggalSesudah,
      rhkId: rhkBaru?.id ?? sebelum.rhkId,
      rhkCode: rhkBaru?.code ?? sebelum.rhkCode,
      namaAktivitas: u.namaAktivitas?.trim() ? u.namaAktivitas.trim().slice(0, 300) : sebelum.namaAktivitas,
      deskripsi: u.deskripsi && u.deskripsi.trim().length >= 10 ? u.deskripsi.trim() : sebelum.deskripsi,
      kuantitas: u.kuantitas ?? sebelum.kuantitas,
      satuan: u.satuan?.trim() ? u.satuan.trim() : sebelum.satuan,
      dokumenPendukung: u.dokumenPendukung
        ? u.dokumenPendukung.map((d) => d.trim()).filter(Boolean)
        : sebelum.dokumenPendukung,
      // Mengganti RHK berarti log ini bukan lagi hari libur.
      isHoliday: rhkBaru ? false : sebelum.isHoliday,
    };
    const berubah = (Object.keys(sesudah) as (keyof IsiLog)[]).filter(
      (k) => k !== "rhkId" && !sama(sesudah[k], sebelum[k]),
    );
    if (!berubah.length) {
      tanpaPerubahan.push(log.nama_aktivitas);
      continue;
    }
    sudah.add(u.logId);
    usulan.push({ logId: u.logId, aksi: "ubah", alasan: buangIdInternal(u.alasan), sebelum, sesudah, berubah });
  }
  return { usulan, ditolak, tanpaPerubahan };
}

/** Balasan pengganti bila semua usulan model ternyata tidak mengubah apa pun; null bila balasan model tetap dipakai. */
export function balasanTanpaPerubahan(jumlahUsulan: number, tanpaPerubahan: string[]): string | null {
  if (jumlahUsulan > 0 || !tanpaPerubahan.length) return null;
  const nama = tanpaPerubahan.slice(0, 2).map((n) => `"${n.length > 60 ? n.slice(0, 57) + "…" : n}"`).join(" dan ");
  return `Isi yang diminta sudah sama dengan log ${nama} yang tersimpan, jadi tidak ada yang perlu diubah.`;
}

/** Buang id internal (uuid atau awalannya) dari teks untuk pengguna; model kadang menyebut "id bc23da01". */
export function buangIdInternal(teks: string): string {
  return teks
    .replace(/[,;]?\s*\bid\s*:?\s*[0-9a-f]{8}(?:-[0-9a-f]{4}){0,3}(?:-[0-9a-f]{12})?\b/gi, "")
    .replace(/\s*\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "")
    .replace(/\(\s*\)/g, "")
    .replace(/\s+([,.)])/g, "$1")
    .replace(/ {2,}/g, " ")
    .trim();
}
