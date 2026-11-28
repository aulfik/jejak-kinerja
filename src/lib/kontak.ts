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

export function bacaKontakAdmin(): { telegram: string | null; wa: string | null } {
  return {
    telegram: bersihkanHandleTelegram(process.env.NEXT_PUBLIC_TELEGRAM_ADMIN ?? null),
    wa: bersihkanNomorWa(process.env.NEXT_PUBLIC_WA_ADMIN ?? null),
  };
}
