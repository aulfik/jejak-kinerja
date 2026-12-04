import { extractText, getDocumentProxy } from "unpdf";

export type MediaGambar = "image/jpeg" | "image/png" | "image/webp" | "image/gif";

// Blok konten yang dipakai fitur AI (bentuk Anthropic). Untuk penyedia lain diubah ke teks atau parts OpenAI.
export type BlokKonten =
  | { type: "text"; text: string }
  | { type: "document"; source: { type: "base64"; media_type: "application/pdf"; data: string } }
  | { type: "image"; source: { type: "base64"; media_type: MediaGambar; data: string } };

export type BagianKontenOpenAi =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export type OpsiTeksPdf = {
  minKarakter?: number;
  pesanGagal?: string;
  maksHalaman?: number;
  maksKarakter?: number;
  maksByte?: number;
};

export class PdfTidakTerbaca extends Error {}

const MAKS_HALAMAN_PDF_BAWAAN = 80;
const MAKS_KARAKTER_PDF_BAWAAN = 120_000;
const MAKS_BYTE_PDF_BAWAAN = 5 * 1024 * 1024;

/** Teks per halaman dari PDF base64, diberi penanda halaman supaya footer "Hal. n" tetap bermakna. */
export async function teksPdf(base64: string, opsi?: OpsiTeksPdf): Promise<string> {
  const buf = Buffer.from(base64, "base64");
  const maksByte = opsi?.maksByte ?? MAKS_BYTE_PDF_BAWAAN;
  if (buf.byteLength > maksByte) {
    throw new PdfTidakTerbaca("Ukuran PDF melebihi batas maksimal yang diizinkan.");
  }

  const maksHalaman = opsi?.maksHalaman ?? MAKS_HALAMAN_PDF_BAWAAN;
  const maksKarakter = opsi?.maksKarakter ?? MAKS_KARAKTER_PDF_BAWAAN;
  const pdf = await getDocumentProxy(new Uint8Array(buf));
  try {
    if (pdf.numPages > maksHalaman) {
      throw new PdfTidakTerbaca(
        `PDF memiliki ${pdf.numPages} halaman (maksimal ${maksHalaman} halaman). Pecah dokumen menjadi bagian yang lebih kecil.`,
      );
    }
    const { text } = await extractText(pdf, { mergePages: false });
    const isi = text.map((t, i) => `--- Halaman ${i + 1} ---\n${t.trim()}`).join("\n\n");
    if (isi.length > maksKarakter) {
      throw new PdfTidakTerbaca(
        `Teks PDF terlalu panjang (melebihi ${maksKarakter.toLocaleString("id-ID")} karakter). Pecah dokumen atau salin bagian utamanya.`,
      );
    }
    const minKarakter = opsi?.minKarakter ?? 200;
    // PDF hasil pindaian tidak punya lapisan teks.
    if (text.join("").replace(/\s/g, "").length < minKarakter) {
      throw new PdfTidakTerbaca(
        opsi?.pesanGagal ??
          "PDF ini sepertinya hasil pindaian (gambar), sehingga teksnya tidak terbaca. Salin teks Rencana SKP dari e-SKP lalu gunakan pilihan “Tempel teks”.",
      );
    }
    return isi;
  } finally {
    const pdfTutup = pdf as unknown as { destroy?: () => Promise<void>; cleanup?: () => Promise<void> };
    await (pdfTutup.destroy?.() ?? pdfTutup.cleanup?.())?.catch(() => null);
  }
}

/** Gabungkan blok konten menjadi satu teks; dokumen PDF diekstrak teksnya. */
export async function kontenKeTeks(konten: BlokKonten[], opsiPdf?: OpsiTeksPdf): Promise<string> {
  const bagian: string[] = [];
  for (const b of konten) {
    if (b.type === "text") bagian.push(b.text);
    else if (b.type === "document") bagian.push(`<dokumen_pdf>\n${await teksPdf(b.source.data, opsiPdf)}\n</dokumen_pdf>`);
    else bagian.push(`[Lampiran gambar ${b.source.media_type}]`);
  }
  return bagian.join("\n\n");
}

/** Ubah BlokKonten menjadi payload pesan OpenAI/River (string biasa bila tanpa gambar, array multimodal bila ada gambar). */
export async function kontenKeOpenAiParts(
  konten: BlokKonten[],
  opsiPdf?: OpsiTeksPdf,
): Promise<string | BagianKontenOpenAi[]> {
  if (!konten.some((b) => b.type === "image")) {
    return kontenKeTeks(konten, opsiPdf);
  }
  const parts: BagianKontenOpenAi[] = [];
  for (const b of konten) {
    if (b.type === "text") {
      parts.push({ type: "text", text: b.text });
    } else if (b.type === "document") {
      parts.push({ type: "text", text: `<dokumen_pdf>\n${await teksPdf(b.source.data, opsiPdf)}\n</dokumen_pdf>` });
    } else {
      parts.push({
        type: "image_url",
        image_url: { url: `data:${b.source.media_type};base64,${b.source.data}` },
      });
    }
  }
  return parts;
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
