export const MAKS_BERKAS_CATAT = 3;
export const MAKS_UKURAN_BERKAS_CATAT = 4 * 1024 * 1024; // 4 MB

export type TipeLampiranCatat = "application/pdf" | "image/jpeg" | "image/png" | "image/webp";

/** Mendeteksi tipe PDF atau gambar (JPEG/PNG/WebP) berdasarkan magic bytes isi berkas. */
export function deteksiTipeLampiran(bytes: Uint8Array): TipeLampiranCatat | null {
  if (bytes.length < 4) return null;
  // %PDF
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    return "application/pdf";
  }
  // JPEG FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  // PNG 89 50 4E 47
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return "image/png";
  }
  // RIFF....WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

/** Ringkasan teks nama berkas lampiran untuk disimpan di riwayat chat (tanpa biner). */
export function formatRingkasLampiran(namaList: string[]): string {
  const bersih = namaList.map((n) => n.replace(/\s+/g, " ").trim()).filter(Boolean);
  if (bersih.length === 0) return "";
  return bersih.map((n) => `📎 ${n}`).join(" · ");
}
