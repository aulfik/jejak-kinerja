import { z } from "zod";

export const PENYEDIA_KUNCI_AI = ["bawaan", "anthropic", "openai"] as const;
export type PenyediaKunciAi = (typeof PENYEDIA_KUNCI_AI)[number];

export const LABEL_PENYEDIA_KUNCI_AI: Record<PenyediaKunciAi, string> = {
  bawaan: "Bawaan layanan (pakai kredit)",
  anthropic: "Anthropic (kunci sendiri)",
  openai: "OpenAI (kunci sendiri)",
};

export const PILIHAN_MODEL_ANTHROPIC = [
  { id: "", label: "Bawaan (Haiku log · Sonnet impor/realisasi)" },
  { id: "claude-sonnet-4-5", label: "Claude Sonnet 4.5" },
  { id: "claude-haiku-4-5", label: "Claude Haiku 4.5 (hemat)" },
  { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5" },
  { id: "claude-haiku-5-5", label: "Claude Haiku 5.5" },
] as const;

export const PILIHAN_MODEL_OPENAI = [
  { id: "", label: "Bawaan (GPT-4.1 mini log · GPT-4.1 impor/realisasi)" },
  { id: "gpt-4.1-mini", label: "GPT-4.1 mini (hemat)" },
  { id: "gpt-4.1", label: "GPT-4.1" },
  { id: "gpt-4o-mini", label: "GPT-4o mini" },
  { id: "gpt-4o", label: "GPT-4o" },
  { id: "o4-mini", label: "o4-mini (penalaran)" },
] as const;

export const MODEL_BAWAAN_OPENAI = {
  log: "gpt-4.1-mini",
  impor: "gpt-4.1",
  realisasi: "gpt-4.1",
} as const;

const MODEL_ANTHROPIC_SAH = new Set<string>(PILIHAN_MODEL_ANTHROPIC.map((m) => m.id));
const MODEL_OPENAI_SAH = new Set<string>(PILIHAN_MODEL_OPENAI.map((m) => m.id));

/** Menyamarkan kunci API supaya hanya awalan dan 4 karakter akhir yang tampil di UI. */
export function samarkanKunci(kunci: string): string {
  const bersih = kunci.trim();
  const akhir = bersih.slice(-4);
  if (bersih.startsWith("sk-ant-")) return `sk-ant-...${akhir}`;
  if (bersih.startsWith("sk-")) return `sk-...${akhir}`;
  return `...${akhir}`;
}

export function validasiFormatKunci(
  penyedia: "anthropic" | "openai",
  kunci: string,
): { ok: true; nilai: string; hint: string } | { ok: false; galat: string } {
  const bersih = kunci.trim();
  if (bersih.length < 20 || bersih.length > 300 || /\s/.test(bersih)) {
    return { ok: false, galat: "Format kunci API tidak valid (panjang 20–300 karakter tanpa spasi)." };
  }
  if (penyedia === "anthropic") {
    if (!bersih.startsWith("sk-ant-")) {
      return { ok: false, galat: "Kunci API Anthropic harus diawali dengan sk-ant-." };
    }
  } else {
    if (!bersih.startsWith("sk-") || bersih.startsWith("sk-ant-")) {
      return { ok: false, galat: "Kunci API OpenAI harus diawali dengan sk- (bukan kunci Anthropic)." };
    }
  }
  return { ok: true, nilai: bersih, hint: samarkanKunci(bersih) };
}

export const SkemaSimpanKunciAi = z.object({
  penyedia: z.enum(PENYEDIA_KUNCI_AI),
  modelAnthropic: z
    .string()
    .trim()
    .max(80)
    .refine((v) => MODEL_ANTHROPIC_SAH.has(v), "Model Anthropic tidak dikenal.")
    .optional(),
  modelOpenai: z
    .string()
    .trim()
    .max(80)
    .refine((v) => MODEL_OPENAI_SAH.has(v), "Model OpenAI tidak dikenal.")
    .optional(),
  anthropicKey: z.string().optional(),
  openaiKey: z.string().optional(),
});

export const SkemaHapusKunciAi = z.object({
  target: z.enum(["anthropic", "openai", "semua"]),
});

export interface RingkasanKunciAi {
  penyedia: PenyediaKunciAi;
  modelAnthropic: string;
  modelOpenai: string;
  adaAnthropic: boolean;
  hintAnthropic: string | null;
  adaOpenai: boolean;
  hintOpenai: string | null;
}

export interface KunciAiAktif {
  penyedia: "anthropic" | "openai";
  apiKey: string;
  model: string | null;
}
