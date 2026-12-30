import "server-only";
import { z } from "zod";
import { BATAS_KARAKTER_PORTAL_BKN } from "@/lib/portal";
import { systemSkill } from "./skill";

export const SkemaButirRencanaAksi = z.object({
  indikatorKunci: z
    .string()
    .describe("Kunci indikator IKI yang terkait; kosong bila RHK tidak memiliki kunci indikator"),
  deskripsi: z
    .string()
    .describe("Satu baris ringkas berbasis kata kerja hasil, maksimal 255 karakter"),
  target: z
    .string()
    .describe("Target periode (angka + satuan selaras IKI) maksimal 255 karakter; boleh kosong bila kualitatif"),
});

export const SkemaDrafRencanaAksi = z.object({
  rhkCode: z.string(),
  butir: z.array(SkemaButirRencanaAksi),
  peringatan: z.array(z.string()).describe("Catatan singkat bagi pengguna, tanpa simbol ⚠"),
});

export type ButirRencanaAksi = z.infer<typeof SkemaButirRencanaAksi>;
export type DrafRencanaAksi = z.infer<typeof SkemaDrafRencanaAksi>;

export const SYSTEM_RENCANA_AKSI = systemSkill("rencana-aksi");

/** Pemeriksaan kelengkapan pasca-AI untuk draf rencana aksi e-Kinerja BKN. */
export function periksaDrafRencanaAksi(
  draf: DrafRencanaAksi,
  opsi: { rhkCode: string },
): string | null {
  if (!draf.butir.length) {
    return `belum ada butir rencana aksi untuk RHK ${opsi.rhkCode}; susun minimal 1 butir yang sesuai SKP.`;
  }
  const masalah: string[] = [];
  draf.butir.forEach((b, idx) => {
    const no = idx + 1;
    const desk = b.deskripsi.trim();
    const tgt = b.target.trim();
    if (!desk) masalah.push(`butir ${no} deskripsi kosong`);
    if (desk.length > BATAS_KARAKTER_PORTAL_BKN.rencanaAksi) {
      masalah.push(`butir ${no} deskripsi ${desk.length} karakter (maks ${BATAS_KARAKTER_PORTAL_BKN.rencanaAksi})`);
    }
    if (tgt.length > BATAS_KARAKTER_PORTAL_BKN.targetRencanaAksi) {
      masalah.push(`butir ${no} target ${tgt.length} karakter (maks ${BATAS_KARAKTER_PORTAL_BKN.targetRencanaAksi})`);
    }
  });
  return masalah.length ? `${masalah.join("; ")}. Perbaiki sesuai batas karakter.` : null;
}
