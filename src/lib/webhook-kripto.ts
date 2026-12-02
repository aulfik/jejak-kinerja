import crypto from "node:crypto";

export function buatRahasiaWebhook(): string {
  return `whsec_${crypto.randomBytes(24).toString("base64url")}`;
}

export function samarkanRahasiaWebhook(secret: string): string {
  const bersih = secret.trim();
  const akhir = bersih.slice(-4);
  if (bersih.startsWith("whsec_")) return `whsec_••••${akhir}`;
  return `••••${akhir}`;
}

/**
 * Buat header tanda tangan HMAC-SHA256 format `t=<detik>,v1=<hex>`
 * dari payload `<timestampDetik>.<bodyMentah>`.
 */
export function tandaTanganiPayloadWebhook(
  secret: string,
  timestampDetik: number,
  bodyMentah: string,
): string {
  const hmacHex = crypto
    .createHmac("sha256", secret)
    .update(`${timestampDetik}.${bodyMentah}`)
    .digest("hex");
  return `t=${timestampDetik},v1=${hmacHex}`;
}

/** Verifikasi tanda tangan `X-Jejak-Signature` dengan `timingSafeEqual` dan toleransi waktu. */
export function verifikasiTandaTanganWebhook(
  secret: string,
  headerSignature: string | null,
  bodyMentah: string,
  opsi?: { sekarangDetik?: number; toleransiDetik?: number },
): boolean {
  if (!secret || !headerSignature) return false;
  let tsRaw: string | null = null;
  let v1Raw: string | null = null;

  for (const bagian of headerSignature.split(",")) {
    const idx = bagian.indexOf("=");
    if (idx <= 0) continue;
    const k = bagian.slice(0, idx).trim();
    const v = bagian.slice(idx + 1).trim();
    if (k === "t") tsRaw = v;
    if (k === "v1") v1Raw = v;
  }

  if (!tsRaw || !v1Raw || !/^\d+$/.test(tsRaw) || !/^[0-9a-f]{64}$/i.test(v1Raw)) {
    return false;
  }

  const ts = Number(tsRaw);
  const sekarang = opsi?.sekarangDetik ?? Math.floor(Date.now() / 1000);
  const toleransi = opsi?.toleransiDetik ?? 300;
  if (!Number.isFinite(ts) || Math.abs(sekarang - ts) > toleransi) {
    return false;
  }

  const diharapkanHex = crypto
    .createHmac("sha256", secret)
    .update(`${ts}.${bodyMentah}`)
    .digest("hex");

  const a = Buffer.from(v1Raw.toLowerCase(), "hex");
  const b = Buffer.from(diharapkanHex, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
