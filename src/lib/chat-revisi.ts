import { z } from "zod";
import { amanXml } from "@/lib/privasi";

// Riwayat percakapan chat perbaikan yang dikirim klien. Dibatasi supaya masukan model tetap ringkas.
export const SkemaRiwayat = z
  .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4000) }))
  .max(10)
  .default([]);

export type PesanRiwayat = z.infer<typeof SkemaRiwayat>[number];

export function riwayatKeTeks(riwayat: PesanRiwayat[]): string {
  return riwayat.map((m) => `${m.role === "user" ? "Pengguna" : "Asisten"}: ${amanXml(m.content)}`).join("\n");
}
