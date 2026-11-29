/** Konfigurasi tautan media sosial dan repositori publik (dikendalikan lewat env agar aman untuk self-host). */

export type IdSosial = "github" | "instagram" | "facebook" | "youtube" | "x" | "linkedin" | "tiktok";

export interface TautanSosialItem {
  id: IdSosial;
  nama: string;
  keterangan: string;
  url: string;
}

export const URL_GITHUB_BAWAAN = "https://github.com/aulfik/jejak-kinerja";

interface SpesifikasiSosial {
  id: IdSosial;
  nama: string;
  keterangan: string;
  bawaan?: string;
}

const SPESIFIKASI: readonly SpesifikasiSosial[] = [
  { id: "github", nama: "GitHub", keterangan: "Kode sumber, rilis & pelaporan isu", bawaan: URL_GITHUB_BAWAAN },
  { id: "instagram", nama: "Instagram", keterangan: "Tip singkat & pembaruan fitur" },
  { id: "facebook", nama: "Facebook", keterangan: "Komunitas & diskusi pengguna" },
  { id: "youtube", nama: "YouTube", keterangan: "Panduan video langkah demi langkah" },
  { id: "x", nama: "X", keterangan: "Catatan rilis & pengumuman" },
  { id: "linkedin", nama: "LinkedIn", keterangan: "Profil proyek & jejaring akademisi" },
  { id: "tiktok", nama: "TikTok", keterangan: "Video singkat cara penggunaan" },
];

/** Normalisasi URL publik http/https; kembalikan null bila kosong, tidak valid, atau dinonaktifkan ("off"/"-"). */
export function bersihkanUrlSosial(nilai?: string | null, bawaan?: string): string | null {
  const mentah = nilai?.trim() ?? "";
  if (!mentah) return bawaan ?? null;
  if (mentah === "-" || mentah.toLowerCase() === "off") return null;
  try {
    const u = new URL(mentah);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    return u.toString().replace(/\/+$/, "");
  } catch {
    return null;
  }
}

/** Baca daftar tautan media sosial & GitHub yang aktif dari environment variables. */
export function bacaTautanSosial(): TautanSosialItem[] {
  const nilaiEnv: Record<IdSosial, string | undefined> = {
    github: process.env.NEXT_PUBLIC_URL_GITHUB,
    instagram: process.env.NEXT_PUBLIC_URL_INSTAGRAM,
    facebook: process.env.NEXT_PUBLIC_URL_FACEBOOK,
    youtube: process.env.NEXT_PUBLIC_URL_YOUTUBE,
    x: process.env.NEXT_PUBLIC_URL_X,
    linkedin: process.env.NEXT_PUBLIC_URL_LINKEDIN,
    tiktok: process.env.NEXT_PUBLIC_URL_TIKTOK,
  };

  const hasil: TautanSosialItem[] = [];
  for (const s of SPESIFIKASI) {
    const url = bersihkanUrlSosial(nilaiEnv[s.id], s.bawaan);
    if (url) hasil.push({ id: s.id, nama: s.nama, keterangan: s.keterangan, url });
  }
  return hasil;
}

/** Tautan cepat untuk membuka halaman pelaporan issue di GitHub bila repositori GitHub aktif. */
export function tautanGithubIsu(items: readonly TautanSosialItem[]): string | null {
  const gh = items.find((i) => i.id === "github");
  if (!gh) return null;
  return `${gh.url}/issues`;
}
