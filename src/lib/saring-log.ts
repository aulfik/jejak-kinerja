import { isTerjadwal } from "./periode";

// Saring dan urut daftar log di halaman Log. Pilihan disimpan di URL supaya bertahan saat dimuat ulang
// dan bisa dibagikan. "bulan" sudah dipakai tampilan Kalender, jadi filter bulan memakai "bln".

export const JENIS_LOG = ["ALL", "Utama", "Tambahan", "Terjadwal", "Libur", "Menunggu", "Duplikat", "TanpaBukti"] as const;
export type JenisLog = (typeof JENIS_LOG)[number];

export const URUTAN_LOG = { baru: "Terbaru dulu", lama: "Terlama dulu", rhk: "Per RHK" } as const;
export type UrutanLog = keyof typeof URUTAN_LOG;

export type Saringan = {
  cari: string;
  rhk: string; // "ALL" atau id RHK
  jenis: JenisLog;
  urut: UrutanLog;
  bln: number; // 0 = semua bulan, 1..12
};

export const SARINGAN_AWAL: Saringan = { cari: "", rhk: "ALL", jenis: "ALL", urut: "baru", bln: 0 };

type LogSaring = {
  tanggal: string;
  rhk_id: string | null;
  indikator_teks?: string | null;
  nama_aktivitas: string;
  deskripsi: string;
  is_holiday: boolean;
  menunggu_rhk?: boolean;
  diinput_portal_at?: string | null;
};
type RhkSaring = { code: string; short_title?: string | null };

export function bacaSaringan(p: { get(k: string): string | null }): Saringan {
  const jenis = p.get("jenis");
  const urut = p.get("urut");
  const bln = Number(p.get("bln"));
  return {
    cari: (p.get("cari") ?? "").slice(0, 100),
    rhk: p.get("rhk") || p.get("rhk_id") || "ALL",
    jenis: JENIS_LOG.includes(jenis as JenisLog) ? (jenis as JenisLog) : "ALL",
    urut: urut && urut in URUTAN_LOG ? (urut as UrutanLog) : "baru",
    bln: Number.isInteger(bln) && bln >= 1 && bln <= 12 ? bln : 0,
  };
}

/** Query string baru: parameter lain (tw, tampilan) dipertahankan, nilai bawaan tidak ditulis. */
export function tulisSaringan(s: Saringan, dasar: URLSearchParams): string {
  const q = new URLSearchParams(dasar);
  const set = (k: string, v: string, bawaan: string) => (v && v !== bawaan ? q.set(k, v) : q.delete(k));
  set("cari", s.cari.trim(), "");
  set("rhk", s.rhk, "ALL");
  q.delete("rhk_id");
  set("jenis", s.jenis, "ALL");
  set("urut", s.urut, "baru");
  set("bln", s.bln ? String(s.bln) : "", "");
  const t = q.toString();
  return t ? `?${t}` : "";
}

export function adaSaringan(s: Saringan): boolean {
  return Boolean(s.cari.trim()) || s.rhk !== "ALL" || s.jenis !== "ALL" || s.bln !== 0;
}

/** Urutan kode RHK alami: U-2 sebelum U-10, Utama sebelum Tambahan. */
function kunciKode(code: string | undefined): string {
  if (!code) return "9";
  const c = code.toUpperCase();
  const kelompok = c.startsWith("U") ? "0" : c.startsWith("T") ? "1" : "2";
  return kelompok + c.replace(/\d+/g, (n) => n.padStart(4, "0"));
}

export function saringLog<L extends LogSaring & { id?: string }>(
  logs: L[],
  s: Saringan,
  rhkMap: Map<string, RhkSaring>,
  hariIni: string,
  audit?: { duplikatIds?: Set<string>; tanpaBuktiIds?: Set<string> },
): L[] {
  const cari = s.cari.trim().toLowerCase();
  const hasil = logs.filter((log) => {
    const rhk = log.rhk_id ? rhkMap.get(log.rhk_id) : undefined;
    if (cari) {
      const cocok = [log.nama_aktivitas, log.deskripsi, log.indikator_teks, log.tanggal, rhk?.short_title, rhk?.code].some((t) =>
        t?.toLowerCase().includes(cari),
      );
      if (!cocok) return false;
    }
    if (s.rhk !== "ALL" && log.rhk_id !== s.rhk) return false;
    if (s.bln && Number(log.tanggal.slice(5, 7)) !== s.bln) return false;
    if (s.jenis === "Terjadwal") return isTerjadwal(log, hariIni);
    if (s.jenis === "Libur") return log.is_holiday;
    if (s.jenis === "Menunggu") return Boolean(log.menunggu_rhk);
    if (s.jenis === "Duplikat") return Boolean(log.id && audit?.duplikatIds?.has(log.id));
    if (s.jenis === "TanpaBukti") return Boolean(log.id && audit?.tanpaBuktiIds?.has(log.id));
    if (s.jenis === "Utama") return !log.is_holiday && Boolean(rhk?.code?.toUpperCase().startsWith("U"));
    if (s.jenis === "Tambahan") return !log.is_holiday && Boolean(rhk?.code?.toUpperCase().startsWith("T"));
    return true;
  });

  // Data dari server sudah terurut terbaru dulu; sort stabil menjaga urutan input untuk tanggal yang sama.
  if (s.urut === "lama") return [...hasil].reverse();
  if (s.urut === "rhk") {
    return [...hasil].sort((a, b) => {
      const ka = kunciKode(a.rhk_id ? rhkMap.get(a.rhk_id)?.code : undefined);
      const kb = kunciKode(b.rhk_id ? rhkMap.get(b.rhk_id)?.code : undefined);
      return ka === kb ? b.tanggal.localeCompare(a.tanggal) : ka.localeCompare(kb);
    });
  }
  return hasil;
}

/** Cocok bila semua kata pencarian muncul di salah satu teks (tanpa beda huruf besar/kecil). */
export function cocokTeks(cari: string, ...teks: (string | null | undefined)[]): boolean {
  const kata = cari.toLowerCase().split(/\s+/).filter(Boolean);
  if (!kata.length) return true;
  const gabung = teks.filter(Boolean).join(" ").toLowerCase();
  return kata.every((k) => gabung.includes(k));
}
