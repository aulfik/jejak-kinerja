import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

/**
 * Perekam panggilan AI untuk uji manual di lokal. Aktif hanya bila AI_JEJAK=1 dan bukan di Vercel.
 * Setiap panggilan model menjadi satu baris JSON di `jejak-ai/panggilan/<tanggal>.jsonl`; system prompt
 * disimpan sekali per versi di `jejak-ai/prompt/<hash>.txt`. Isinya data pribadi (NIP, nama, cerita
 * kegiatan), jadi folder ini diabaikan git dan tidak boleh ikut ke produksi.
 * Dibaca oleh `npm run pantau`.
 */
export type RekamanAI = {
  id: string;
  waktu: string;
  sumber: "aplikasi" | "ulang";
  ulangDari: string | null;
  permintaanId: string;
  userId: string | null;
  fitur: string;
  periode: string | null;
  penyedia: string;
  model: string | null;
  effort: string | null;
  maxTokens: number | null;
  percobaan: number;
  alasanUlang: string | null;
  promptHash: string;
  /** Skill yang dipakai (nama@versi), bila system prompt berasal dari prompts/skills. */
  skill: string | null;
  masukan: string | null;
  keluaranMentah: string | null;
  penalaran: string | null;
  finishReason: string | null;
  hasil: unknown;
  galat: string | null;
  galatSkema: unknown[] | null;
  masalahPeriksa: string | null;
  token: { input: number; output: number; cache: number };
  durasiMs: number;
};

export function jejakAktif(): boolean {
  return process.env.AI_JEJAK === "1" && !process.env.VERCEL && process.env.NODE_ENV !== "production";
}

function folder(): string {
  return process.env.AI_JEJAK_DIR ?? path.join(process.cwd(), "jejak-ai");
}

export function hashPrompt(system: string): string {
  return createHash("sha256").update(system).digest("hex").slice(0, 12);
}

export function rekamanBaru(awal: {
  permintaanId: string;
  userId: string | null;
  fitur: string;
  periode: string | null;
  penyedia: string;
  system: string;
  percobaan: number;
  alasanUlang: string | null;
  ulangDari: string | null;
  skill?: string | null;
}): RekamanAI & { system: string } {
  return {
    id: randomUUID(),
    waktu: new Date().toISOString(),
    sumber: awal.ulangDari ? "ulang" : "aplikasi",
    ulangDari: awal.ulangDari,
    permintaanId: awal.permintaanId,
    userId: awal.userId,
    fitur: awal.fitur,
    periode: awal.periode,
    penyedia: awal.penyedia,
    model: null,
    effort: null,
    maxTokens: null,
    percobaan: awal.percobaan,
    alasanUlang: awal.alasanUlang,
    promptHash: hashPrompt(awal.system),
    skill: awal.skill ?? null,
    system: awal.system,
    masukan: null,
    keluaranMentah: null,
    penalaran: null,
    finishReason: null,
    hasil: null,
    galat: null,
    galatSkema: null,
    masalahPeriksa: null,
    token: { input: 0, output: 0, cache: 0 },
    durasiMs: 0,
  };
}

/** Tulis satu rekaman. Kegagalan menulis tidak boleh mengganggu alur aplikasi. */
export function simpanRekaman(r: RekamanAI & { system: string }): void {
  if (!jejakAktif()) return;
  try {
    const dir = folder();
    const dirPrompt = path.join(dir, "prompt");
    const dirPanggilan = path.join(dir, "panggilan");
    mkdirSync(dirPrompt, { recursive: true });
    mkdirSync(dirPanggilan, { recursive: true });

    const berkasPrompt = path.join(dirPrompt, `${r.promptHash}.txt`);
    if (!existsSync(berkasPrompt)) writeFileSync(berkasPrompt, r.system);

    const { system: _system, ...baris } = r;
    void _system;
    const tanggal = r.waktu.slice(0, 10);
    appendFileSync(path.join(dirPanggilan, `${tanggal}.jsonl`), JSON.stringify(baris) + "\n");
  } catch (e) {
    console.error("Gagal menulis jejak AI:", e instanceof Error ? e.message : e);
  }
}
