// Markdown sederhana untuk artikel bantuan (konten milik repo, bukan masukan pengguna):
// judul ##/###, paragraf, daftar - dan 1., **tebal**, *miring*, `kode`, [tautan](/jalur), > catatan.
// Menghasilkan pohon blok supaya dirender murni sebagai elemen React tanpa injeksi HTML mentah.

export type Inline =
  | { t: "teks"; v: string }
  | { t: "tebal"; v: Inline[] }
  | { t: "miring"; v: Inline[] }
  | { t: "kode"; v: string }
  | { t: "tautan"; href: string; v: Inline[] };

export type Blok =
  | { t: "judul"; level: 2 | 3; id: string; v: Inline[] }
  | { t: "paragraf"; v: Inline[] }
  | { t: "daftar"; urut: boolean; butir: Inline[][] }
  | { t: "catatan"; v: Inline[] }
  | { t: "gambar"; alt: string; src: string; keterangan?: string }
  | { t: "kode"; bahasa?: string; isi: string };

export function slug(teks: string): string {
  return teks
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

export function uraiInline(s: string): Inline[] {
  const hasil: Inline[] = [];
  const pola = /(\*\*([^*]+)\*\*)|(\*([^*]+)\*)|(`([^`]+)`)|(\[([^\]]+)\]\(([^)\s]+)\))/g;
  let akhir = 0;
  for (const m of s.matchAll(pola)) {
    if (m.index! > akhir) hasil.push({ t: "teks", v: s.slice(akhir, m.index) });
    if (m[2] !== undefined) hasil.push({ t: "tebal", v: uraiInline(m[2]) });
    else if (m[4] !== undefined) hasil.push({ t: "miring", v: uraiInline(m[4]) });
    else if (m[6] !== undefined) hasil.push({ t: "kode", v: m[6] });
    else {
      // Hanya jalur internal, https, mailto, dan wa.me; skema lain dibuang (mis. javascript:).
      const href = m[9];
      const aman = /^(\/(?!\/)|#|https:\/\/|mailto:)/.test(href);
      hasil.push(aman ? { t: "tautan", href, v: uraiInline(m[8]) } : { t: "teks", v: m[8] });
    }
    akhir = m.index! + m[0].length;
  }
  if (akhir < s.length) hasil.push({ t: "teks", v: s.slice(akhir) });
  return hasil;
}

export function uraiMarkdown(md: string): Blok[] {
  const blok: Blok[] = [];
  const baris = md.replace(/\r\n/g, "\n").split("\n");
  let para: string[] = [];
  let daftar: { urut: boolean; butir: string[] } | null = null;
  let kode: { bahasa?: string; baris: string[] } | null = null;
  const tutup = () => {
    if (para.length) blok.push({ t: "paragraf", v: uraiInline(para.join(" ")) });
    para = [];
    if (daftar) blok.push({ t: "daftar", urut: daftar.urut, butir: daftar.butir.map(uraiInline) });
    daftar = null;
  };
  for (const b of baris) {
    const t = b.trim();
    if (kode) {
      if (/^```\s*$/.test(t)) {
        blok.push({ t: "kode", ...(kode.bahasa ? { bahasa: kode.bahasa } : {}), isi: kode.baris.join("\n") });
        kode = null;
      } else {
        kode.baris.push(b);
      }
      continue;
    }
    const pagar = /^```([a-z0-9_-]*)\s*$/i.exec(t);
    if (pagar) {
      tutup();
      kode = { bahasa: pagar[1] ? pagar[1].toLowerCase() : undefined, baris: [] };
      continue;
    }
    const imgMatch = /^!\[([^\]]*)\]\((\/bantuan\/[a-z0-9._/-]+\.(?:png|webp|jpg|jpeg))(?:\s+"([^"]*)")?\)$/i.exec(t);
    const img = imgMatch && !imgMatch[2].includes("..") ? imgMatch : null;
    const j = /^(#{2,3})\s+(.*)$/.exec(b);
    const butir = /^\s*(?:([-*])|(\d+)\.)\s+(.*)$/.exec(b);
    if (img) {
      tutup();
      const ket = img[3]?.trim();
      blok.push({
        t: "gambar",
        alt: img[1].trim(),
        src: img[2],
        ...(ket ? { keterangan: ket } : {}),
      });
    } else if (j) {
      tutup();
      blok.push({ t: "judul", level: j[1].length as 2 | 3, id: slug(j[2]), v: uraiInline(j[2]) });
    } else if (butir) {
      if (para.length) {
        blok.push({ t: "paragraf", v: uraiInline(para.join(" ")) });
        para = [];
      }
      const urut = !!butir[2];
      if (!daftar || daftar.urut !== urut) {
        if (daftar) blok.push({ t: "daftar", urut: daftar.urut, butir: daftar.butir.map(uraiInline) });
        daftar = { urut, butir: [] };
      }
      daftar.butir.push(butir[3]);
    } else if (/^>\s?/.test(b)) {
      tutup();
      blok.push({ t: "catatan", v: uraiInline(b.replace(/^>\s?/, "")) });
    } else if (!b.trim()) {
      tutup();
    } else if (daftar && /^\s{2,}\S/.test(b)) {
      daftar.butir[daftar.butir.length - 1] += ` ${b.trim()}`;
    } else {
      if (daftar) {
        blok.push({ t: "daftar", urut: daftar.urut, butir: daftar.butir.map(uraiInline) });
        daftar = null;
      }
      para.push(b.trim());
    }
  }
  if (kode) {
    blok.push({ t: "kode", ...(kode.bahasa ? { bahasa: kode.bahasa } : {}), isi: kode.baris.join("\n") });
    kode = null;
  }
  tutup();
  return blok;
}

/** Teks polos untuk pencarian. */
export function teksPolos(md: string): string {
  return md
    .replace(/```[a-z0-9_-]*/gi, "")
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/[#>*`]/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}
