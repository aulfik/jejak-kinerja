export const PENANDA_NIP = "[NIP DIREDAKSI]";

const POLA_NIP_BERJARAK = /(?<!\d)(?:19|20)\d{6}[\s.-]+(?:19|20)\d{4}[\s.-]+[12][\s.-]+\d{3}(?!\d)/g;
const POLA_NIP_RAPAT = /(?<!\d)\d{18}(?!\d)/g;
const TAG_STRUKTURAL =
  /<((?:dokumen_pdf|dokumen|persona|ingatan|rhk_aktif|rhk|log_30_hari_terakhir|log_lama_mirip|log_tersimpan|log_menunggu|percakapan_sebelumnya|cerita_baru|permintaan|narasi_sekarang|draf_sekarang|mode_perbaikan|hari_ini|periode|tahun|soul)(?=[\s>/]))/gi;

/** Ganti pola NIP/NI PPPK 18 digit (rapat, berspasi, bertanda hubung, atau bertitik) sebelum teks dikirim ke AI. */
export function redaksiNip(teks: string): string {
  return teks.replace(POLA_NIP_BERJARAK, PENANDA_NIP).replace(POLA_NIP_RAPAT, PENANDA_NIP);
}

/** Ubah NIP hasil ekstraksi AI yang kosong, bukan angka, atau penanda redaksi menjadi null. */
export function bersihkanNipDraf(nip: string | null | undefined): string | null {
  if (!nip) return null;
  const bersih = nip.trim();
  if (!bersih || !/\d/.test(bersih) || /DIREDAKSI/i.test(bersih)) return null;
  return bersih;
}

/** Netralisir tag XML struktural di dalam data pengguna/dokumen sebelum dibungkus tag prompt. */
export function amanXml(teks: string): string {
  return teks.replace(/<\//g, "&lt;/").replace(TAG_STRUKTURAL, "&lt;$1");
}
