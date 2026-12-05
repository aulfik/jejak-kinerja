export type KategoriBantuan = "mulai" | "log" | "ekstensi" | "akun";

export const KATEGORI_BANTUAN: readonly { id: "semua" | KategoriBantuan; label: string }[] = [
  { id: "semua", label: "Semua" },
  { id: "mulai", label: "Mulai & SKP" },
  { id: "log", label: "Log & Realisasi" },
  { id: "ekstensi", label: "Ekstensi & Integrasi" },
  { id: "akun", label: "Akun & Panduan" },
];
