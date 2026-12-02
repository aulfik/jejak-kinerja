import { z } from "zod";

export const JENIS_PENYEDIA_ADMIN = ["river", "anthropic", "openai_kompatibel"] as const;
export type JenisPenyediaAdmin = (typeof JENIS_PENYEDIA_ADMIN)[number];

export const MODE_PENYEDIA_GLOBAL = ["river", "anthropic", "openai_kompatibel", "palsu"] as const;
export type ModePenyediaGlobal = (typeof MODE_PENYEDIA_GLOBAL)[number];

export const PERAN_PENYEDIA_ADMIN = ["utama", "cadangan"] as const;
export type PeranPenyediaAdmin = (typeof PERAN_PENYEDIA_ADMIN)[number];

export const LABEL_JENIS_PENYEDIA: Record<JenisPenyediaAdmin, string> = {
  river: "River AI (OpenAI-kompatibel)",
  anthropic: "Anthropic (Claude)",
  openai_kompatibel: "OpenAI / OpenAI-kompatibel",
};

export const BASE_URL_BAWAAN: Record<JenisPenyediaAdmin, string> = {
  river: "https://api.river.ai/v1",
  anthropic: "https://api.anthropic.com",
  openai_kompatibel: "https://api.openai.com/v1",
};

export const MODEL_BAWAAN_PENYEDIA: Record<JenisPenyediaAdmin, { log: string; berat: string }> = {
  river: {
    log: "deepseek-ai/DeepSeek-V4.1-Flash",
    berat: "deepseek-ai/DeepSeek-V4.1-Flash",
  },
  anthropic: {
    log: "claude-haiku-5-5",
    berat: "claude-sonnet-5-5",
  },
  openai_kompatibel: {
    log: "gpt-4.1-mini",
    berat: "gpt-4.1",
  },
};

export interface EntriPenyediaAdmin {
  id: string;
  urutan: number;
  peran: PeranPenyediaAdmin;
  label: string;
  penyedia: JenisPenyediaAdmin;
  baseUrl: string | null;
  apiKeyHint: string;
  modelLog: string | null;
  modelBerat: string | null;
  reasoningEffort: "low" | "high" | null;
  aktif: boolean;
  statusTerakhir: string | null;
  galatTerakhir: string | null;
  terakhirDiujiAt: string | null;
  updatedBy: string | null;
  updatedAt: string;
}

export interface KonfigAiGlobal {
  penyediaAktif: ModePenyediaGlobal | null;
  failoverAktif: boolean;
}

export function samarkanKunciAdmin(kunci: string): string {
  const bersih = kunci.trim();
  const akhir = bersih.slice(-4);
  for (const awalan of ["rv_live_", "rv_test_", "sk-ant-", "sk-proj-", "sk-or-", "sk-"]) {
    if (bersih.startsWith(awalan)) return `${awalan}••••${akhir}`;
  }
  if (bersih.length >= 12) return `${bersih.slice(0, 4)}••••${akhir}`;
  return `••••${akhir}`;
}

function ipV4KeAngka(ip: string): number | null {
  const bagian = ip.split(".");
  if (bagian.length !== 4) return null;
  let hasil = 0;
  for (const b of bagian) {
    if (!/^\d{1,3}$/.test(b)) return null;
    const n = Number(b);
    if (n < 0 || n > 255) return null;
    hasil = (hasil << 8) | n;
  }
  return hasil >>> 0;
}

function dalamCidrV4(ipNum: number, base: string, prefix: number): boolean {
  const baseNum = ipV4KeAngka(base);
  if (baseNum === null) return false;
  const mask = prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0;
  return (ipNum & mask) === (baseNum & mask);
}

/** Cek apakah alamat IP termasuk rentang privat, loopback, atau metadata cloud (anti-SSRF). */
export function adalahIpPrivat(ipRaw: string, izinkanLoopback = false): boolean {
  const ip = ipRaw.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (!ip) return true;

  const v4Mapped = ip.startsWith("::ffff:") ? ip.slice(7) : null;
  const targetV4 = v4Mapped ?? ip;
  const v4 = ipV4KeAngka(targetV4);
  if (v4 !== null) {
    if (dalamCidrV4(v4, "127.0.0.0", 8)) return !izinkanLoopback;
    if (dalamCidrV4(v4, "0.0.0.0", 8)) return true;
    if (dalamCidrV4(v4, "10.0.0.0", 8)) return true;
    if (dalamCidrV4(v4, "172.16.0.0", 12)) return true;
    if (dalamCidrV4(v4, "192.168.0.0", 16)) return true;
    if (dalamCidrV4(v4, "169.254.0.0", 16)) return true;
    if (dalamCidrV4(v4, "100.64.0.0", 10)) return true;
    if (dalamCidrV4(v4, "224.0.0.0", 4)) return true;
    if (dalamCidrV4(v4, "240.0.0.0", 4)) return true;
    return false;
  }

  // IPv6
  if (ip === "::1" || ip === "0:0:0:0:0:0:0:1") return !izinkanLoopback;
  if (ip === "::" || ip === "0:0:0:0:0:0:0:0") return true;
  if (ip.startsWith("fc") || ip.startsWith("fd")) return true; // ULA fc00::/7
  if (ip.startsWith("fe8") || ip.startsWith("fe9") || ip.startsWith("fea") || ip.startsWith("feb")) return true; // link-local fe80::/10
  if (ip.startsWith("ff")) return true; // multicast
  return false;
}

export function sedangProduksi(): boolean {
  return Boolean(process.env.VERCEL) || process.env.NODE_ENV === "production";
}

/**
 * Validasi Base URL penyedia AI dengan whitelist protokol dan proteksi SSRF.
 * Di produksi wajib HTTPS dan menolak localhost/IP privat/metadata cloud.
 */
export function validasiBaseUrlAman(
  raw?: string | null,
  opsi?: { produksi?: boolean },
): { ok: true; url: string | null } | { ok: false; galat: string } {
  const bersih = raw?.trim() ?? "";
  if (!bersih) return { ok: true, url: null };
  if (bersih.length > 300) {
    return { ok: false, galat: "Base URL maksimal 300 karakter." };
  }

  let parsed: URL;
  try {
    parsed = new URL(bersih);
  } catch {
    return { ok: false, galat: "Format Base URL tidak valid." };
  }

  if (parsed.username || parsed.password || parsed.search || parsed.hash) {
    return { ok: false, galat: "Base URL tidak boleh memuat kredensial, query, atau fragmen." };
  }

  const produksi = opsi?.produksi ?? sedangProduksi();
  const host = parsed.hostname.toLowerCase();
  const hostTanpaKurung = host.replace(/^\[|\]$/g, "");
  const adalahLoopbackNama = hostTanpaKurung === "localhost" || hostTanpaKurung === "127.0.0.1" || hostTanpaKurung === "::1";

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { ok: false, galat: "Base URL hanya mendukung protokol HTTPS (atau HTTP localhost di lokal)." };
  }

  if (parsed.protocol === "http:") {
    if (produksi || !adalahLoopbackNama) {
      return { ok: false, galat: "Base URL wajib menggunakan HTTPS di produksi (HTTP hanya untuk localhost lokal)." };
    }
  }

  if (produksi && adalahLoopbackNama) {
    return { ok: false, galat: "Host lokal (localhost/127.0.0.1) tidak diizinkan di produksi." };
  }

  if (
    hostTanpaKurung === "metadata" ||
    hostTanpaKurung === "metadata.google.internal" ||
    hostTanpaKurung.endsWith(".internal") ||
    hostTanpaKurung.endsWith(".local")
  ) {
    return { ok: false, galat: "Host internal atau metadata tidak diizinkan." };
  }

  if (ipV4KeAngka(hostTanpaKurung) !== null || hostTanpaKurung.includes(":")) {
    if (adalahIpPrivat(hostTanpaKurung, !produksi)) {
      return { ok: false, galat: "Alamat IP privat, link-local, atau metadata tidak diizinkan." };
    }
  } else if (!hostTanpaKurung.includes(".") && !adalahLoopbackNama) {
    return { ok: false, galat: "Nama host Base URL tidak valid." };
  }

  const normal = parsed.toString().replace(/\/+$/, "");
  return { ok: true, url: normal };
}

export const SkemaSimpanPenyediaAi = z.object({
  id: z.string().uuid().optional(),
  peran: z.enum(PERAN_PENYEDIA_ADMIN),
  label: z.string().trim().min(1, "Label wajib diisi.").max(80, "Label maksimal 80 karakter."),
  penyedia: z.enum(JENIS_PENYEDIA_ADMIN),
  baseUrl: z.string().trim().max(300).nullable().optional(),
  apiKey: z.string().trim().max(400).optional(),
  modelLog: z.string().trim().max(120).nullable().optional(),
  modelBerat: z.string().trim().max(120).nullable().optional(),
  reasoningEffort: z.enum(["low", "high"]).nullable().optional(),
  aktif: z.boolean().optional(),
});

export const SkemaKonfigAiGlobal = z.object({
  penyediaAktif: z.enum(MODE_PENYEDIA_GLOBAL).nullable(),
  failoverAktif: z.boolean(),
});

export const SkemaAksiPenyediaAi = z.discriminatedUnion("aksi", [
  z.object({ aksi: z.literal("jadikan_utama"), id: z.string().uuid() }),
  z.object({ aksi: z.literal("geser"), id: z.string().uuid(), arah: z.enum(["naik", "turun"]) }),
  z.object({ aksi: z.literal("status_aktif"), id: z.string().uuid(), aktif: z.boolean() }),
  z.object({ aksi: z.literal("konfig_global"), konfig: SkemaKonfigAiGlobal }),
]);

export const SkemaUjiPenyediaAi = z.object({
  id: z.string().uuid().optional(),
  penyedia: z.enum(JENIS_PENYEDIA_ADMIN).optional(),
  baseUrl: z.string().trim().max(300).nullable().optional(),
  apiKey: z.string().trim().max(400).optional(),
});

export const SkemaKontakCs = z.object({
  telegram: z.string().trim().max(120).nullable().optional(),
  wa: z.string().trim().max(40).nullable().optional(),
});
