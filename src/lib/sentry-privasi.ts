import { PENANDA_KUNCI, redaksiSensitif } from "./privasi";

/**
 * Pembersih data sebelum event dikirim ke Sentry.
 *
 * Produk ini menyimpan data ASN, jadi event monitoring tidak boleh memuat PII mentah:
 * NIP/NI PPPK, NIK, email, nomor HP, NPWP, serta kredensial (token, sandi, OTP,
 * authorization, cookie). Pola pengenalan teks dipakai ulang dari `privasi.ts` agar
 * penanda redaksi konsisten dengan jalur AI dan riwayat chat.
 */

/** Penanda pengganti nilai rahasia (token/sandi/OTP/cookie) pada event monitoring. */
export const PENANDA_RAHASIA = PENANDA_KUNCI;

const KUNCI_RAHASIA_PERSIS = new Set([
  "token",
  "accesstoken",
  "refreshtoken",
  "idtoken",
  "authtoken",
  "csrftoken",
  "xsrftoken",
  "bearer",
  "jwt",
  "secret",
  "clientsecret",
  "apikey",
  "xapikey",
  "password",
  "passwd",
  "pwd",
  "pin",
  "sandi",
  "katasandi",
  "otp",
  "kodeotp",
  "kode",
  "code",
  "authorization",
  "cookie",
  "setcookie",
  "session",
  "sessionid",
  "credential",
  "credentials",
  "privatekey",
  "kunci",
  "xforwardedfor",
  "xrealip",
  "cfconnectingip",
  "xvercelforwardedfor",
  "forwarded",
  "sentryhooksignature",
  "xcallbacksignature",
]);

function normalisasiKunci(kunci: string): string {
  return kunci.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** True bila nama field (header, body, props) menandakan nilai rahasia yang harus dibuang. */
export function kunciRahasia(kunci: string): boolean {
  const k = normalisasiKunci(kunci);
  if (!k) return false;
  if (KUNCI_RAHASIA_PERSIS.has(k)) return true;
  return (
    k.endsWith("token") ||
    k.endsWith("secret") ||
    k.endsWith("password") ||
    k.endsWith("apikey") ||
    k.endsWith("cookie") ||
    k.endsWith("credential") ||
    k.endsWith("privatekey") ||
    k.endsWith("signature") ||
    k.startsWith("authorization") ||
    k.startsWith("xapikey")
  );
}

/** Samarkan PII & kredensial yang tertulis sebagai teks biasa (pesan error, judul, argumen console). */
export function samarkanTeks(teks: string): string {
  return redaksiSensitif(teks);
}

function samarkanNilaiQuery(nilai: string): string {
  const langsung = samarkanTeks(nilai);
  if (langsung !== nilai) return langsung;
  try {
    const terdekode = decodeURIComponent(nilai);
    const bersih = samarkanTeks(terdekode);
    return bersih === terdekode ? nilai : encodeURIComponent(bersih);
  } catch {
    return nilai;
  }
}

/** Samarkan query/hash yang memuat token/OTP/PII; path dan nama parameter dipertahankan. */
export function samarkanUrl(url: string): string {
  const posisi = url.search(/[?#]/);
  const dasar = posisi === -1 ? url : url.slice(0, posisi);
  const ekor = posisi === -1 ? "" : url.slice(posisi);
  let hasil = samarkanTeks(dasar);
  if (!ekor) return hasil;

  const pemisah = ekor[0];
  const bagian = ekor
    .slice(1)
    .split("&")
    .map((pasangan) => {
      const pisah = pasangan.indexOf("=");
      if (pisah === -1) return pasangan ? samarkanTeks(pasangan) : pasangan;
      const nama = pasangan.slice(0, pisah);
      const nilai = pasangan.slice(pisah + 1);
      if (kunciRahasia(nama)) return `${nama}=${PENANDA_RAHASIA}`;
      return `${nama}=${samarkanNilaiQuery(nilai)}`;
    });
  hasil += `${pemisah}${bagian.join("&")}`;
  return hasil;
}

function bersihkanParameterQuery(nilai: unknown): unknown {
  if (typeof nilai === "string") return samarkanUrl(`?${nilai}`).slice(1);
  if (Array.isArray(nilai)) {
    return nilai.map((pasangan) => {
      if (!Array.isArray(pasangan) || pasangan.length !== 2) return bersihkanNilai(pasangan);
      const [nama, isi] = pasangan;
      return [
        nama,
        kunciRahasia(String(nama)) ? PENANDA_RAHASIA : samarkanNilaiQuery(String(isi)),
      ];
    });
  }
  if (nilai && typeof nilai === "object") {
    if (nilai instanceof URLSearchParams) return bersihkanParameterQuery(nilai.toString());
    return Object.fromEntries(
      Object.entries(nilai as Record<string, unknown>).map(([kunci, isi]) => [
        kunci,
        kunciRahasia(kunci)
          ? PENANDA_RAHASIA
          : typeof isi === "string"
            ? samarkanNilaiQuery(isi)
            : bersihkanNilai(isi),
      ]),
    );
  }
  return nilai;
}

const KEDALAMAN_MAKS = 8;

/**
 * Bersihkan nilai JSON apa pun secara rekursif: string disamarkan, field bernama rahasia
 * diganti penanda, dan objek sirkular/di luar batas kedalaman dipotong.
 */
export function bersihkanNilai(
  nilai: unknown,
  kedalaman = 0,
  dilihat?: WeakSet<object>,
): unknown {
  if (typeof nilai === "string") return samarkanTeks(nilai);
  if (nilai === null || typeof nilai !== "object") return nilai;
  if (nilai instanceof Error) return { name: nilai.name, message: samarkanTeks(nilai.message) };
  if (nilai instanceof Date) return nilai.toISOString();
  if (kedalaman >= KEDALAMAN_MAKS) return "[DIPOTONG]";

  const sudah = dilihat ?? new WeakSet<object>();
  if (sudah.has(nilai)) return "[SIRKULAR]";
  sudah.add(nilai);

  if (Array.isArray(nilai)) {
    return nilai.map((isi) => bersihkanNilai(isi, kedalaman + 1, sudah));
  }

  const hasil: Record<string, unknown> = {};
  for (const [kunci, isi] of Object.entries(nilai as Record<string, unknown>)) {
    hasil[kunci] = kunciRahasia(kunci) ? PENANDA_RAHASIA : bersihkanNilai(isi, kedalaman + 1, sudah);
  }
  return hasil;
}

/** Bentuk minimal data event Sentry yang dibersihkan (tanpa mengikat modul ini ke SDK). */
export interface DataEvent {
  message?: string;
  transaction?: string;
  request?: {
    url?: string;
    query_string?: unknown;
    headers?: Record<string, string>;
    data?: unknown;
    cookies?: unknown;
  };
  user?: {
    id?: string | number;
    email?: string | null;
    username?: string | null;
    ip_address?: string | null;
  };
  exception?: {
    values?: Array<{
      value?: string;
      mechanism?: { data?: Record<string, unknown> };
      stacktrace?: {
        frames?: Array<{ vars?: Record<string, unknown> }>;
      };
    }>;
  };
  breadcrumbs?: Array<{ message?: string; data?: Record<string, unknown> }>;
  spans?: Array<{ description?: string; data?: Record<string, unknown> }>;
  extra?: Record<string, unknown>;
  contexts?: Record<string, unknown>;
  tags?: Record<string, unknown>;
}

/** Bentuk minimal breadcrumb Sentry. */
export interface DataBreadcrumb {
  message?: string;
  category?: string;
  data?: Record<string, unknown>;
}

const KUNCI_URL_SPAN = ["url", "http.url", "url.full", "from", "to"] as const;
const KUNCI_QUERY_SPAN = ["http.query", "url.query"] as const;

export function bersihkanSatuSpan<T extends { description?: string; data?: Record<string, unknown> }>(
  span: T,
): T {
  const hasil: Record<string, unknown> = { ...(span as Record<string, unknown>) };
  if (typeof hasil.description === "string") {
    hasil.description = samarkanUrl(samarkanTeks(hasil.description));
  }
  if (span.data !== undefined) {
    const data = bersihkanNilai(span.data);
    if (data && typeof data === "object" && !Array.isArray(data)) {
      const isi = data as Record<string, unknown>;
      for (const kunci of KUNCI_URL_SPAN) {
        const nilaiAsli = span.data[kunci];
        if (typeof nilaiAsli === "string") isi[kunci] = samarkanUrl(nilaiAsli);
      }
      for (const kunci of KUNCI_QUERY_SPAN) {
        if (span.data[kunci] !== undefined) isi[kunci] = bersihkanParameterQuery(span.data[kunci]);
      }
    }
    hasil.data = data;
  }
  return hasil as unknown as T;
}

/** Bersihkan breadcrumb (mis. `console`, `fetch`, `xhr`) sebelum disimpan ke buffer event. */
export function bersihkanBreadcrumb<T extends DataBreadcrumb>(breadcrumb: T): T {
  const hasil: Record<string, unknown> = { ...(breadcrumb as Record<string, unknown>) };
  if (typeof hasil.message === "string") hasil.message = samarkanTeks(hasil.message);
  if (hasil.data !== undefined) {
    const data = bersihkanNilai(hasil.data);
    if (data && typeof data === "object" && !Array.isArray(data)) {
      const isi = data as Record<string, unknown>;
      for (const kunci of ["url", "from", "to"]) {
        if (typeof isi[kunci] === "string") isi[kunci] = samarkanUrl(isi[kunci]);
      }
    }
    hasil.data = data;
  }
  return hasil as unknown as T;
}

/**
 * Bersihkan event error/transaksi Sentry. Bentuk field dipertahankan; hanya nilai yang
 * diganti penanda, field rahasia dibuang, dan cookies/identitas user dihapus.
 */
export function bersihkanEvent<T extends DataEvent>(event: T): T {
  const hasil: Record<string, unknown> = { ...(event as Record<string, unknown>) };

  if (typeof hasil.message === "string") hasil.message = samarkanTeks(hasil.message);
  if (typeof hasil.transaction === "string") hasil.transaction = samarkanTeks(hasil.transaction);

  const permintaan = hasil.request as DataEvent["request"];
  if (permintaan) {
    const bersih: Record<string, unknown> = { ...permintaan };
    if (typeof bersih.url === "string") bersih.url = samarkanUrl(bersih.url);
    if (bersih.query_string !== undefined) {
      bersih.query_string = bersihkanParameterQuery(bersih.query_string);
    }
    if (bersih.data !== undefined) bersih.data = bersihkanNilai(bersih.data);
    if (bersih.headers !== undefined) bersih.headers = bersihkanNilai(bersih.headers);
    delete bersih.cookies;
    hasil.request = bersih;
  }

  if (hasil.user) {
    const pengguna = hasil.user as NonNullable<DataEvent["user"]>;
    hasil.user = pengguna.id === undefined || pengguna.id === null ? {} : { id: String(pengguna.id) };
  }

  const pengecualian = hasil.exception as DataEvent["exception"];
  if (pengecualian && Array.isArray(pengecualian.values)) {
    hasil.exception = {
      ...pengecualian,
      values: pengecualian.values.map((nilai) => ({
        ...nilai,
        value: typeof nilai.value === "string" ? samarkanTeks(nilai.value) : nilai.value,
        ...(nilai.mechanism?.data !== undefined
          ? {
              mechanism: {
                ...nilai.mechanism,
                data: bersihkanNilai(nilai.mechanism.data) as Record<string, unknown>,
              },
            }
          : {}),
        ...(Array.isArray(nilai.stacktrace?.frames)
          ? {
              stacktrace: {
                ...nilai.stacktrace,
                frames: nilai.stacktrace.frames.map((frame) =>
                  frame?.vars !== undefined
                    ? { ...frame, vars: bersihkanNilai(frame.vars) as Record<string, unknown> }
                    : frame,
                ),
              },
            }
          : {}),
      })),
    };
  }

  for (const kunci of ["extra", "contexts", "tags"] as const) {
    if (hasil[kunci] !== undefined) hasil[kunci] = bersihkanNilai(hasil[kunci]);
  }

  if (Array.isArray(hasil.breadcrumbs)) {
    hasil.breadcrumbs = (hasil.breadcrumbs as DataBreadcrumb[])
      .map((breadcrumb) => bersihkanBreadcrumb(breadcrumb));
  }

  if (Array.isArray(hasil.spans)) {
    hasil.spans = (hasil.spans as NonNullable<DataEvent["spans"]>).map((span) =>
      bersihkanSatuSpan(span),
    );
  }

  return hasil as unknown as T;
}
