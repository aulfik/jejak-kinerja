// Tautan bukti log: link log sendiri → folder RHK → folder utama (Fase 4, Q19).
// Tautan tidak pernah disalin ke log, jadi mengganti folder cukup sekali.

export type SumberBukti = "log" | "rhk" | "utama";

type LogBukti = {
  link_bukti?: string | null;
  dokumen_pendukung?: string[] | null;
  is_holiday?: boolean;
};

export function adalahTautan(s: string | null | undefined): s is string {
  return !!s && /^https?:\/\//i.test(s.trim());
}

/** Validasi tautan dari basis data agar hanya URL https:// valid yang dirender ke atribut href. */
export function tautanHttpsAman(nilai: string | null | undefined): string | null {
  if (!nilai) return null;
  const bersih = nilai.trim();
  if (!bersih || bersih.length > 500) return null;
  try {
    const u = new URL(bersih);
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Tautan yang dipakai untuk log ini beserta asalnya, atau null bila tidak ada sama sekali. */
export function tautanBukti(
  log: LogBukti,
  folderRhk: string | null | undefined,
  folderUtama: string | null | undefined,
): { tautan: string; sumber: SumberBukti } | null {
  const milikLog = [log.link_bukti, ...(log.dokumen_pendukung ?? [])].find(adalahTautan);
  if (milikLog) return { tautan: milikLog.trim(), sumber: "log" };
  if (log.is_holiday) return null;
  if (adalahTautan(folderRhk)) return { tautan: folderRhk.trim(), sumber: "rhk" };
  if (adalahTautan(folderUtama)) return { tautan: folderUtama.trim(), sumber: "utama" };
  return null;
}

/** Teks bukti untuk disalin ke portal atau diekspor: nama dokumen, lalu tautan bila belum ada. */
export function teksBukti(
  log: LogBukti,
  folderRhk: string | null | undefined,
  folderUtama: string | null | undefined,
): string {
  const bagian = (log.dokumen_pendukung ?? []).map((d) => d.trim()).filter(Boolean);
  const t = tautanBukti(log, folderRhk, folderUtama);
  if (t && !bagian.includes(t.tautan)) bagian.push(t.tautan);
  return bagian.join("; ");
}

/** Rapikan isian folder dari pengguna: kosong → null; selain itu wajib https dan ≤ 500 karakter. */
export function rapikanFolder(masukan: unknown): { ok: true; nilai: string | null } | { ok: false; galat: string } {
  if (masukan === null || masukan === undefined) return { ok: true, nilai: null };
  if (typeof masukan !== "string") return { ok: false, galat: "Tautan folder tidak valid." };
  const s = masukan.trim();
  if (!s) return { ok: true, nilai: null };
  if (s.length > 500) return { ok: false, galat: "Tautan folder terlalu panjang." };
  try {
    const u = new URL(s);
    if (u.protocol !== "https:") throw new Error();
  } catch {
    return { ok: false, galat: "Tautan folder harus diawali https:// (mis. tautan Google Drive)." };
  }
  return { ok: true, nilai: s };
}

export interface RingkasanBuktiTercatat {
  dokumen: string[];
  tautanLog: string[];
  punyaFolderCadangan: boolean;
  punyaTautan: boolean;
  jumlahLogKerja: number;
  jumlahLogDenganBukti: number;
  jumlahLogTanpaBukti: number;
}

const EKSTENSI_FILE = /\.(pdf|docx?|xlsx?|pptx?|jpe?g|png|webp|csv)$/i;
const SINGKATAN_DOKUMEN = new Set([
  "sk",
  "bap",
  "rps",
  "spt",
  "mou",
  "pks",
  "hki",
  "ipk",
  "khs",
  "krs",
  "lkp",
  "lkps",
]);
const POLA_BUKTI_AKTIVITAS_LEMAH =
  /\b(foto|dokumentasi\s+foto|undangan|poster|flyer|pamflet|banner|screenshot|tangkapan\s+layar|chat\s+wa)\b/i;
const POLA_BUKTI_HASIL_OTENTIK =
  /\b(sk|surat\s+tugas|bap|berita\s+acara|laporan|notula|notulen|sertifikat|naskah|artikel|jurnal|rekap|presensi|daftar\s+hadir|dokumen|draf|rps|modul|buku|prosiding|kuesioner|penilaian|nilai|berkas|arsip|bukti)\b/i;

function normalisasiNamaBukti(teks: string): string {
  return teks
    .toLowerCase()
    .replace(EKSTENSI_FILE, "")
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function kataSignifikanBukti(norm: string): Set<string> {
  return new Set(
    norm
      .split(" ")
      .filter((k) => k.length >= 3 || SINGKATAN_DOKUMEN.has(k)),
  );
}

/** Mengumpulkan daftar dokumen dan tautan bukti yang tercatat di log kerja. */
export function ekstrakBuktiTercatat(
  logs: LogBukti[],
  folderRhk: string | null | undefined,
  folderUtama: string | null | undefined,
): RingkasanBuktiTercatat {
  const dokumenMap = new Map<string, string>();
  const tautanMap = new Map<string, string>();
  let jumlahLogKerja = 0;
  let jumlahLogDenganBukti = 0;

  for (const log of logs) {
    if (log.is_holiday) continue;
    jumlahLogKerja += 1;

    if (adalahTautan(log.link_bukti)) {
      const bersih = log.link_bukti.trim();
      const kunci = bersih.toLowerCase();
      if (!tautanMap.has(kunci)) tautanMap.set(kunci, bersih);
    }

    for (const item of log.dokumen_pendukung ?? []) {
      const bersih = item.trim();
      if (!bersih) continue;
      if (/^https?:\/\//i.test(bersih)) {
        const kunci = bersih.toLowerCase();
        if (!tautanMap.has(kunci)) tautanMap.set(kunci, bersih);
      } else {
        const kunci = bersih.toLowerCase();
        if (!dokumenMap.has(kunci)) dokumenMap.set(kunci, bersih);
      }
    }

    if (teksBukti(log, folderRhk, folderUtama)) {
      jumlahLogDenganBukti += 1;
    }
  }

  const tautanLog = [...tautanMap.values()];
  const punyaFolderCadangan = adalahTautan(folderRhk) || adalahTautan(folderUtama);

  return {
    dokumen: [...dokumenMap.values()],
    tautanLog,
    punyaFolderCadangan,
    punyaTautan: tautanLog.length > 0 || punyaFolderCadangan,
    jumlahLogKerja,
    jumlahLogDenganBukti,
    jumlahLogTanpaBukti: jumlahLogKerja - jumlahLogDenganBukti,
  };
}

/** Memeriksa apakah nama bukti yang disebut di narasi terverifikasi pada daftar bukti log. */
export function buktiTerverifikasiDiLog(klaimBukti: string, buktiTercatat: string[]): boolean {
  const normKlaim = normalisasiNamaBukti(klaimBukti);
  if (!normKlaim || buktiTercatat.length === 0) return false;
  const kataKlaim = kataSignifikanBukti(normKlaim);

  for (const bukti of buktiTercatat) {
    const normBukti = normalisasiNamaBukti(bukti);
    if (!normBukti) continue;
    if (
      (normKlaim.length >= 2 && normBukti.includes(normKlaim)) ||
      (normBukti.length >= 2 && normKlaim.includes(normBukti))
    ) {
      return true;
    }
    const kataBukti = kataSignifikanBukti(normBukti);
    for (const k of kataKlaim) {
      if (kataBukti.has(k)) return true;
    }
  }
  return false;
}

/** Mengembalikan true jika bukti hanya merujuk bukti aktivitas lemah tanpa bukti hasil otentik. */
export function adalahBuktiAktivitasLemah(nama: string): boolean {
  const bersih = nama.trim();
  if (!bersih) return false;
  return POLA_BUKTI_AKTIVITAS_LEMAH.test(bersih) && !POLA_BUKTI_HASIL_OTENTIK.test(bersih);
}
