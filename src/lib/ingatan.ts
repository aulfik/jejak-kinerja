import { amanXml } from "@/lib/privasi";

// Ingatan pengguna (setara USER.md + MEMORY.md). Dirakit menjadi blok <ingatan> di awal pesan,
// dengan batas total supaya prompt tetap ringkas (Hermes memakai batas ±2.200 karakter).

export const BATAS_BLOK = 1500;
export const BATAS_BUTIR = 300;
export const BATAS_JUMLAH = 60;

export const JENIS = { pengguna: "Tentang saya", pelajaran: "Kebiasaan & koreksi" } as const;
export type JenisIngatan = keyof typeof JENIS;

export type Ingatan = {
  id: string;
  jenis: JenisIngatan;
  isi: string;
  sumber: "manual" | "usulan_ai" | "koreksi";
  skill: string | null;
  aktif: boolean;
  berlaku_sampai?: string | null;
  updated_at: string;
};

/** Blok <ingatan> untuk satu skill. Butir kedaluwarsa dilewati; butir terbaru didahulukan; dipotong pada batas total. */
export function susunBlokIngatan(semua: Ingatan[], skill: string | null, hariIni?: string): string {
  const pakai = semua
    .filter(
      (i) =>
        i.aktif &&
        (!i.skill || !skill || i.skill === skill) &&
        (!hariIni || !i.berlaku_sampai || i.berlaku_sampai >= hariIni),
    )
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  const bagian: Record<JenisIngatan, string[]> = { pengguna: [], pelajaran: [] };
  let panjang = 0;
  for (const i of pakai) {
    const baris = `- ${amanXml(i.isi.replace(/\s+/g, " ").trim())}`;
    if (panjang + baris.length > BATAS_BLOK) continue;
    bagian[i.jenis].push(baris);
    panjang += baris.length + 1;
  }
  if (!panjang) return "";
  const isi = [
    bagian.pengguna.length ? `Tentang pengguna:\n${bagian.pengguna.join("\n")}` : null,
    bagian.pelajaran.length ? `Kebiasaan dan koreksi sebelumnya:\n${bagian.pelajaran.join("\n")}` : null,
  ].filter(Boolean);
  return `<ingatan>\n${isi.join("\n")}\n</ingatan>`;
}

/** Perintah langsung di chat: "ingat: …" atau "ingat bahwa …". */
export function perintahIngat(pesan: string): string | null {
  const m = pesan.trim().match(/^(?:tolong\s+)?ingat(?:lah)?(?:\s+bahwa|\s*[:,-])\s*([\s\S]+)$/i);
  const isi = m?.[1].trim();
  return isi && isi.length >= 3 ? isi.slice(0, BATAS_BUTIR) : null;
}

/** Saring usulan model: buang yang kosong, terlalu panjang, atau sudah ada. */
export function saringUsulan(
  usulan: { jenis: JenisIngatan; isi: string }[],
  ada: { isi: string }[],
): { jenis: JenisIngatan; isi: string }[] {
  const normal = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const sudah = new Set(ada.map((a) => normal(a.isi)));
  const hasil: { jenis: JenisIngatan; isi: string }[] = [];
  for (const u of usulan ?? []) {
    const isi = u.isi?.trim() ?? "";
    if (isi.length < 3 || isi.length > BATAS_BUTIR || sudah.has(normal(isi))) continue;
    sudah.add(normal(isi));
    hasil.push({ jenis: u.jenis, isi });
  }
  return hasil.slice(0, 3);
}

export type AlasanTinjauIngatan = "kedaluwarsa" | "kode_rhk" | "semester" | "tahun_lama";

export const LABEL_ALASAN_TINJAU: Record<AlasanTinjauIngatan, string> = {
  kedaluwarsa: "Sudah melewati berlaku s.d.",
  kode_rhk: "Menyebut kode/istilah RHK",
  semester: "Menyebut semester / tahun ajaran",
  tahun_lama: "Menyebut tahun sebelumnya",
};

export type ButirTinjauIngatan = { ingatan: Ingatan; alasan: AlasanTinjauIngatan[] };

/**
 * Saring ingatan aktif yang perlu ditinjau saat pergantian tahun / Rencana SKP baru:
 * - Kedaluwarsa (`berlaku_sampai < hariIni`) selalu disorot.
 * - Penyebutan kode RHK, semester/TA, atau tahun < `tahunBaru` disorot bila `updated_at < batasTinjauAt`
 *   (atau selalu disorot jika `batasTinjauAt` tidak diisi).
 */
export function deteksiIngatanPerluDitinjau(
  semua: Ingatan[],
  opsi: { tahunBaru: number; hariIni: string; batasTinjauAt?: string | null; cekKonten?: boolean },
): ButirTinjauIngatan[] {
  const hasil: ButirTinjauIngatan[] = [];
  const cekKonten = opsi.cekKonten ?? true;
  for (const i of semua) {
    if (!i.aktif || i.isi.startsWith("#")) continue;
    const alasan: AlasanTinjauIngatan[] = [];
    if (i.berlaku_sampai && i.berlaku_sampai < opsi.hariIni) {
      alasan.push("kedaluwarsa");
    }
    const perluCekIsi = cekKonten && (!opsi.batasTinjauAt || i.updated_at < opsi.batasTinjauAt);
    if (perluCekIsi) {
      if (/\b(?:[UT]-\d{1,2}|RHK)\b/i.test(i.isi)) alasan.push("kode_rhk");
      if (/\b(?:semester|ganjil|genap|TA\s*\d{4})\b/i.test(i.isi)) alasan.push("semester");
      for (const m of i.isi.matchAll(/\b(20\d{2})\b/g)) {
        if (Number(m[1]) < opsi.tahunBaru) {
          alasan.push("tahun_lama");
          break;
        }
      }
    }
    if (alasan.length > 0) hasil.push({ ingatan: i, alasan });
  }
  return hasil.sort((a, b) => {
    const aKed = a.alasan.includes("kedaluwarsa") ? 1 : 0;
    const bKed = b.alasan.includes("kedaluwarsa") ? 1 : 0;
    if (aKed !== bKed) return bKed - aKed;
    if (a.alasan.length !== b.alasan.length) return b.alasan.length - a.alasan.length;
    return b.ingatan.updated_at.localeCompare(a.ingatan.updated_at);
  });
}

export function ingatanKeMarkdown(semua: Ingatan[]): string {
  const baris = ["# Ingatan Jejak Kinerja", ""];
  for (const [jenis, judul] of Object.entries(JENIS)) {
    baris.push(`## ${judul}`, "");
    for (const i of semua.filter((x) => x.jenis === jenis)) {
      baris.push(
        `- ${i.isi}${i.aktif ? "" : " _(tidak dipakai)_"}${i.berlaku_sampai ? ` _(berlaku s.d. ${i.berlaku_sampai})_` : ""}${i.skill ? ` _(khusus ${i.skill})_` : ""}`,
      );
    }
    baris.push("");
  }
  return baris.join("\n");
}
