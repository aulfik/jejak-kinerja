import "server-only";
import {
  PENANDA_EMAIL,
  PENANDA_NIK,
  PENANDA_NIP,
  PENANDA_NPWP,
  PENANDA_OTP,
  PENANDA_PII_UMUM,
  PENANDA_SANDI,
  PENANDA_TELEPON,
} from "@/lib/privasi";

export const LABEL_GLINER_PII = [
  "nik",
  "nip",
  "phone_number",
  "email",
  "password",
  "otp_code",
  "bank_account",
  "home_address",
] as const;

export interface SpanGliner {
  start: number;
  end: number;
  label: string;
  score?: number;
}

const POLA_PENANDA_SUDAH = /\[[A-Z0-9_ ]*DIREDAKSI\]/g;

function mapLabelKePenanda(label: string): string {
  const normal = label.trim().toLowerCase();
  if (normal === "nik" || normal === "ktp" || normal === "identity_card_number") return PENANDA_NIK;
  if (normal === "nip") return PENANDA_NIP;
  if (normal === "phone_number" || normal === "mobile_phone_number" || normal === "phone" || normal === "telepon") {
    return PENANDA_TELEPON;
  }
  if (normal === "email" || normal === "email_address") return PENANDA_EMAIL;
  if (normal === "password" || normal === "pin" || normal === "passcode") return PENANDA_SANDI;
  if (normal === "otp_code" || normal === "otp" || normal === "verification_code") return PENANDA_OTP;
  if (normal === "npwp" || normal === "tax_identification_number") return PENANDA_NPWP;
  return PENANDA_PII_UMUM;
}

/** Terapkan redaksi span PII dari GLiNER2-PII secara aman tanpa tumpang tindih atau menimpa penanda existing. */
export function terapkanSpanRedaksi(
  teks: string,
  spans: SpanGliner[],
  ambang = 0.65,
): { teks: string; jumlahDiredaksi: number } {
  if (!teks || spans.length === 0) return { teks, jumlahDiredaksi: 0 };

  const penandaRanges: { start: number; end: number }[] = [];
  for (const m of teks.matchAll(POLA_PENANDA_SUDAH)) {
    if (m.index !== undefined) {
      penandaRanges.push({ start: m.index, end: m.index + m[0].length });
    }
  }

  const kandidat = spans
    .filter((s) => {
      if (
        typeof s.start !== "number" ||
        typeof s.end !== "number" ||
        !Number.isInteger(s.start) ||
        !Number.isInteger(s.end) ||
        s.start < 0 ||
        s.end <= s.start ||
        s.end > teks.length
      ) {
        return false;
      }
      const skor = typeof s.score === "number" ? s.score : 1;
      if (skor < ambang) return false;
      const potongan = teks.slice(s.start, s.end);
      if (!potongan.trim() || /DIREDAKSI/i.test(potongan)) return false;
      return !penandaRanges.some((r) => s.start < r.end && s.end > r.start);
    })
    .sort((a, b) => {
      const sa = typeof a.score === "number" ? a.score : 1;
      const sb = typeof b.score === "number" ? b.score : 1;
      if (sb !== sa) return sb - sa;
      if (a.start !== b.start) return a.start - b.start;
      return b.end - b.start - (a.end - a.start);
    });

  const terpilih: SpanGliner[] = [];
  for (const s of kandidat) {
    const tabrakan = terpilih.some((t) => s.start < t.end && s.end > t.start);
    if (!tabrakan) terpilih.push(s);
  }

  if (terpilih.length === 0) return { teks, jumlahDiredaksi: 0 };

  terpilih.sort((a, b) => b.start - a.start);
  let hasil = teks;
  for (const s of terpilih) {
    hasil = `${hasil.slice(0, s.start)}${mapLabelKePenanda(s.label)}${hasil.slice(s.end)}`;
  }

  return { teks: hasil, jumlahDiredaksi: terpilih.length };
}

/**
 * Lapisan penyamaran opsional berbasis sidecar HTTP GLiNER2-PII (Fastino).
 * Aktif hanya bila `PII_GLINER_URL` disetel dan selalu fail-safe (mengembalikan teks asli bila gagal/timeout).
 */
export async function redaksiDenganGlinerOpsional(
  teks: string,
  opsi?: {
    url?: string;
    secret?: string;
    timeoutMs?: number;
    ambang?: number;
    fetchFn?: typeof fetch;
  },
): Promise<{ teks: string; dipakai: boolean; jumlahDiredaksi: number }> {
  const url = (opsi?.url ?? process.env.PII_GLINER_URL ?? "").trim();
  if (!teks || !/^https?:\/\//i.test(url)) {
    return { teks, dipakai: false, jumlahDiredaksi: 0 };
  }

  const secret = (opsi?.secret ?? process.env.PII_GLINER_SECRET ?? "").trim();
  const rawTimeout = Number(opsi?.timeoutMs ?? process.env.PII_GLINER_TIMEOUT_MS ?? 1500);
  const timeoutMs = Number.isFinite(rawTimeout)
    ? Math.min(5000, Math.max(300, Math.round(rawTimeout)))
    : 1500;
  const rawAmbang = Number(opsi?.ambang ?? process.env.PII_GLINER_THRESHOLD ?? 0.65);
  const ambang = Number.isFinite(rawAmbang) ? Math.min(0.99, Math.max(0.1, rawAmbang)) : 0.65;
  const fetchFn = opsi?.fetchFn ?? fetch;

  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (secret) headers.Authorization = `Bearer ${secret}`;

    const res = await fetchFn(url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        text: teks.slice(0, 20_000),
        labels: LABEL_GLINER_PII,
        threshold: ambang,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!res.ok) {
      console.warn(`Sidecar GLiNER2-PII mengembalikan HTTP ${res.status}; dilewati.`);
      return { teks, dipakai: false, jumlahDiredaksi: 0 };
    }

    const json = (await res.json().catch(() => null)) as
      | SpanGliner[]
      | { entities?: SpanGliner[]; spans?: SpanGliner[] }
      | null;

    const spans = Array.isArray(json)
      ? json
      : Array.isArray(json?.entities)
        ? json.entities
        : Array.isArray(json?.spans)
          ? json.spans
          : [];

    const hasil = terapkanSpanRedaksi(teks, spans, ambang);
    return { teks: hasil.teks, dipakai: true, jumlahDiredaksi: hasil.jumlahDiredaksi };
  } catch (err) {
    console.warn("Sidecar GLiNER2-PII tidak tersedia atau timeout:", err instanceof Error ? err.message : err);
    return { teks, dipakai: false, jumlahDiredaksi: 0 };
  }
}
