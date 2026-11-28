// Router kecil di Catat: pesan yang meminta mengubah log tersimpan diarahkan ke skill revisi-log,
// bukan dibuat menjadi log baru. Aturan kata kunci, tanpa panggilan AI tambahan.
const UBAH_LOG = /^(?:tolong|mohon|coba)?\s*(?:ubah|ganti|hapus|pindahkan|pindah|perbaiki|koreksi|edit|revisi|rapikan)\s+(?:\S+\s+){0,3}?(?:log|catatan)\b/i;

export function niatUbahLog(pesan: string): boolean {
  return UBAH_LOG.test(pesan.trim());
}

export const HARI_REVISI_CATAT = 30;
