import { extractText, getDocumentProxy } from "unpdf";

// Blok konten yang dipakai fitur AI (bentuk Anthropic). Untuk penyedia lain diubah ke teks.
export type BlokKonten =
  | { type: "text"; text: string }
  | { type: "document"; source: { type: "base64"; media_type: "application/pdf"; data: string } };

export class PdfTidakTerbaca extends Error {}

/** Teks per halaman dari PDF base64, diberi penanda halaman supaya footer "Hal. n" tetap bermakna. */
export async function teksPdf(base64: string): Promise<string> {
  const pdf = await getDocumentProxy(new Uint8Array(Buffer.from(base64, "base64")));
  const { text } = await extractText(pdf, { mergePages: false });
  const isi = text.map((t, i) => `--- Halaman ${i + 1} ---\n${t.trim()}`).join("\n\n");
  // PDF hasil pindaian tidak punya lapisan teks.
  if (text.join("").replace(/\s/g, "").length < 200) {
    throw new PdfTidakTerbaca(
      "PDF ini sepertinya hasil pindaian (gambar), sehingga teksnya tidak terbaca. Salin teks Rencana SKP dari e-SKP lalu gunakan pilihan “Tempel teks”.",
    );
  }
  return isi;
}

/** Gabungkan blok konten menjadi satu teks; dokumen PDF diekstrak teksnya. */
export async function kontenKeTeks(konten: BlokKonten[]): Promise<string> {
  const bagian: string[] = [];
  for (const b of konten) {
    if (b.type === "text") bagian.push(b.text);
    else bagian.push(`<dokumen_pdf>\n${await teksPdf(b.source.data)}\n</dokumen_pdf>`);
  }
  return bagian.join("\n\n");
}

/** Urai JSON dari jawaban model; buang pagar ```json bila ada. Null bila bukan JSON. */
export function uraiJson(teks: string | null | undefined): unknown {
  if (!teks) return null;
  const bersih = teks
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  try {
    return JSON.parse(bersih);
  } catch {
    return null;
  }
}
