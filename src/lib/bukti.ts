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
