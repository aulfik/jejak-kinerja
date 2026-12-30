import rss from "@astrojs/rss";
import { getCollection } from "astro:content";

export async function GET(context: { site: URL }) {
  const semua = (await getCollection("artikel", ({ data }) => !data.draf)).sort((a, b) =>
    b.data.tanggal.localeCompare(a.data.tanggal),
  );
  return rss({
    title: "Blog Jejak Kinerja",
    description: "Artikel panduan SKP, e-Kinerja, dan informasi akademik Si Mer.",
    site: context.site,
    items: semua.map((a) => ({
      title: a.data.judul,
      pubDate: new Date(`${a.data.tanggal}T00:00:00+07:00`),
      description: a.data.ringkasan,
      link: `/artikel/${a.id}/`,
      categories: [a.data.kategori, ...a.data.tag],
    })),
    customData: "<language>id-ID</language>",
  });
}
