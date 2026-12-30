import type { APIRoute } from "astro";
import { getCollection } from "astro:content";

export const GET: APIRoute = async ({ site }) => {
  const semua = (await getCollection("artikel", ({ data }) => !data.draf)).sort((a, b) =>
    b.data.tanggal.localeCompare(a.data.tanggal),
  );
  const baris = semua.map(
    (a) => `- [${a.data.judul}](${new URL(`/artikel/${a.id}/`, site)}) — ${a.data.ringkasan}`,
  );
  const isi = [
    "# Blog Jejak Kinerja",
    "",
    "> Artikel pendukung Jejak Kinerja (https://jejakkinerja.id) dan konten Si Mer (@simer_id) dari Instagram, Telegram, dan YouTube.",
    "",
    "## Artikel",
    "",
    ...baris,
    "",
  ].join("\n");
  return new Response(isi, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
