import { z } from "zod";
import { bacaTanggal } from "@/lib/kalender";

/** Tanggal ISO ketat (`YYYY-MM-DD`, tanpa spasi tepi) yang wajib valid di kalender nyata. */
export const SkemaTanggalIso = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD.")
  .refine((nilai) => bacaTanggal(nilai) === nilai, "Tanggal kalender tidak valid.");

/** UUID standar untuk validasi parameter rute dan relasi. */
export const SkemaUuid = z.string().uuid("ID tidak valid.");
