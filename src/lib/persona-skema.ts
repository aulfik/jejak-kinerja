import { z } from "zod";
import { BAHASA, BATAS_INSTRUKSI, NADA, PANJANG, SAPAAN, type IsianPersona } from "@/lib/persona";

const kunci = <T extends Record<string, string>>(o: T) =>
  Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

/** Isian persona; setiap field boleh kosong (null) = ikut bawaan. */
export const SkemaPersona = z.object({
  namaAsisten: z.string().trim().max(30).nullable().default(null),
  sapaan: z.enum(kunci(SAPAAN)).nullable().default(null),
  namaSapaan: z.string().trim().max(40).nullable().default(null),
  nada: z.enum(kunci(NADA)).nullable().default(null),
  panjang: z.enum(kunci(PANJANG)).nullable().default(null),
  bahasa: z.enum(kunci(BAHASA)).nullable().default(null),
  instruksi: z.string().trim().max(BATAS_INSTRUKSI).nullable().default(null),
});

/** Baca jsonb dari database dengan aman: field rusak diabaikan, bukan menggagalkan chat. */
export function bacaIsian(nilai: unknown): IsianPersona {
  const kosong = SkemaPersona.parse({});
  if (!nilai || typeof nilai !== "object") return kosong;
  const hasil = { ...kosong };
  for (const k of Object.keys(kosong) as (keyof IsianPersona)[]) {
    const satu = SkemaPersona.shape[k].safeParse((nilai as Record<string, unknown>)[k] ?? null);
    if (satu.success) (hasil as Record<string, unknown>)[k] = satu.data || null;
  }
  return hasil;
}
