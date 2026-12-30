export const KATEGORI = ["jejak-kinerja", "simer", "dosen", "pengumuman"] as const;
export type Kategori = (typeof KATEGORI)[number];

export const LABEL_KATEGORI: Record<Kategori, string> = {
  "jejak-kinerja": "Jejak Kinerja",
  simer: "Si Mer",
  dosen: "Dosen",
  pengumuman: "Pengumuman",
};

export const WARNA_KATEGORI: Record<Kategori, string> = {
  "jejak-kinerja": "#1f74c9",
  simer: "#2c7a7b",
  dosen: "#975a16",
  pengumuman: "#c53030",
};

export const PENULIS_BAWAAN: Record<Kategori, string> = {
  "jejak-kinerja": "Tim Jejak Kinerja",
  simer: "Si Mer",
  dosen: "Si Mer",
  pengumuman: "Si Mer",
};

export const KANAL = ["langsung", "jejak-kinerja", "instagram", "telegram", "youtube"] as const;
export type Kanal = (typeof KANAL)[number];

export const POLA_TANGGAL = /^\d{4}-\d{2}-\d{2}$/;
