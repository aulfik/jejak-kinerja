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

const KATA_KUNCI_SENSITIF_LAMPIRAN: { token: string; label: string }[] = [
  { token: "e ktp", label: "e-ktp" },
  { token: "ektp", label: "ektp" },
  { token: "ktp", label: "ktp" },
  { token: "nik", label: "nik" },
  { token: "kartu keluarga", label: "kartu keluarga" },
  { token: "kk", label: "kk" },
  { token: "npwp", label: "npwp" },
  { token: "paspor", label: "paspor" },
  { token: "passport", label: "passport" },
  { token: "sim", label: "sim" },
  { token: "slip gaji", label: "slip gaji" },
  { token: "rekening", label: "rekening" },
  { token: "buku tabungan", label: "buku tabungan" },
  { token: "password", label: "password" },
  { token: "sandi", label: "sandi" },
  { token: "otp", label: "otp" },
  { token: "rahasia", label: "rahasia" },
  { token: "secret", label: "secret" },
  { token: "credential", label: "credential" },
  { token: "pin", label: "pin" },
];

/** Mendeteksi kata kunci sensitif pada nama berkas lampiran (mis. KTP, slip gaji, OTP). */
export function periksaNamaLampiranSensitif(namaBerkas: string): string[] {
  const normal = ` ${namaBerkas.toLowerCase().replace(/[_\-./\\]+/g, " ").replace(/\s+/g, " ").trim()} `;
  if (normal.trim() === "") return [];
  const cocok: string[] = [];
  for (const item of KATA_KUNCI_SENSITIF_LAMPIRAN) {
    if (normal.includes(` ${item.token} `)) {
      cocok.push(item.label);
    }
  }
  return [...new Set(cocok)];
}

export interface PeringatanLampiran {
  tingkat: "tinggi" | "info";
  pesan: string;
}

/** Mengevaluasi risiko privasi pada daftar lampiran sebelum dikirim ke server/AI. */
export function evaluasiRisikoLampiran(
  daftar: { nama: string; adalahGambar: boolean }[],
): PeringatanLampiran[] {
  if (daftar.length === 0) return [];
  const hasil: PeringatanLampiran[] = [];
  const namaSensitif = daftar
    .filter((item) => periksaNamaLampiranSensitif(item.nama).length > 0)
    .map((item) => item.nama);

  if (namaSensitif.length > 0) {
    hasil.push({
      tingkat: "tinggi",
      pesan: `Nama berkas tampak sensitif (${namaSensitif.join(", ")}). Pastikan tidak memuat NIK, kata sandi, OTP, atau data pribadi yang tidak dibutuhkan untuk log SKP.`,
    });
  }

  if (daftar.some((item) => item.adalahGambar)) {
    hasil.push({
      tingkat: "info",
      pesan:
        "Penyamaran otomatis hanya memindai teks dan PDF. Pastikan foto atau tangkapan layar tidak menampilkan NIK, NIP, nomor HP, kata sandi, atau kode OTP.",
    });
  }

  return hasil;
}
