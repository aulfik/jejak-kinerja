import crypto from "node:crypto";
import { PAKET_KREDIT } from "@/lib/kredit";

export type PaketKredit = (typeof PAKET_KREDIT)[number];

export interface TransaksiWebhookMayar {
  event: "payment.received";
  transactionId: string;
  email: string | null;
  namaPembeli: string | null;
  amount: number;
  productId: string | null;
  productName: string | null;
  extraData: Record<string, string>;
}

export type HasilUraiWebhookMayar =
  | { jenis: "lunas"; transaksi: TransaksiWebhookMayar }
  | { jenis: "abaikan"; alasan: string }
  | { jenis: "tidak_valid"; galat: string };

export function mayarBaseUrl(): string {
  const khusus = process.env.MAYAR_BASE_URL?.trim();
  if (khusus) return khusus.replace(/\/+$/, "");
  return process.env.MAYAR_SANDBOX === "1" ? "https://api.mayar.io" : "https://api.mayar.id";
}

export function mayarWebhookToken(): string | null {
  const token = process.env.MAYAR_WEBHOOK_TOKEN?.trim();
  if (token) return token;
  const penyedia = process.env.PAYMENT_GATEWAY_PROVIDER?.trim().toLowerCase();
  const cadangan = process.env.PAYMENT_GATEWAY_SECRET?.trim();
  return penyedia === "mayar" && cadangan ? cadangan : null;
}

export function mayarApiKey(): string | null {
  return process.env.MAYAR_API_KEY?.trim() || null;
}

export function mayarCheckoutApiAktif(): boolean {
  return Boolean(mayarApiKey());
}

function samaDigestKonstan(a: string, b: string): boolean {
  const ha = crypto.createHash("sha256").update(a, "utf8").digest();
  const hb = crypto.createHash("sha256").update(b, "utf8").digest();
  return crypto.timingSafeEqual(ha, hb);
}

/**
 * Memverifikasi token webhook Mayar dengan pembandingan waktu konstan.
 * Token dari header (`x-mayar-token`, `x-callback-token`, `Authorization: Bearer ...`)
 * selalu diutamakan; bila minimal satu header tersedia, query `?token=` diabaikan.
 * Fallback ke `?token=` hanya dipertahankan untuk integrasi webhook Mayar lama tanpa custom header.
 */
export function verifikasiTokenMayar(request: Request, tokenDiharapkan: string | null | undefined): boolean {
  const diharapkan = tokenDiharapkan?.trim() ?? "";
  if (!diharapkan) return false;

  const kandidatHeader: string[] = [];
  for (const nama of ["x-mayar-token", "x-callback-token"]) {
    const nilai = request.headers.get(nama)?.trim();
    if (nilai) kandidatHeader.push(nilai);
  }

  const auth = request.headers.get("authorization")?.trim();
  const matchBearer = auth ? /^bearer\s+(.+)$/i.exec(auth) : null;
  if (matchBearer?.[1]?.trim()) {
    kandidatHeader.push(matchBearer[1].trim());
  }

  if (kandidatHeader.length > 0) {
    return kandidatHeader.some((k) => samaDigestKonstan(k, diharapkan));
  }

  try {
    const q = new URL(request.url).searchParams.get("token")?.trim();
    if (q) return samaDigestKonstan(q, diharapkan);
  } catch {
    // Abaikan URL tidak lengkap di lingkungan uji tertentu.
  }

  return false;
}

function teks(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const bersih = v.trim();
  return bersih || null;
}

function ekstraRecord(v: unknown): Record<string, string> {
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  const hasil: Record<string, string> = {};
  for (const [k, val] of Object.entries(v)) {
    if (typeof val === "string" && val.trim()) {
      hasil[k] = val.trim();
    } else if (typeof val === "number" && Number.isFinite(val)) {
      hasil[k] = String(val);
    }
  }
  return hasil;
}

function statusLunas(status: unknown): boolean {
  if (status === true) return true;
  if (typeof status !== "string") return false;
  return new Set(["success", "paid", "settled", "completed"]).has(status.trim().toLowerCase());
}

/** Mem-parsing payload JSON webhook Mayar secara defensif untuk event `payment.received`. */
export function uraiWebhookMayar(rawJson: unknown): HasilUraiWebhookMayar {
  if (!rawJson || typeof rawJson !== "object" || Array.isArray(rawJson)) {
    return { jenis: "tidak_valid", galat: "Payload webhook Mayar harus berupa objek JSON." };
  }

  const akar = rawJson as Record<string, unknown>;
  const namaEvent = (teks(akar.event) ?? teks(akar["event.received"]) ?? "").toLowerCase();
  if (!namaEvent) {
    return { jenis: "tidak_valid", galat: "Field event webhook Mayar tidak ditemukan." };
  }
  if (namaEvent !== "payment.received") {
    return { jenis: "abaikan", alasan: `Event ${namaEvent} diabaikan.` };
  }

  const data =
    akar.data && typeof akar.data === "object" && !Array.isArray(akar.data)
      ? (akar.data as Record<string, unknown>)
      : akar;

  if (!statusLunas(data.status)) {
    return { jenis: "abaikan", alasan: "Status pembayaran belum lunas." };
  }

  const transactionId = teks(data.transactionId) ?? teks(data.id);
  if (!transactionId) {
    return { jenis: "tidak_valid", galat: "ID transaksi Mayar tidak ditemukan." };
  }

  const nominalMentah = Number(data.amount ?? data.totalAmount ?? data.nettAmount);
  if (!Number.isFinite(nominalMentah) || nominalMentah <= 0) {
    return { jenis: "tidak_valid", galat: "Nominal transaksi Mayar tidak valid." };
  }
  const amount = Math.round(nominalMentah);

  const extraData = ekstraRecord(data.extraData);
  const emailMentah =
    extraData.emailAkun ?? extraData.email ?? teks(data.customerEmail) ?? teks(data.email) ?? null;
  const email = emailMentah ? emailMentah.toLowerCase() : null;

  return {
    jenis: "lunas",
    transaksi: {
      event: "payment.received",
      transactionId,
      email,
      namaPembeli: teks(data.customerName) ?? teks(data.name),
      amount,
      productId: teks(data.productId) ?? teks(data.paymentLinkId) ?? teks(data.invoiceId) ?? extraData.idProd ?? null,
      productName: teks(data.productName) ?? teks(data.productDescription) ?? teks(data.description) ?? null,
      extraData,
    },
  };
}

export type TargetWebhookMayar = "jejak-kinerja" | "skp-kit" | "sop-prodi";

const ORDER_CODE_RE = /\b(SKP-\d{8}-[A-Z0-9]+|SOP-\d{8}-[A-Z0-9]+)\b/i;

/** Menentukan target layanan penerima webhook Mayar untuk pemakaian 1 URL akun bersama. */
export function deteksiTargetWebhookMayar(
  transaksi: Pick<TransaksiWebhookMayar, "productName" | "extraData">,
  rawJson: unknown,
): TargetWebhookMayar {
  const akar =
    rawJson && typeof rawJson === "object" && !Array.isArray(rawJson)
      ? (rawJson as Record<string, unknown>)
      : {};
  const data =
    akar.data && typeof akar.data === "object" && !Array.isArray(akar.data)
      ? (akar.data as Record<string, unknown>)
      : akar;

  const langsung = [
    transaksi.extraData.orderCode,
    teks(data.merchantOrderId),
    teks(akar.merchantOrderId),
  ];
  for (const kode of langsung) {
    const u = (kode ?? "").trim().toUpperCase();
    if (u.startsWith("SKP-")) return "skp-kit";
    if (u.startsWith("SOP-")) return "sop-prodi";
  }

  const teksSumber = [
    transaksi.productName,
    teks(data.description),
    teks(data.productDescription),
  ];
  for (const s of teksSumber) {
    const cocok = s ? ORDER_CODE_RE.exec(s) : null;
    if (cocok) {
      const u = cocok[1].toUpperCase();
      if (u.startsWith("SKP-")) return "skp-kit";
      if (u.startsWith("SOP-")) return "sop-prodi";
    }
  }

  return "jejak-kinerja";
}

function idProdukTerkonfigurasi(): Record<string, string> {
  const peta: Record<string, string> = {};
  const dasar = process.env.MAYAR_PRODUCT_ID_DASAR?.trim();
  const hemat = process.env.MAYAR_PRODUCT_ID_HEMAT?.trim();
  if (dasar) peta["Paket Dasar"] = dasar;
  if (hemat) peta["Paket Hemat"] = hemat;
  return peta;
}

function cocokkanPaketTanpaNominal(
  transaksi: Pick<TransaksiWebhookMayar, "productId" | "productName" | "extraData">,
): PaketKredit | null {
  const petaId = idProdukTerkonfigurasi();
  if (transaksi.productId) {
    const cocokId = PAKET_KREDIT.find((p) => petaId[p.nama] === transaksi.productId);
    if (cocokId) return cocokId;
  }

  const paketExtra = transaksi.extraData.paket;
  if (paketExtra) {
    return PAKET_KREDIT.find((p) => p.nama.toLowerCase() === paketExtra.toLowerCase()) ?? null;
  }

  const namaProduk = transaksi.productName?.toLowerCase() ?? "";
  const disebutNamaPaket = PAKET_KREDIT.filter((p) => namaProduk.includes(p.nama.toLowerCase()));
  if (disebutNamaPaket.length === 1) {
    return disebutNamaPaket[0];
  }

  return null;
}

/**
 * Mencocokkan transaksi Mayar ke `PAKET_KREDIT` resmi.
 * Mengutamakan ID produk / metadata `extraData.paket` (mengizinkan biaya admin dibebankan ke pembeli
 * selama nominal >= harga paket) dan fallback ke kecocokan nominal persis bila produk tidak bertentangan.
 */
export function cocokkanPaketMayar(transaksi: Pick<TransaksiWebhookMayar, "amount" | "productId" | "productName" | "extraData">): PaketKredit | null {
  const cocok = cocokkanPaketTanpaNominal(transaksi);
  if (cocok) {
    return transaksi.amount >= cocok.harga ? cocok : null;
  }
  if (transaksi.extraData.paket) {
    return null;
  }

  return PAKET_KREDIT.find((p) => p.harga === transaksi.amount) ?? null;
}

export interface HasilVerifikasiInvoiceMayar {
  paket: PaketKredit;
  email: string | null;
  invoiceId: string;
  invoiceAmount: number;
}

/**
 * Memverifikasi transaksi webhook yang nominalnya lebih rendah dari harga paket (mis. memakai kupon Mayar)
 * langsung ke endpoint `/hl/v1/invoice/{id}` milik Mayar agar status lunas, transactionId, dan harga tagihan asli sah.
 */
export async function verifikasiInvoiceMayarTerbayar(
  transaksi: TransaksiWebhookMayar,
  rawJson?: unknown,
): Promise<HasilVerifikasiInvoiceMayar | null> {
  const apiKey = mayarApiKey();
  if (!apiKey) return null;

  const akar =
    rawJson && typeof rawJson === "object" && !Array.isArray(rawJson)
      ? (rawJson as Record<string, unknown>)
      : {};
  const data =
    akar.data && typeof akar.data === "object" && !Array.isArray(akar.data)
      ? (akar.data as Record<string, unknown>)
      : akar;

  const kandidatIds = Array.from(
    new Set(
      [
        teks(data.paymentLinkId),
        teks(data.invoiceId),
        transaksi.productId,
        transaksi.extraData.idProd,
        teks(data.id),
        transaksi.transactionId,
      ].filter((v): v is string => Boolean(v)),
    ),
  ).slice(0, 3);

  for (const id of kandidatIds) {
    let resp: Response;
    try {
      resp = await fetch(`${mayarBaseUrl()}/hl/v1/invoice/${encodeURIComponent(id)}`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      continue;
    }

    if (!resp.ok) continue;

    const json = (await resp.json().catch(() => null)) as { data?: unknown } | null;
    if (!json?.data || typeof json.data !== "object" || Array.isArray(json.data)) {
      continue;
    }

    const inv = json.data as Record<string, unknown>;
    if (!statusLunas(inv.status)) {
      return null;
    }

    const invoiceAmount = Math.round(Number(inv.amount ?? 0));
    if (!Number.isFinite(invoiceAmount) || invoiceAmount <= 0) {
      return null;
    }

    const transactions = Array.isArray(inv.transactions) ? inv.transactions : [];
    const daftarTx = transactions.filter(
      (tx): tx is Record<string, unknown> => Boolean(tx && typeof tx === "object" && !Array.isArray(tx)),
    );

    const referensiCocok = [
      teks(inv.transactionId),
      teks(inv.id),
      teks(inv.paymentLinkId),
      ...daftarTx.map((tx) => teks(tx.id)),
    ].some((kandidat) => kandidat === transaksi.transactionId);

    if (!referensiCocok) {
      return null;
    }

    const txCocok =
      daftarTx.find((tx) => teks(tx.id) === transaksi.transactionId && tx.extraData && typeof tx.extraData === "object") ??
      daftarTx.find((tx) => tx.extraData && typeof tx.extraData === "object");

    const extraInvoice = txCocok ? ekstraRecord(txCocok.extraData) : {};
    const extraData = { ...transaksi.extraData, ...extraInvoice };

    const orderCode = (extraData.orderCode ?? "").trim().toUpperCase();
    if (orderCode.startsWith("SKP-") || orderCode.startsWith("SOP-")) {
      return null;
    }

    const paket = cocokkanPaketTanpaNominal({
      productId: teks(inv.id) ?? transaksi.productId,
      productName: teks(inv.description) ?? teks(inv.name) ?? transaksi.productName,
      extraData,
    });
    if (!paket || invoiceAmount < paket.harga) {
      return null;
    }

    const invCustomer =
      inv.customer && typeof inv.customer === "object" && !Array.isArray(inv.customer)
        ? (inv.customer as Record<string, unknown>)
        : null;
    const emailMentah =
      extraData.emailAkun ?? extraData.email ?? (invCustomer ? teks(invCustomer.email) : null) ?? transaksi.email ?? null;
    const email = emailMentah ? emailMentah.toLowerCase() : null;

    return {
      paket,
      email,
      invoiceId: teks(inv.id) ?? id,
      invoiceAmount,
    };
  }

  return null;
}

export interface PermintaanInvoiceMayar {
  nama: string;
  email: string;
  paket: PaketKredit;
  redirectUrl: string;
  mobile?: string | null;
}

export async function buatInvoiceMayar(input: PermintaanInvoiceMayar): Promise<{ id: string; link: string }> {
  const apiKey = mayarApiKey();
  if (!apiKey) {
    throw new Error("MAYAR_API_KEY belum dikonfigurasi di server.");
  }

  const kedaluwarsa = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const ponsel = input.mobile?.replace(/[^\d+]/g, "").trim() || "08000000000";
  const resp = await fetch(`${mayarBaseUrl()}/hl/v1/invoice/create`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: input.nama.trim() || input.email,
      email: input.email.trim().toLowerCase(),
      mobile: ponsel,
      redirectUrl: input.redirectUrl,
      description: `Jejak Kinerja · ${input.paket.nama} (${input.paket.kredit.toLocaleString("id-ID")} kredit)`,
      expiredAt: kedaluwarsa,
      items: [
        {
          quantity: 1,
          rate: input.paket.harga,
          description: `${input.paket.nama} (${input.paket.kredit.toLocaleString("id-ID")} kredit Jejak Kinerja)`,
        },
      ],
      extraData: {
        emailAkun: input.email.trim().toLowerCase(),
        paket: input.paket.nama,
      },
    }),
    signal: AbortSignal.timeout(15_000),
  });

  const json = (await resp.json().catch(() => null)) as
    | { data?: { id?: string; link?: string; url?: string }; link?: string; messages?: string }
    | null;

  const link = json?.data?.link ?? json?.data?.url ?? json?.link ?? "";
  const id = json?.data?.id ?? "";
  if (!resp.ok || !link) {
    throw new Error(json?.messages || `Gagal membuat invoice Mayar (HTTP ${resp.status}).`);
  }

  return { id, link };
}
