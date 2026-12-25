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

function parseIpV6KeBytes(ip: string): Uint8Array | null {
  let bersih = ip.trim().toLowerCase().replace(/^\[|\]$/g, "");
  const zonaIdx = bersih.indexOf("%");
  if (zonaIdx !== -1) bersih = bersih.slice(0, zonaIdx);
  if (!bersih || !bersih.includes(":")) return null;

  const ganda = bersih.split("::");
  if (ganda.length > 2) return null;

  const kiri = ganda[0] ? ganda[0].split(":") : [];
  const kanan = ganda.length === 2 && ganda[1] ? ganda[1].split(":") : [];

  // Tangani IPv4 tertanam pada grup paling kanan (mis. ::ffff:127.0.0.1 atau 64:ff9b::169.254.169.254)
  let tailV4: [number, number] | null = null;
  const grupKananTerakhir = kanan.length > 0 ? kanan[kanan.length - 1] : ganda.length === 1 ? kiri[kiri.length - 1] : null;
  if (grupKananTerakhir && grupKananTerakhir.includes(".")) {
    const v4 = ipV4KeAngka(grupKananTerakhir);
    if (v4 === null) return null;
    tailV4 = [(v4 >>> 16) & 0xffff, v4 & 0xffff];
    if (kanan.length > 0) kanan.pop();
    else kiri.pop();
  }

  const totalGrup = kiri.length + kanan.length + (tailV4 ? 2 : 0);
  if (ganda.length === 1 && totalGrup !== 8) return null;
  if (ganda.length === 2 && totalGrup >= 8) return null;

  const nolLen = ganda.length === 2 ? 8 - totalGrup : 0;
  const grupAngka: number[] = [];

  const parseHex = (s: string): number | null => {
    if (!/^[0-9a-f]{1,4}$/.test(s)) return null;
    return Number.parseInt(s, 16);
  };

  for (const s of kiri) {
    const val = parseHex(s);
    if (val === null) return null;
    grupAngka.push(val);
  }
  for (let i = 0; i < nolLen; i++) grupAngka.push(0);
  for (const s of kanan) {
    const val = parseHex(s);
    if (val === null) return null;
    grupAngka.push(val);
  }
  if (tailV4) {
    grupAngka.push(tailV4[0], tailV4[1]);
  }
  if (grupAngka.length !== 8) return null;

  const bytes = new Uint8Array(16);
  for (let i = 0; i < 8; i++) {
    bytes[i * 2] = (grupAngka[i] >>> 8) & 0xff;
    bytes[i * 2 + 1] = grupAngka[i] & 0xff;
  }
  return bytes;
}

function ipV4TersematDari4Byte(b0: number, b1: number, b2: number, b3: number): number {
  return (((b0 << 24) | (b1 << 16) | (b2 << 8) | b3) >>> 0);
}

function cekIpV4AngkaPrivat(v4: number, izinkanLoopback: boolean): boolean {
  if (dalamCidrV4(v4, "127.0.0.0", 8)) return !izinkanLoopback;
  if (dalamCidrV4(v4, "0.0.0.0", 8)) return true;
  if (dalamCidrV4(v4, "10.0.0.0", 8)) return true;
  if (dalamCidrV4(v4, "172.16.0.0", 12)) return true;
  if (dalamCidrV4(v4, "192.168.0.0", 16)) return true;
  if (dalamCidrV4(v4, "169.254.0.0", 16)) return true;
  if (dalamCidrV4(v4, "100.64.0.0", 10)) return true;
  if (dalamCidrV4(v4, "192.0.0.0", 24)) return true;
  if (dalamCidrV4(v4, "198.18.0.0", 15)) return true;
  if (dalamCidrV4(v4, "224.0.0.0", 4)) return true;
  if (dalamCidrV4(v4, "240.0.0.0", 4)) return true;
  return false;
}

/** Cek apakah alamat IP termasuk rentang privat, loopback, atau metadata cloud (anti-SSRF). */
export function adalahIpPrivat(ipRaw: string, izinkanLoopback = false): boolean {
  const ip = ipRaw.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (!ip) return true;

  const v4 = ipV4KeAngka(ip);
  if (v4 !== null) {
    return cekIpV4AngkaPrivat(v4, izinkanLoopback);
  }

  const v6 = parseIpV6KeBytes(ip);
  if (!v6) return true; // Fail-closed bila format IP tidak dikenali

  const prefix12Zero = v6.slice(0, 12).every((x) => x === 0);
  if (prefix12Zero) {
    const tail = ipV4TersematDari4Byte(v6[12], v6[13], v6[14], v6[15]);
    if (tail === 0) return true; // :: unspecified
    if (tail === 1) return !izinkanLoopback; // ::1 loopback
    // IPv4-compatible ::<ipv4>
    return cekIpV4AngkaPrivat(tail, izinkanLoopback);
  }

  // IPv4-mapped ::ffff:0:0/96
  const adalahV4Mapped =
    v6.slice(0, 10).every((x) => x === 0) && v6[10] === 0xff && v6[11] === 0xff;
  if (adalahV4Mapped) {
    return cekIpV4AngkaPrivat(ipV4TersematDari4Byte(v6[12], v6[13], v6[14], v6[15]), izinkanLoopback);
  }

  // IPv4-translated ::ffff:0:0:0/96
  const adalahV4Translated =
    v6.slice(0, 8).every((x) => x === 0) &&
    v6[8] === 0xff &&
    v6[9] === 0xff &&
    v6[10] === 0x00 &&
    v6[11] === 0x00;
  if (adalahV4Translated) {
    return true;
  }

  // NAT64 well-known 64:ff9b::/96 dan local-use 64:ff9b:1::/48
  if (v6[0] === 0x00 && v6[1] === 0x64 && v6[2] === 0xff && v6[3] === 0x9b) {
    if (v6.slice(4, 12).every((x) => x === 0)) {
      return cekIpV4AngkaPrivat(ipV4TersematDari4Byte(v6[12], v6[13], v6[14], v6[15]), izinkanLoopback);
    }
    if (v6[4] === 0x00 && v6[5] === 0x01) {
      return true;
    }
  }

  // Teredo 2001:0000::/32
  if (v6[0] === 0x20 && v6[1] === 0x01 && v6[2] === 0x00 && v6[3] === 0x00) {
    return true;
  }

  // 6to4 2002::/16 (bit 16..47 adalah alamat IPv4)
  if (v6[0] === 0x20 && v6[1] === 0x02) {
    return cekIpV4AngkaPrivat(ipV4TersematDari4Byte(v6[2], v6[3], v6[4], v6[5]), izinkanLoopback);
  }

  if ((v6[0] & 0xfe) === 0xfc) return true; // ULA fc00::/7
  if (v6[0] === 0xfe && (v6[1] & 0xc0) === 0x80) return true; // link-local fe80::/10
  if (v6[0] === 0xfe && (v6[1] & 0xc0) === 0xc0) return true; // deprecated site-local fec0::/10
  if (v6[0] === 0xff) return true; // multicast ff00::/8
  if (v6[0] === 0x01 && v6[1] === 0x00 && v6.slice(2, 8).every((x) => x === 0)) return true; // 100::/64 discard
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
  const hostTanpaKurung = host.replace(/^\[|\]$/g, "").replace(/\.+$/, "");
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
