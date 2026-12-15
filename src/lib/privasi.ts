export const PENANDA_NIP = "[NIP DIREDAKSI]";
export const PENANDA_NIK = "[NIK DIREDAKSI]";
export const PENANDA_TELEPON = "[TELEPON DIREDAKSI]";
export const PENANDA_KUNCI = "[KUNCI DIREDAKSI]";
export const PENANDA_EMAIL = "[EMAIL DIREDAKSI]";
export const PENANDA_SANDI = "[SANDI DIREDAKSI]";
export const PENANDA_OTP = "[OTP DIREDAKSI]";
export const PENANDA_NPWP = "[NPWP DIREDAKSI]";
export const PENANDA_PII_UMUM = "[DATA PRIBADI DIREDAKSI]";

export type JenisDataSensitif =
  | "nip"
  | "nik"
  | "telepon"
  | "email"
  | "sandi"
  | "otp"
  | "kunci"
  | "npwp";

export const LABEL_DATA_SENSITIF: Record<JenisDataSensitif, string> = {
  nip: "NIP",
  nik: "NIK",
  telepon: "Nomor HP",
  email: "Email",
  sandi: "Kata sandi/PIN",
  otp: "Kode OTP",
  kunci: "Kunci API/Token",
  npwp: "NPWP",
};

export interface RingkasanRedaksi {
  total: number;
  perJenis: Partial<Record<JenisDataSensitif, number>>;
  adaKredensial: boolean;
}

const POLA_NIP_BERJARAK = /(?<!\d)(?:19|20)\d{6}[\s.-]+(?:19|20)\d{4}[\s.-]+[12][\s.-]+\d{3}(?!\d)/g;
const POLA_NIP_RAPAT = /(?<!\d)\d{18}(?!\d)/g;

const POLA_KUNCI_RAHASIA =
  /\b(?:jk_mcp_[A-Za-z0-9_-]{12,}|sk-ant-[A-Za-z0-9_-]{12,}|sk-(?:proj-)?[A-Za-z0-9_-]{16,}|rv_(?:live|test)_[A-Za-z0-9_-]{12,}|ghp_[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{20,})\b/g;
const POLA_BEARER_TOKEN = /(\bBearer\s+)([A-Za-z0-9._-]{20,})\b/g;

const POLA_SANDI =
  /(\b(?:password|passwd|pwd|kata\s+sandi|sandi|passcode|pin)\s*(?::|=|\badalah\b|\byaitu\b)\s*)(?:"([^"\n]{3,64})"|'([^'\n]{3,64})'|([^\s,;."']{3,64}))/gi;

const POLA_OTP_DEPAN =
  /(\b(?:kode\s+otp|otp|kode\s+verifikasi|verification\s+code|kode\s+masuk|token\s+otp)\b(?:\s*(?::|=|-|\badalah\b|\byaitu\b|\banda\b|\bsaya\b|\bnya\b))?\s*)(\d{4,8})(?!\d)/gi;
const POLA_OTP_BELAKANG = /(?<!\d)(\d{4,8})(\s+(?:adalah\s+)?kode\s+(?:otp|verifikasi)\b)/gi;

const POLA_NPWP_FORMAT = /(?<!\d)\d{2}\.\d{3}\.\d{3}\.\d-\d{3}\.\d{3}(?!\d)/g;
const POLA_NPWP_LABEL = /(\bnpwp\s*(?::|=|no\.?|nomor)?\s*)(\d{15,16})(?!\d)/gi;

const POLA_NIK_16 =
  /(?<!\d)[1-9]\d{5}(?:0[1-9]|[12]\d|3[01]|4[1-9]|[56]\d|7[01])(?:0[1-9]|1[0-2])\d{2}\d{4}(?!\d)/g;
const POLA_NIK_BERJARAK =
  /(?<!\d)[1-9]\d{5}[\s-](?:0[1-9]|[12]\d|3[01]|4[1-9]|[56]\d|7[01])(?:0[1-9]|1[0-2])\d{2}[\s-]\d{4}(?!\d)/g;
const POLA_NIK_LABEL = /(\bnik\s*(?::|=|no\.?|nomor)?\s*)(\d{4}[\s.-]?\d{4}[\s.-]?\d{4}[\s.-]?\d{4})(?!\d)/gi;

const POLA_TELEPON_ID = /(?<!\d)(?:\+62|62|0)8\d{1,3}[\s.-]?\d{3,4}[\s.-]?\d{3,5}(?!\d)/g;
const POLA_EMAIL = /\b[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9.-]{1,253}\.[A-Za-z]{2,24}\b/g;

const TAG_STRUKTURAL =
  /<((?:dokumen_pdf|dokumen|persona|profil_peran|ingatan|rhk_aktif|rhk|log_30_hari_terakhir|log_lama_mirip|log_tersimpan|log_menunggu|percakapan_sebelumnya|cerita_baru|permintaan|narasi_sekarang|draf_sekarang|mode_perbaikan|hari_ini|periode|tahun|soul)(?=[\s>/]))/gi;

function catat(perJenis: Partial<Record<JenisDataSensitif, number>>, jenis: JenisDataSensitif, n = 1) {
  if (n <= 0) return;
  perJenis[jenis] = (perJenis[jenis] ?? 0) + n;
}

function gantiLangsung(
  teks: string,
  pola: RegExp,
  penanda: string,
  perJenis: Partial<Record<JenisDataSensitif, number>>,
  jenis: JenisDataSensitif,
): string {
  let hitung = 0;
  const hasil = teks.replace(pola, () => {
    hitung += 1;
    return penanda;
  });
  catat(perJenis, jenis, hitung);
  return hasil;
}

function terapkanKredensial(
  teksAwal: string,
  perJenis: Partial<Record<JenisDataSensitif, number>>,
): string {
  let teks = gantiLangsung(teksAwal, POLA_KUNCI_RAHASIA, PENANDA_KUNCI, perJenis, "kunci");
  teks = teks.replace(POLA_BEARER_TOKEN, (_m, prefix: string) => {
    catat(perJenis, "kunci");
    return `${prefix}${PENANDA_KUNCI}`;
  });
  teks = teks.replace(
    POLA_SANDI,
    (
      m,
      prefix: string,
      q1: string | undefined,
      q2: string | undefined,
      q3: string | undefined,
      offset: number,
      fullStr: string,
    ) => {
      const nilai = q1 ?? q2 ?? q3 ?? "";
      if (!nilai || /DIREDAKSI/i.test(nilai)) return m;
      if (q3 && q3.startsWith("[") && /^\[[A-Z0-9_ ]+DIREDAKSI\]/.test(fullStr.slice(offset + prefix.length))) {
        return m;
      }
      catat(perJenis, "sandi");
      return `${prefix}${PENANDA_SANDI}`;
    },
  );
  teks = teks.replace(POLA_OTP_DEPAN, (_m, prefix: string) => {
    catat(perJenis, "otp");
    return `${prefix}${PENANDA_OTP}`;
  });
  teks = teks.replace(POLA_OTP_BELAKANG, (_m, _kode: string, suffix: string) => {
    catat(perJenis, "otp");
    return `${PENANDA_OTP}${suffix}`;
  });
  return teks;
}

function buatRingkasan(perJenis: Partial<Record<JenisDataSensitif, number>>): RingkasanRedaksi {
  let total = 0;
  for (const n of Object.values(perJenis)) total += n ?? 0;
  return {
    total,
    perJenis,
    adaKredensial: Boolean(perJenis.sandi || perJenis.otp || perJenis.kunci),
  };
}

/** Ganti pola NIP/NI PPPK 18 digit (rapat, berspasi, bertanda hubung, atau bertitik) sebelum teks dikirim ke AI. */
export function redaksiNip(teks: string): string {
  return teks.replace(POLA_NIP_BERJARAK, PENANDA_NIP).replace(POLA_NIP_RAPAT, PENANDA_NIP);
}

/** Samarkan hanya kredensial berisiko tinggi (kunci API/token, kata sandi/PIN, OTP) sebelum disimpan ke riwayat chat. */
export function redaksiKredensial(teks: string): string {
  return terapkanKredensial(teks, {});
}

/** Redaksi seluruh kategori data pribadi & kredensial sebelum ke AI beserta ringkasan hitungannya. */
export function redaksiSensitifDenganLaporan(teksAwal: string): {
  teks: string;
  ringkasan: RingkasanRedaksi;
} {
  const perJenis: Partial<Record<JenisDataSensitif, number>> = {};

  let teks = gantiLangsung(teksAwal, POLA_NIP_BERJARAK, PENANDA_NIP, perJenis, "nip");
  teks = gantiLangsung(teks, POLA_NIP_RAPAT, PENANDA_NIP, perJenis, "nip");
  teks = terapkanKredensial(teks, perJenis);

  teks = gantiLangsung(teks, POLA_NPWP_FORMAT, PENANDA_NPWP, perJenis, "npwp");
  teks = teks.replace(POLA_NPWP_LABEL, (_m, prefix: string) => {
    catat(perJenis, "npwp");
    return `${prefix}${PENANDA_NPWP}`;
  });

  teks = gantiLangsung(teks, POLA_NIK_16, PENANDA_NIK, perJenis, "nik");
  teks = gantiLangsung(teks, POLA_NIK_BERJARAK, PENANDA_NIK, perJenis, "nik");
  teks = teks.replace(POLA_NIK_LABEL, (_m, prefix: string) => {
    catat(perJenis, "nik");
    return `${prefix}${PENANDA_NIK}`;
  });

  teks = gantiLangsung(teks, POLA_TELEPON_ID, PENANDA_TELEPON, perJenis, "telepon");
  teks = gantiLangsung(teks, POLA_EMAIL, PENANDA_EMAIL, perJenis, "email");

  return { teks, ringkasan: buatRingkasan(perJenis) };
}

/** Perluas redaksi PII & rahasia (NIP, token/API key, sandi/PIN, OTP, NPWP, NIK, HP/WA, email) sebelum dikirim ke LLM. */
export function redaksiSensitif(teks: string): string {
  return redaksiSensitifDenganLaporan(teks).teks;
}

/** Deteksi data sensitif pada teks tanpa mengubah nilai yang sudah diredaksi. */
export function deteksiDataSensitif(teks: string): RingkasanRedaksi {
  return redaksiSensitifDenganLaporan(teks).ringkasan;
}

export function gabungRingkasanRedaksi(
  ...daftar: (RingkasanRedaksi | null | undefined)[]
): RingkasanRedaksi {
  const perJenis: Partial<Record<JenisDataSensitif, number>> = {};
  for (const item of daftar) {
    if (!item) continue;
    for (const [k, v] of Object.entries(item.perJenis) as [JenisDataSensitif, number | undefined][]) {
      if (v) catat(perJenis, k, v);
    }
  }
  return buatRingkasan(perJenis);
}

export function formatRingkasRedaksi(ringkasan: RingkasanRedaksi): string {
  if (ringkasan.total === 0) return "";
  const bagian: string[] = [];
  for (const jenis of Object.keys(LABEL_DATA_SENSITIF) as JenisDataSensitif[]) {
    const jumlah = ringkasan.perJenis[jenis];
    if (jumlah) bagian.push(`${jumlah} ${LABEL_DATA_SENSITIF[jenis]}`);
  }
  return bagian.join(", ");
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
