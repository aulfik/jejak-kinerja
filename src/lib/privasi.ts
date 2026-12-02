export const PENANDA_NIP = "[NIP DIREDAKSI]";
export const PENANDA_NIK = "[NIK DIREDAKSI]";
export const PENANDA_TELEPON = "[TELEPON DIREDAKSI]";
export const PENANDA_KUNCI = "[KUNCI DIREDAKSI]";

const POLA_NIP_BERJARAK = /(?<!\d)(?:19|20)\d{6}[\s.-]+(?:19|20)\d{4}[\s.-]+[12][\s.-]+\d{3}(?!\d)/g;
const POLA_NIP_RAPAT = /(?<!\d)\d{18}(?!\d)/g;
const POLA_NIK_16 =
  /(?<!\d)[1-9]\d{5}(?:0[1-9]|[12]\d|3[01]|4[1-9]|[56]\d|7[01])(?:0[1-9]|1[0-2])\d{2}\d{4}(?!\d)/g;
const POLA_TELEPON_ID = /(?<!\d)(?:\+62|62|0)8\d{1,3}[\s.-]?\d{3,4}[\s.-]?\d{3,5}(?!\d)/g;
const POLA_KUNCI_RAHASIA =
  /\b(?:jk_mcp_[A-Za-z0-9_-]{12,}|sk-ant-[A-Za-z0-9_-]{12,}|sk-(?:proj-)?[A-Za-z0-9_-]{16,}|rv_(?:live|test)_[A-Za-z0-9_-]{12,}|ghp_[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{20,})\b/g;

const TAG_STRUKTURAL =
  /<((?:dokumen_pdf|dokumen|persona|profil_peran|ingatan|rhk_aktif|rhk|log_30_hari_terakhir|log_lama_mirip|log_tersimpan|log_menunggu|percakapan_sebelumnya|cerita_baru|permintaan|narasi_sekarang|draf_sekarang|mode_perbaikan|hari_ini|periode|tahun|soul)(?=[\s>/]))/gi;

/** Ganti pola NIP/NI PPPK 18 digit (rapat, berspasi, bertanda hubung, atau bertitik) sebelum teks dikirim ke AI. */
export function redaksiNip(teks: string): string {
  return teks.replace(POLA_NIP_BERJARAK, PENANDA_NIP).replace(POLA_NIP_RAPAT, PENANDA_NIP);
}

/** Perluas redaksi PII & rahasia (NIP, token/API key, NIK 16 digit, nomor HP/WA Indonesia) sebelum dikirim ke LLM. */
export function redaksiSensitif(teks: string): string {
  return redaksiNip(teks)
    .replace(POLA_KUNCI_RAHASIA, PENANDA_KUNCI)
    .replace(POLA_NIK_16, PENANDA_NIK)
    .replace(POLA_TELEPON_ID, PENANDA_TELEPON);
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
