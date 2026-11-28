/**
 * DeepSeek dalam mode JSON kadang macet mengulang spasi sampai max_tokens (terlihat 64.000 token, >2 menit).
 * Deretan spasi sepanjang ini dianggap macet; JSON wajar paling banyak puluhan karakter indentasi.
 */
export const BATAS_SPASI_MACET = 1500;

/** Panjang deretan spasi di ujung teks setelah potongan baru ditambahkan. */
export function spasiUjung(sebelumnya: number, potongan: string): number {
  const sisa = potongan.trimEnd();
  return sisa.length === 0 ? sebelumnya + potongan.length : potongan.length - sisa.length;
}
