import { redaksiSensitif } from "./privasi";

/**
 * Helper analitik produk (PostHog) yang sadar privasi.
 *
 * Modul ini sengaja tidak mengimpor SDK apa pun: pengirim dipasang dari
 * `src/instrumentation-client.ts` saat `NEXT_PUBLIC_POSTHOG_KEY` tersedia.
 * Tanpa kunci, semua pemanggilan menjadi no-op (tidak ada error), dan modul ini
 * tetap aman diuji di lingkungan Node.
 *
 * Aturan privasi: JANGAN pernah mengirim NIP, NIK, NPWP, email, nomor HP, nama,
 * alamat, atau kredensial. Kunci properti yang sensitif dibuang, dan nilai teks
 * disamarkan memakai `redaksiSensitif` dari `src/lib/privasi.ts`.
 */

export type NamaEvent =
  | "demo_dibuka"
  | "daftar_berhasil"
  | "log_dibuat"
  | "rencana_skp_diimpor"
  | "pembayaran_sukses";

export type NilaiProperti = string | number | boolean | null | undefined;
export type PropertiAnalitik = Record<string, NilaiProperti>;
export type PropertiBersih = Record<string, string | number | boolean>;

export type PengirimAnalitik = (event: NamaEvent, properti: PropertiBersih) => void;

let pengirim: PengirimAnalitik | null = null;

/** Pasang pengirim event (dipanggil dari instrumentation-client.ts). `null` mematikan analitik. */
export function pasangPengirimAnalitik(fn: PengirimAnalitik | null): void {
  pengirim = fn;
}

const BATAS_PANJANG_NILAI = 200;
const BATAS_PANJANG_MENTAH = 1000;
const BATAS_KEDALAMAN = 3;
const BATAS_ITEM_ARRAY = 20;

/**
 * Kata kunci (per kata pada nama properti) yang tidak boleh dikirim ke analitik.
 * Nama properti dipecah per kata, jadi `email`, `user_email`, dan `customerEmail` sama-sama dibuang.
 */
export const KATA_KUNCI_SENSITIF: ReadonlySet<string> = new Set([
  "nama",
  "namalengkap",
  "email",
  "nip",
  "nik",
  "npwp",
  "telepon",
  "telp",
  "hp",
  "handphone",
  "ponsel",
  "wa",
  "whatsapp",
  "alamat",
  "password",
  "passwd",
  "sandi",
  "pin",
  "otp",
  "token",
  "authorization",
  "cookie",
  "secret",
  "rahasia",
  "apikey",
  "kunci",
  "accesstoken",
  "refreshtoken",
  "bearer",
]);

/** True bila nama properti menyimpan data pribadi atau kredensial. */
export function kunciSensitif(kunci: string): boolean {
  const kata = kunci
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  return kata.some((k) => KATA_KUNCI_SENSITIF.has(k)) || KATA_KUNCI_SENSITIF.has(kata.join(""));
}

function bersihkanString(nilai: string): string {
  return redaksiSensitif(nilai.slice(0, BATAS_PANJANG_MENTAH)).slice(0, BATAS_PANJANG_NILAI);
}

/** Pertahankan origin, path, dan hash-less query yang aman: hanya parameter `utm_*` yang diizinkan. */
export function bersihkanUrl(nilai: string): string {
  try {
    const url = new URL(nilai, "http://lokal.invalid");
    const relatif = url.origin === "http://lokal.invalid";
    const aman = new URLSearchParams();
    for (const [kunci, isi] of url.searchParams) {
      if (/^utm_/i.test(kunci)) aman.set(kunci, isi.slice(0, 100));
    }
    url.search = aman.toString();
    url.hash = "";
    const hasil = relatif ? `${url.pathname}${url.search}` : url.toString();
    return hasil.slice(0, BATAS_PANJANG_NILAI);
  } catch {
    return bersihkanString(nilai);
  }
}

function bersihkanNilai(kunci: string, nilai: unknown, kedalaman: number): unknown {
  if (nilai === null) return null;
  if (typeof nilai === "string") {
    return /url|referrer|referer/i.test(kunci) ? bersihkanUrl(nilai) : bersihkanString(nilai);
  }
  if (typeof nilai === "number") return Number.isFinite(nilai) ? nilai : undefined;
  if (typeof nilai === "boolean") return nilai;
  if (kedalaman >= BATAS_KEDALAMAN) return undefined;
  if (Array.isArray(nilai)) {
    return nilai
      .slice(0, BATAS_ITEM_ARRAY)
      .map((item) =>
        item && typeof item === "object" && !Array.isArray(item)
          ? bersihkanProperti(item as Record<string, unknown>, kedalaman + 1)
          : bersihkanNilai(kunci, item, kedalaman + 1),
      )
      .filter((item) => item !== undefined);
  }
  if (typeof nilai === "object") {
    return bersihkanProperti(nilai as Record<string, unknown>, kedalaman + 1);
  }
  return undefined;
}

function kunciAutocaptureDibuang(kunci: string): boolean {
  const rendah = kunci.toLowerCase();
  return (
    rendah === "$el_text" ||
    rendah === "$elements" ||
    rendah === "$elements_chain" ||
    rendah.startsWith("attr__")
  );
}

/** Bersihkan properti bertingkat dari PII, kredensial, dan nilai non-skalar berlebihan. */
export function bersihkanProperti(
  properti: Record<string, unknown> | null | undefined,
  kedalaman = 0,
): Record<string, unknown> {
  const hasil: Record<string, unknown> = {};
  if (!properti || kedalaman > BATAS_KEDALAMAN) return hasil;
  for (const [kunci, nilai] of Object.entries(properti)) {
    if (kunciSensitif(kunci) || kunciAutocaptureDibuang(kunci)) continue;
    const bersih = bersihkanNilai(kunci, nilai, kedalaman);
    if (bersih !== undefined) hasil[kunci] = bersih;
  }
  return hasil;
}

/** Bersihkan properti event milik sendiri: hanya skalar yang lolos. */
export function bersihkanPropertiAnalitik(properti: PropertiAnalitik): PropertiBersih {
  const hasil: PropertiBersih = {};
  for (const [kunci, nilai] of Object.entries(properti)) {
    if (kunciSensitif(kunci) || nilai === null || nilai === undefined) continue;
    if (typeof nilai === "string") {
      const bersih = bersihkanString(nilai);
      if (bersih) hasil[kunci] = bersih;
    } else if (typeof nilai === "number") {
      if (Number.isFinite(nilai)) hasil[kunci] = nilai;
    } else {
      hasil[kunci] = nilai;
    }
  }
  return hasil;
}

/** Kirim satu event analitik. No-op saat PostHog belum dikonfigurasi; tidak pernah melempar galat. */
export function catat(event: NamaEvent, properti: PropertiAnalitik = {}): void {
  const kirim = pengirim;
  if (!kirim) return;
  try {
    kirim(event, bersihkanPropertiAnalitik(properti));
  } catch {
    // Analitik tidak boleh mengganggu alur aplikasi.
  }
}

const KUNCI_UTM = ["utm_source", "utm_medium", "utm_campaign"] as const;

/** Ambil UTM dari query string (mis. `window.location.search`) untuk mengukur klik konten. */
export function bacaUtm(querystring: string): PropertiBersih {
  const params = new URLSearchParams(querystring.startsWith("?") ? querystring : `?${querystring}`);
  const hasil: PropertiBersih = {};
  for (const kunci of KUNCI_UTM) {
    const nilai = params.get(kunci);
    if (!nilai) continue;
    const bersih = bersihkanString(nilai.trim().slice(0, 100));
    if (bersih) hasil[kunci] = bersih;
  }
  return hasil;
}

/** Bentuk minimal event PostHog yang dibersihkan sebelum dikirim. */
export interface EventPostHog {
  properties?: Record<string, unknown> | null;
  $set?: Record<string, unknown> | null;
  $set_once?: Record<string, unknown> | null;
}

/**
 * Hook `before_send` PostHog: bersihkan semua properti (termasuk autocapture,
 * `$current_url`, `$referrer`, `$el_text`, dan `$elements` bersarang) serta buang
 * `$set`/`$set_once` karena aplikasi tidak pernah memakai `identify`.
 */
export function bersihkanEventPostHog<E extends EventPostHog>(event: E): E {
  const hasil = { ...event, properties: bersihkanProperti(event.properties) } as E;
  const target = hasil as EventPostHog;
  if ("$set" in target) delete target.$set;
  if ("$set_once" in target) delete target.$set_once;
  return hasil;
}
