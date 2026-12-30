import { defineCollection } from "astro:content";
import { z } from "astro/zod";
import { glob } from "astro/loaders";
import { KANAL, KATEGORI, POLA_TANGGAL } from "./konstanta";

const artikel = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./konten/artikel" }),
  schema: z.object({
    judul: z.string().min(5).max(90),
    ringkasan: z.string().min(20).max(160),
    tanggal: z.string().regex(POLA_TANGGAL),
    diperbarui: z.string().regex(POLA_TANGGAL).optional(),
    kategori: z.enum(KATEGORI),
    tag: z.array(z.string()).default([]),
    penulis: z.string().default("Si Mer"),
    sumber: z
      .object({
        kanal: z.enum(KANAL),
        url: z.url(),
        akun: z.string().optional(),
        label: z.string().optional(),
      })
      .optional(),
    gambar: z.string().optional(),
    unggulan: z.boolean().default(false),
    draf: z.boolean().default(false),
  }),
});

export const collections = { artikel };
