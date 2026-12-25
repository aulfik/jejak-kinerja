import crypto from "node:crypto";

function samaDigestKonstan(a: string, b: string): boolean {
  const ha = crypto.createHash("sha256").update(a, "utf8").digest();
  const hb = crypto.createHash("sha256").update(b, "utf8").digest();
  return crypto.timingSafeEqual(ha, hb);
}

/**
 * Verifikasi tanda tangan webhook Sentry (Internal Integration).
 *
 * Sentry mengirim header `Sentry-Hook-Signature` berisi HMAC-SHA256 hex dari
 * body mentah permintaan, dikunci dengan Client Secret integrasi.
 */
export function verifikasiTandaTanganSentry(
  rawBody: string,
  signature: string | null | undefined,
  rahasia: string,
): boolean {
  if (!signature || !rahasia) return false;
  const diharapkan = crypto.createHmac("sha256", rahasia).update(rawBody).digest("hex");
  return samaDigestKonstan(diharapkan, signature.trim().toLowerCase());
}

const TOLERANSI_TIMESTAMP_DETIK = 300;
const TTL_REPLAY_MS = 10 * 60 * 1000;
const MAKS_ENTRI_REPLAY = 2000;
const jejakReplaySentry = new Map<string, number>();

export function verifikasiTimestampSentry(
  headerTimestamp: string | null | undefined,
  sekarangMs = Date.now(),
  toleransiDetik = TOLERANSI_TIMESTAMP_DETIK,
): { ok: true; epochDetik: number } | { ok: false; alasan: string } {
  const bersih = headerTimestamp?.trim() ?? "";
  if (!/^\d+$/.test(bersih)) {
    return { ok: false, alasan: "Header timestamp webhook tidak valid." };
  }
  const ts = Number(bersih);
  if (!Number.isSafeInteger(ts) || ts <= 0) {
    return { ok: false, alasan: "Header timestamp webhook tidak valid." };
  }
  const sekarangDetik = Math.floor(sekarangMs / 1000);
  if (Math.abs(sekarangDetik - ts) > toleransiDetik) {
    return { ok: false, alasan: "Timestamp webhook di luar jendela waktu." };
  }
  return { ok: true, epochDetik: ts };
}

/**
 * Mencatat kunci permintaan webhook Sentry untuk menahan replay dalam proses.
 * Mengembalikan `true` jika permintaan merupakan duplikat/replay.
 */
export function cekDanCatatReplaySentry(kunci: string, sekarangMs = Date.now()): boolean {
  for (const [k, kedaluwarsa] of jejakReplaySentry) {
    if (kedaluwarsa <= sekarangMs) jejakReplaySentry.delete(k);
  }
  const ada = jejakReplaySentry.get(kunci);
  if (ada && ada > sekarangMs) return true;
  if (jejakReplaySentry.size >= MAKS_ENTRI_REPLAY) {
    const tertua = jejakReplaySentry.keys().next().value;
    if (tertua !== undefined) jejakReplaySentry.delete(tertua);
  }
  jejakReplaySentry.set(kunci, sekarangMs + TTL_REPLAY_MS);
  return false;
}

export function resetReplaySentryUntukUji(): void {
  jejakReplaySentry.clear();
}

const BATAS_PESAN = 800;

/** Potong pesan agar aman untuk batas panjang pesan Telegram. */
export function potongPesanSentry(teks: string, batas = BATAS_PESAN): string {
  const rapi = teks.trim();
  if (rapi.length <= batas) return rapi;
  return `${rapi.slice(0, batas - 1).trimEnd()}…`;
}

type ApaSaja = Record<string, unknown>;

function objek(nilai: unknown): ApaSaja | null {
  return nilai && typeof nilai === "object" && !Array.isArray(nilai) ? (nilai as ApaSaja) : null;
}

function teks(nilai: unknown): string | null {
  return typeof nilai === "string" && nilai.trim() ? nilai.trim() : null;
}

function angka(nilai: unknown): number | null {
  return typeof nilai === "number" && Number.isFinite(nilai) ? nilai : null;
}

/**
 * Ubah payload webhook Sentry menjadi pesan Telegram singkat berbahasa Indonesia.
 * Mengembalikan null untuk resource yang tidak perlu dinotifikasi.
 */
export function formatPesanSentry(payload: unknown, resource: string | null): string | null {
  const p = objek(payload);
  if (!p) return null;
  const data = objek(p.data);
  const res = resource ?? teks(p.resource) ?? "";

  if (res === "issue") {
    const issue = objek(data?.issue);
    if (!issue) return null;
    const judul = teks(issue.title) ?? "Issue tanpa judul";
    const shortId = teks(issue.shortId);
    const culprit = teks(issue.culprit);
    const level = teks(issue.level);
    const status = teks(issue.status);
    const jumlah = angka(issue.count);
    const url = teks(issue.web_url) ?? teks(issue.url);
    const aksi = teks(p.action) ?? "created";

    return potongPesanSentry(
      [
        `🐞 Sentry · issue ${aksi}${status ? ` (${status})` : ""}`,
        `${shortId ? `[${shortId}] ` : ""}${judul}`,
        culprit,
        [level, jumlah ? `${jumlah}×` : null].filter(Boolean).join(" · ") || null,
        url,
      ]
        .filter(Boolean)
        .join("\n"),
    );
  }

  if (res === "error") {
    const err = objek(data?.error);
    if (!err) return null;
    const metadata = objek(err.metadata);
    const judul = teks(err.title) ?? teks(metadata?.value) ?? "Error baru";
    const url = teks(err.web_url) ?? teks(err.url);
    const eventId = teks(err.event_id);
    return potongPesanSentry(
      [
        "🐞 Sentry · error baru",
        judul,
        eventId ? `event ${eventId.slice(0, 8)}` : null,
        url,
      ]
        .filter(Boolean)
        .join("\n"),
    );
  }

  if (res === "event_alert") {
    const event = objek(data?.event);
    const aturan = teks(data?.triggered_rule);
    const judul = teks(event?.title) ?? "Event";
    const url = teks(event?.web_url) ?? teks(event?.url);
    return potongPesanSentry(
      [`🚨 Sentry · alert${aturan ? `: ${aturan}` : ""}`, judul, url].filter(Boolean).join("\n"),
    );
  }

  if (res === "metric_alert") {
    const ma = objek(data?.metric_alert);
    const judul = teks(ma?.title);
    if (!judul) return null;
    const deskripsi = teks(ma?.description);
    const url = teks(ma?.web_url);
    return potongPesanSentry([`📈 Sentry · ${judul}`, deskripsi, url].filter(Boolean).join("\n"));
  }

  return null;
}
