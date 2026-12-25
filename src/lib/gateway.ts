import crypto from "node:crypto";
import { PAKET_KREDIT } from "@/lib/kredit";

export type PaketKredit = (typeof PAKET_KREDIT)[number];

export const PENYEDIA_GATEWAY = ["midtrans", "xendit", "tripay"] as const;
export type PenyediaGateway = (typeof PENYEDIA_GATEWAY)[number];

/** Order ID unik berawalan JK-ORD-YYYYMMDD-<hex>. */
export function buatOrderId(sekarang: Date = new Date()): string {
  const tgl = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" })
    .format(sekarang)
    .replace(/-/g, "");
  const acak = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `JK-ORD-${tgl}-${acak}`;
}

function samaDigestKonstan(aStr: string, bStr: string): boolean {
  const ha = crypto.createHash("sha256").update(aStr, "utf8").digest();
  const hb = crypto.createHash("sha256").update(bStr, "utf8").digest();
  return crypto.timingSafeEqual(ha, hb);
}

function samaWaktuKonstan(aStr: string, bStr: string): boolean {
  return samaDigestKonstan(aStr.toLowerCase(), bStr.toLowerCase());
}

export function verifikasiSignatureMidtrans(
  orderId: string,
  statusCode: string,
  grossAmount: string,
  serverKey: string,
  signature: string | null | undefined,
): boolean {
  if (!signature || !serverKey) return false;
  const dihitung = crypto.createHash("sha512").update(`${orderId}${statusCode}${grossAmount}${serverKey}`).digest("hex");
  return samaWaktuKonstan(dihitung, signature);
}

export function verifikasiCallbackTokenXendit(headerToken: string | null, diharapkan: string | undefined): boolean {
  if (!headerToken || !diharapkan) return false;
  return samaDigestKonstan(headerToken, diharapkan);
}

export function verifikasiSignatureTripay(
  rawBody: string,
  privateKey: string,
  signature: string | null | undefined,
): boolean {
  if (!signature || !privateKey) return false;
  const hmac = crypto.createHmac("sha256", privateKey).update(rawBody).digest("hex");
  return samaWaktuKonstan(hmac, signature);
}

export function cocokkanPaketNominal(namaPaket: string, nominal: number): PaketKredit | null {
  return PAKET_KREDIT.find((p) => p.nama === namaPaket && p.harga === nominal) ?? null;
}
