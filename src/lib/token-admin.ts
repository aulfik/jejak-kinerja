import { z } from "zod";

export const PENYEDIA_TARIF = ["river", "anthropic", "openai", "openai_kompatibel"] as const;
export type PenyediaTarif = (typeof PENYEDIA_TARIF)[number];

export const JENIS_LEDGER = ["topup", "rekonsiliasi", "impor_csv"] as const;
export type JenisLedger = (typeof JENIS_LEDGER)[number];

export interface DataTokenAdmin {
  saldoRiver: {
    totalTopupUsd: number;
    totalPenyesuaianUsd: number;
    totalLedgerUsd: number;
    totalBiayaRiverUsd: number;
    sisaSaldoUsd: number;
    rataHarian7Usd: number;
    rataHarian30Usd: number;
    runwayHari: number | null;
    kursIdr: number;
  };
  ringkasan: {
    hari: number;
    totalPanggilan: number;
    panggilanSukses: number;
    panggilanOverhead: number;
    inputBaru: number;
    cacheRead: number;
    outputTokens: number;
    cacheHitPersen: number;
    biayaSuksesUsd: number;
    biayaTerbuangUsd: number;
    totalBiayaUsd: number;
    kreditTerpakai: number;
    hargaRataPerKreditIdr: number;
  };
  trenHarian: {
    tanggal: string;
    panggilan: number;
    sukses: number;
    overhead: number;
    inputBaru: number;
    cacheRead: number;
    outputTokens: number;
    biayaUsd: number;
    biayaTerbuangUsd: number;
  }[];
  perFitur: {
    fitur: string;
    model: string;
    penyedia: string;
    panggilan: number;
    sukses: number;
    overhead: number;
    inputBaru: number;
    cacheRead: number;
    outputTokens: number;
    biayaUsd: number;
    kreditTertagih: number;
  }[];
  perKonfig: {
    label: string;
    peran: string;
    penyedia: string;
    panggilan: number;
    sukses: number;
    gagal: number;
    rataDurasiMs: number;
    biayaUsd: number;
  }[];
  perSaluran?: {
    saluran: string;
    panggilan: number;
    sukses: number;
    gagal: number;
    inputBaru: number;
    cacheRead: number;
    outputTokens: number;
    biayaUsd: number;
  }[];
  logTerbaru: {
    id: string;
    createdAt: string;
    fitur: string;
    saluran?: string;
    model: string;
    penyedia: string;
    konfigLabel: string | null;
    providerRequestId: string | null;
    inputTokens: number;
    cacheReadTokens: number;
    outputTokens: number;
    biayaUsd: number | null;
    kreditTertagih: number;
    durasiMs: number | null;
    statusPanggilan: "sukses" | "gagal_skema" | "macet" | "gagal_api" | string;
    tagih: boolean;
  }[];
  tarif: {
    id: string;
    penyedia: PenyediaTarif;
    model: string;
    hargaInput1m: number;
    hargaCache1m: number;
    hargaOutput1m: number;
    catatan: string | null;
    updatedBy: string | null;
    updatedAt: string;
  }[];
  ledger: {
    id: string;
    penyedia: PenyediaTarif;
    jenis: JenisLedger;
    jumlahUsd: number;
    kursIdr: number | null;
    nominalIdr: number | null;
    referensi: string | null;
    catatan: string | null;
    tanggal: string;
    createdBy: string | null;
    createdAt: string;
  }[];
}

export const SkemaTarifModel = z.object({
  penyedia: z.enum(PENYEDIA_TARIF),
  model: z.string().trim().min(1, "Nama model wajib diisi.").max(150),
  hargaInput1m: z.coerce.number().min(0, "Harga input tidak boleh negatif.").max(10000),
  hargaCache1m: z.coerce.number().min(0, "Harga cache tidak boleh negatif.").max(10000),
  hargaOutput1m: z.coerce.number().min(0, "Harga output tidak boleh negatif.").max(10000),
  catatan: z.string().trim().max(200).nullable().optional(),
});

export const SkemaTambahLedger = z.object({
  penyedia: z.enum(PENYEDIA_TARIF).default("river"),
  jenis: z.enum(JENIS_LEDGER),
  jumlahUsd: z.coerce
    .number()
    .min(-100_000)
    .max(100_000)
    .refine((n) => n !== 0, "Nominal USD tidak boleh nol."),
  kursIdr: z.coerce.number().positive().max(1_000_000).nullable().optional(),
  nominalIdr: z.coerce.number().int().min(-2_000_000_000).max(2_000_000_000).nullable().optional(),
  referensi: z.string().trim().max(120).nullable().optional(),
  catatan: z.string().trim().max(300).nullable().optional(),
  tanggal: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD.")
    .optional(),
});

export function formatUsd(n: number | null | undefined, desimal = 4): string {
  if (n == null || Number.isNaN(n)) return "-";
  const tanda = n < 0 ? "-" : "";
  const abs = Math.abs(n);
  const digit = abs >= 1 ? 2 : desimal;
  return `${tanda}$${abs.toFixed(digit)}`;
}

function pecahBarisCsv(baris: string, pemisah: string): string[] {
  const hasil: string[] = [];
  let saatIni = "";
  let dalamKutip = false;
  for (let i = 0; i < baris.length; i++) {
    const ch = baris[i];
    if (ch === '"') {
      if (dalamKutip && baris[i + 1] === '"') {
        saatIni += '"';
        i++;
      } else {
        dalamKutip = !dalamKutip;
      }
    } else if (ch === pemisah && !dalamKutip) {
      hasil.push(saatIni.trim());
      saatIni = "";
    } else {
      saatIni += ch;
    }
  }
  hasil.push(saatIni.trim());
  return hasil;
}

function angkaCsv(s?: string): number {
  if (!s) return 0;
  const bersih = s.replace(/[$,\s]/g, (m) => (m === "," ? "" : ""));
  const n = Number(bersih);
  return Number.isFinite(n) ? n : 0;
}

function tanggalIsoDari(s?: string): string | null {
  if (!s) return null;
  const match = s.match(/(\d{4}-\d{2}-\d{2})/);
  if (match) return match[1];
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

export interface HasilUraiCsvRiver {
  jumlahBaris: number;
  dariTanggal: string;
  sampaiTanggal: string;
  totalUsd: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalCacheTokens: number;
  perRequest: {
    requestId: string;
    costUsd: number | null;
    billing: string | null;
  }[];
}

/** Mengurai CSV ekspor usage dari River Console untuk direkonsiliasikan dengan catatan ai_usage server. */
export function uraiCsvRiverConsole(teks: string): { ok: true; data: HasilUraiCsvRiver } | { ok: false; galat: string } {
  const baris = teks
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  if (baris.length < 2) {
    return { ok: false, galat: "CSV kosong atau hanya berisi header tanpa baris pemakaian." };
  }

  const headerRaw = baris[0];
  const pemisah = headerRaw.split(";").length > headerRaw.split(",").length ? ";" : ",";
  const header = pecahBarisCsv(headerRaw, pemisah).map((h) => h.toLowerCase().replace(/[^a-z0-9_]/g, "_"));

  const cariKolom = (kandidat: string[]) => header.findIndex((h) => kandidat.some((k) => h === k || h.includes(k)));
  const idxTanggal = cariKolom(["date", "created_at", "timestamp", "time", "tanggal"]);
  const idxRequestId = cariKolom(["request_id", "x_river_request_id", "provider_request_id"]);
  const idxBilling = cariKolom(["billing"]);
  const idxCost = cariKolom(["cost_usd", "total_cost", "cost", "amount", "usd", "charge", "biaya"]);
  const idxInput = cariKolom(["prompt_tokens", "input_tokens", "input"]);
  const idxOutput = cariKolom(["completion_tokens", "output_tokens", "output"]);
  const idxCache = cariKolom(["cached_tokens", "cached_input_tokens", "cache_read_tokens", "cache"]);

  if (idxCost === -1 && idxInput === -1 && idxOutput === -1) {
    return {
      ok: false,
      galat: "Kolom CSV tidak dikenali (butuh minimal kolom cost/amount atau prompt_tokens/completion_tokens).",
    };
  }

  let jumlahBaris = 0;
  let totalUsd = 0;
  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let totalCacheTokens = 0;
  let minTgl: string | null = null;
  let maxTgl: string | null = null;
  const perRequest: HasilUraiCsvRiver["perRequest"] = [];

  for (let i = 1; i < baris.length; i++) {
    const sel = pecahBarisCsv(baris[i], pemisah);
    if (sel.length === 0) continue;
    jumlahBaris++;

    const biayaBaris = idxCost !== -1 ? angkaCsv(sel[idxCost]) : 0;
    if (idxCost !== -1) totalUsd += biayaBaris;
    if (idxInput !== -1) totalInputTokens += Math.max(0, Math.round(angkaCsv(sel[idxInput])));
    if (idxOutput !== -1) totalOutputTokens += Math.max(0, Math.round(angkaCsv(sel[idxOutput])));
    if (idxCache !== -1) totalCacheTokens += Math.max(0, Math.round(angkaCsv(sel[idxCache])));

    if (idxRequestId !== -1 && sel[idxRequestId]) {
      const billingVal = idxBilling !== -1 ? sel[idxBilling] || null : null;
      perRequest.push({
        requestId: sel[idxRequestId],
        costUsd: idxCost !== -1 && sel[idxCost] ? Number(biayaBaris.toFixed(8)) : null,
        billing: billingVal,
      });
    }

    if (idxTanggal !== -1) {
      const tgl = tanggalIsoDari(sel[idxTanggal]);
      if (tgl) {
        if (!minTgl || tgl < minTgl) minTgl = tgl;
        if (!maxTgl || tgl > maxTgl) maxTgl = tgl;
      }
    }
  }

  const hariIni = new Date().toISOString().slice(0, 10);
  return {
    ok: true,
    data: {
      jumlahBaris,
      dariTanggal: minTgl ?? hariIni,
      sampaiTanggal: maxTgl ?? hariIni,
      totalUsd: Number(totalUsd.toFixed(6)),
      totalInputTokens,
      totalOutputTokens,
      totalCacheTokens,
      perRequest,
    },
  };
}
