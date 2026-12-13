/** Utilitas tautan kontak admin CS (Telegram dan WhatsApp Bisnis). */

export function bersihkanNomorWa(nomor?: string | null): string | null {
  if (!nomor) return null;
  const digit = nomor.replace(/\D/g, "");
  return digit.length >= 8 ? digit : null;
}

export function bersihkanHandleTelegram(handle?: string | null): string | null {
  if (!handle) return null;
  const bersih =
    handle
      .trim()
      .replace(/^https?:\/\/(?:t|telegram)\.me\//i, "")
      .replace(/^@+/, "")
      .split(/[/?#]/)[0]
      ?.trim() ?? "";
  return /^[A-Za-z0-9_]{3,64}$/.test(bersih) ? bersih : null;
}

export function tautanWa(nomor?: string | null, pesan?: string): string | null {
  const bersih = bersihkanNomorWa(nomor);
  if (!bersih) return null;
  const q = pesan ? `?text=${encodeURIComponent(pesan)}` : "";
  return `https://wa.me/${bersih}${q}`;
}

export function tautanTelegram(handle?: string | null, pesan?: string): string | null {
  const bersih = bersihkanHandleTelegram(handle);
  if (!bersih) return null;
  const q = pesan ? `?text=${encodeURIComponent(pesan)}` : "";
  return `https://t.me/${bersih}${q}`;
}

export const EMAIL_KONTAK_BAWAAN = "halo@jejakkinerja.id";

export function bersihkanEmailKontak(email?: string | null): string | null {
  const bersih = email?.trim() ?? "";
  if (!bersih || bersih === "-" || bersih.toLowerCase() === "off") return null;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(bersih) ? bersih : null;
}

export function bacaEmailKontak(): string | null {
  const mentah = process.env.NEXT_PUBLIC_EMAIL_KONTAK;
  if (mentah === undefined || mentah.trim() === "") {
    return EMAIL_KONTAK_BAWAAN;
  }
  return bersihkanEmailKontak(mentah);
}

export function tautanEmail(email?: string | null, subjek?: string, isi?: string): string | null {
  const bersih = bersihkanEmailKontak(email);
  if (!bersih) return null;
  const params: string[] = [];
  if (subjek?.trim()) params.push(`subject=${encodeURIComponent(subjek.trim())}`);
  if (isi?.trim()) params.push(`body=${encodeURIComponent(isi.trim())}`);
  return params.length > 0 ? `mailto:${bersih}?${params.join("&")}` : `mailto:${bersih}`;
}

/** Tautan email resmi untuk pemesanan atau konfirmasi paket kredit. */
export function tautanBeliEmail(email?: string | null, paket?: string): string | null {
  const subjek = "Pembelian Paket Kredit Jejak Kinerja";
  const isi = paket
    ? `Halo Pengelola Jejak Kinerja, saya ingin membeli ${paket}.`
    : "Halo Pengelola Jejak Kinerja, saya ingin membeli paket kredit.";
  return tautanEmail(email, subjek, isi);
}

/** Susun daftar label kanal dukungan yang benar-benar aktif untuk tampilan halaman publik. */
export function daftarLabelKanalAktif(kanal: {
  telegram?: string | null;
  wa?: string | null;
  email?: string | null;
}): string[] {
  const daftar: string[] = [];
  if (bersihkanHandleTelegram(kanal.telegram)) daftar.push("CS Telegram");
  if (bersihkanNomorWa(kanal.wa)) daftar.push("WhatsApp Bisnis");
  const emailSah = bersihkanEmailKontak(kanal.email);
  if (emailSah) daftar.push(`email resmi (${emailSah})`);
  return daftar;
}

export function bacaKontakAdmin(): { telegram: string | null; wa: string | null } {
  return {
    telegram: bersihkanHandleTelegram(process.env.NEXT_PUBLIC_TELEGRAM_ADMIN ?? null),
    wa: bersihkanNomorWa(process.env.NEXT_PUBLIC_WA_ADMIN ?? null),
  };
}

/**
 * Tentukan daftar tombol CTA kontak untuk hero landing page.
 * Jika Telegram dan WhatsApp keduanya tidak tersedia, kembalikan fallback ke /kontak.
 */
export type TombolKontak = {
  label: string;
  href: string;
  eksternal: boolean;
  ikon: "telegram" | "wa" | "kontak";
};

export function buatTombolKontakHero(opts: {
  linkTelegram: string | null;
  linkWa: string | null;
}): TombolKontak[] {
  const { linkTelegram, linkWa } = opts;
  const tombol: TombolKontak[] = [];

  if (linkTelegram) {
    tombol.push({ label: "CS Telegram", href: linkTelegram, eksternal: true, ikon: "telegram" });
  }
  if (linkWa) {
    tombol.push({ label: "CS WhatsApp Bisnis", href: linkWa, eksternal: true, ikon: "wa" });
  }

  // Fallback: jika tidak ada kanal langsung, tampilkan tombol ke halaman Kontak
  if (tombol.length === 0) {
    tombol.push({ label: "Hubungi kami", href: "/kontak", eksternal: false, ikon: "kontak" });
  }

  return tombol;
}
