import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { kontenKeOpenAiParts, kontenKeTeks, PdfTidakTerbaca, uraiJson } from "../konversi";

// PDF minimal satu halaman berisi teks pendek (dibuat tangan; offset xref tidak dipakai pdf.js untuk file kecil).
function pdfDenganTeks(teks: string): string {
  const stream = `BT /F1 12 Tf 72 720 Td (${teks}) Tj ET`;
  const pdf = `%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj
4 0 obj << /Length ${stream.length} >> stream
${stream}
endstream endobj
5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj
trailer << /Root 1 0 R >>
%%EOF`;
  return Buffer.from(pdf).toString("base64");
}

describe("uraiJson", () => {
  it("mengurai JSON biasa dan yang berpagar ```json", () => {
    expect(uraiJson('{"a":1}')).toEqual({ a: 1 });
    expect(uraiJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
  });
  it("mengembalikan null untuk teks bukan JSON", () => {
    expect(uraiJson("bukan json")).toBeNull();
    expect(uraiJson(null)).toBeNull();
  });
});

describe("kontenKeTeks", () => {
  it("menggabungkan blok teks", async () => {
    expect(
      await kontenKeTeks([
        { type: "text", text: "satu" },
        { type: "text", text: "dua" },
      ]),
    ).toBe("satu\n\ndua");
  });

  it("menolak PDF tanpa cukup teks (pindaian) dengan pesan yang jelas", async () => {
    await expect(
      kontenKeTeks([
        { type: "document", source: { type: "base64", media_type: "application/pdf", data: pdfDenganTeks("Hal. 1") } },
      ]),
    ).rejects.toBeInstanceOf(PdfTidakTerbaca);
  });

  it("mengekstrak teks PDF Rencana SKP asli bila tersedia", async () => {
    const jalur = process.env.SKP_PDF_TEST_PATH || "";
    if (!jalur) return; // opsional bila jalur dokumen uji lokal disetel
    let data: string;
    try {
      data = readFileSync(jalur).toString("base64");
    } catch {
      return; // file pribadi tidak ada di mesin lain
    }
    const teks = await kontenKeTeks([
      { type: "document", source: { type: "base64", media_type: "application/pdf", data } },
    ]);
    expect(teks).toContain("--- Halaman 1 ---");
    expect(teks).toMatch(/SASARAN KINERJA PEGAWAI/);
  });

  it("mengubah konten bergambar menjadi parts image_url untuk OpenAI/River", async () => {
    const parts = await kontenKeOpenAiParts([
      { type: "text", text: "Foto rapat" },
      { type: "image", source: { type: "base64", media_type: "image/png", data: "AAAA" } },
    ]);
    expect(Array.isArray(parts)).toBe(true);
    expect(parts).toEqual([
      { type: "text", text: "Foto rapat" },
      { type: "image_url", image_url: { url: "data:image/png;base64,AAAA" } },
    ]);

    const teksSaja = await kontenKeOpenAiParts([{ type: "text", text: "Hanya teks" }]);
    expect(teksSaja).toBe("Hanya teks");
  });
});
