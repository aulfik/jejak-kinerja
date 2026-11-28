// Pemetaan log "menunggu RHK" ke RHK Rencana SKP yang baru dimasukkan. Fungsi murni.

export type LogMenunggu = {
  id: string;
  tanggal: string;
  nama_aktivitas: string;
  deskripsi: string;
  kuantitas: number | null;
  satuan: string | null;
};

export type RhkPilihan = {
  id: string;
  code: string;
  title: string;
  short_title: string | null;
  default_satuan: string | null;
};

export type UsulanPeta = { rhkId: string | null; alasan: string };

const KATA_UMUM = new Set([
  "dan", "yang", "untuk", "dengan", "dalam", "pada", "dari", "atau", "serta", "oleh", "kepada", "sebagai",
  "terhadap", "kegiatan", "melaksanakan", "pelaksanaan", "jumlah", "tahun", "semester", "laporan", "dokumen",
]);

function kata(teks: string): Set<string> {
  return new Set(
    teks
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((k) => k.length >= 4 && !KATA_UMUM.has(k)),
  );
}

/**
 * Tebakan cepat tanpa AI: RHK dengan kata bersama terbanyak (minimal 2) dan unggul jelas atas RHK lain.
 * Satuan yang sama menambah setengah poin. Ragu → null, pengguna memilih sendiri.
 */
export function tebakRhk(log: LogMenunggu, daftar: RhkPilihan[]): string | null {
  const kataLog = kata(`${log.nama_aktivitas} ${log.deskripsi}`);
  const skor = daftar
    .map((r) => {
      const kataRhk = kata(`${r.title} ${r.short_title ?? ""}`);
      let s = 0;
      for (const k of kataLog) if (kataRhk.has(k)) s++;
      if (log.satuan && r.default_satuan && log.satuan.trim().toLowerCase() === r.default_satuan.trim().toLowerCase()) {
        s += 0.5;
      }
      return { id: r.id, s };
    })
    .sort((a, b) => b.s - a.s);
  const [pertama, kedua] = skor;
  if (!pertama || pertama.s < 2) return null;
  if (kedua && pertama.s - kedua.s < 1) return null;
  return pertama.id;
}

/** Saring jawaban model: hanya log yang menunggu dan kode RHK yang ada. Butir lain dibuang diam-diam. */
export function saringPemetaan(
  model: { logId: string; rhkCode: string | null; alasan: string }[],
  logs: { id: string }[],
  daftar: { id: string; code: string }[],
): Record<string, UsulanPeta> {
  const idLog = new Set(logs.map((l) => l.id));
  const perKode = new Map(daftar.map((r) => [r.code.trim().toUpperCase(), r.id]));
  const hasil: Record<string, UsulanPeta> = {};
  for (const m of model) {
    if (!idLog.has(m.logId) || hasil[m.logId]) continue;
    const rhkId = m.rhkCode ? (perKode.get(m.rhkCode.trim().toUpperCase()) ?? null) : null;
    hasil[m.logId] = { rhkId, alasan: rhkId || !m.rhkCode ? m.alasan.trim() : "Kode RHK usulan tidak ada di Rencana SKP." };
  }
  return hasil;
}
