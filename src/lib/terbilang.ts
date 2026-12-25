// Angka ke kata bahasa Indonesia untuk kuitansi ("seratus sembilan puluh sembilan ribu rupiah").

const SATUAN = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"];

function kata(n: number): string {
  if (n < 12) return SATUAN[n];
  if (n < 20) return `${kata(n - 10)} belas`;
  if (n < 100) return `${kata(Math.floor(n / 10))} puluh ${kata(n % 10)}`;
  if (n < 200) return `seratus ${kata(n - 100)}`;
  if (n < 1000) return `${kata(Math.floor(n / 100))} ratus ${kata(n % 100)}`;
  if (n < 2000) return `seribu ${kata(n - 1000)}`;
  if (n < 1_000_000) return `${kata(Math.floor(n / 1000))} ribu ${kata(n % 1000)}`;
  if (n < 1_000_000_000) return `${kata(Math.floor(n / 1_000_000))} juta ${kata(n % 1_000_000)}`;
  return `${kata(Math.floor(n / 1_000_000_000))} miliar ${kata(n % 1_000_000_000)}`;
}

export function terbilang(n: number): string {
  if (!Number.isFinite(n)) return "nol";
  const bulat = Math.floor(Math.abs(n));
  if (bulat === 0) return "nol";
  return kata(bulat).replace(/\s+/g, " ").trim();
}

export function terbilangRupiah(n: number): string {
  const t = terbilang(n);
  return `${t.charAt(0).toUpperCase()}${t.slice(1)} rupiah`;
}
