import type { DrafLog } from "@/lib/ai/log";

type Pertanyaan = DrafLog["pertanyaan"][number];

const AWAL_BAGIAN = /^\s*(draf( entri)?\s*:|pertanyaan\s*:|jejak\s*:|catatan\s*:|\|)/i;
const KLAIM_PERTANYAAN = /(perlu saya pastikan|pertanyaan (di bawah|berikut|di atas)|mohon dijawab|bila anda menjawab)/i;

/** "(a) catat sebagai penugasan baru" → "catat sebagai penugasan baru". */
export function bersihkanPilihan(p: string): string {
  return p.replace(/^\s*\(?[a-e]\)\s*/i, "").replace(/^\s*[a-e][.)]\s+/i, "").trim();
}

/** "Bukti hasilnya? (SK / daftar hadir / belum ada)" → teks + pilihan. */
function pecahPertanyaan(baris: string): Pertanyaan {
  const teks = baris.replace(/^\s*\d+[.)]\s*/, "").trim();
  const m = teks.match(/^(.*\?)\s*\(([^()]*\/[^()]*)\)\s*$/);
  if (!m) return { teks, pilihan: [] };
  return { teks: m[1].trim(), pilihan: m[2].split("/").map((x) => bersihkanPilihan(x)).filter(Boolean) };
}

/**
 * Model kadang menulis seluruh draf (tabel, daftar pertanyaan, jejak) di `balasan`.
 * Pangkas balasan menjadi kalimat pembuka saja, pindahkan pertanyaan yang tertulis di sana ke
 * `pertanyaan` bila daftar itu kosong, dan rapikan pilihan jawaban.
 */
export function rapikanDrafLog<T extends DrafLog>(draf: T): T {
  const baris = (draf.balasan ?? "").split("\n");
  const pembuka: string[] = [];
  let i = 0;
  for (; i < baris.length && !AWAL_BAGIAN.test(baris[i]); i++) pembuka.push(baris[i]);

  let pertanyaan = draf.pertanyaan.map((p) => ({ ...p, pilihan: p.pilihan.map(bersihkanPilihan).filter(Boolean) }));
  if (pertanyaan.length === 0) {
    const mulai = baris.findIndex((b) => /^\s*pertanyaan\s*:/i.test(b));
    if (mulai >= 0) {
      for (let j = mulai + 1; j < baris.length && !/^\s*(jejak|draf|catatan)\b/i.test(baris[j]); j++) {
        if (/^\s*\d+[.)]\s+\S/.test(baris[j])) pertanyaan.push(pecahPertanyaan(baris[j]));
      }
    }
  }

  let balasan = pembuka
    .join("\n")
    .replace(/([a-z])\.([A-Z])/g, "$1. $2")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (pertanyaan.length === 0) {
    // Jangan menjanjikan pertanyaan yang tidak ada.
    balasan = balasan
      .split(/(?<=[.!?])\s+/)
      .filter((k) => !KLAIM_PERTANYAAN.test(k))
      .join(" ")
      .trim();
  }
  if (!balasan) {
    balasan =
      draf.entri.length > 0
        ? "Draf log sudah saya susun. Periksa lalu tekan Setujui."
        : pertanyaan.length > 0
          ? "Ada beberapa hal yang perlu saya pastikan dulu."
          : "Belum ada draf yang bisa saya susun dari cerita ini.";
  }
  pertanyaan = pertanyaan.filter((p) => p.teks);
  const entri = (draf.entri ?? []).map((e) => {
    if (!e.isHoliday || e.deskripsi.trim().length >= 10) return e;
    const base = `Hari libur / cuti: ${e.namaAktivitas.trim()}`;
    return { ...e, deskripsi: base.length >= 10 ? base : `${base} (libur)` };
  });
  return { ...draf, entri, balasan, pertanyaan };
}

const entriRusak = (e: DrafLog["entri"][number]) =>
  e.namaAktivitas.trim().length < 3 || (!e.isHoliday && e.deskripsi.trim().length < 10);

/** Untuk `periksa` di panggilTerstruktur: draf kosong padahal balasan menyebut draf, atau entri tanpa isi. */
export function periksaDrafLog(d: DrafLog): string | null {
  const rusak = d.entri.map((e, i) => (entriRusak(e) ? i + 1 : 0)).filter(Boolean);
  if (rusak.length) return `entri ke-${rusak.join(", ")} tanpa nama aktivitas atau deskripsi.`;
  const kosong = !d.entri.length && !d.pertanyaan.length && !d.diLuarRhk.length && !d.duplikat.length;
  if (kosong && /draf|susun|pastikan/i.test(d.balasan)) {
    return "balasan menyebut draf, tetapi entri, pertanyaan, dan diLuarRhk kosong.";
  }
  return null;
}

/** Buang entri tanpa isi (setelah ulangan tetap gagal) supaya tidak muncul kartu kosong. */
export function buangEntriRusak<T extends DrafLog>(d: T): T {
  return { ...d, entri: d.entri.filter((e) => !entriRusak(e)) };
}
