/**
 * Pengaturan tema aplikasi ("terang" | "gelap" | "sistem") disimpan di cookie browser.
 * Bawaannya "terang" agar konsisten bagi pengunjung baru; pengguna dapat memilih gelap atau mengikuti sistem.
 */
export const COOKIE_TEMA = "skp_tema";

export const PILIHAN_TEMA = ["terang", "gelap", "sistem"] as const;
export type Tema = (typeof PILIHAN_TEMA)[number];

export const LABEL_TEMA: Record<Tema, string> = {
  terang: "Terang",
  gelap: "Gelap",
  sistem: "Ikuti sistem",
};

export function rapikanTema(nilai?: string | null): Tema {
  if (!nilai) return "terang";
  const v = nilai.trim().toLowerCase();
  return (PILIHAN_TEMA as readonly string[]).includes(v) ? (v as Tema) : "terang";
}

export function temaBerikutnya(t: Tema): Tema {
  const idx = PILIHAN_TEMA.indexOf(t);
  return PILIHAN_TEMA[(idx + 1) % PILIHAN_TEMA.length];
}

export function bacaTemaCookie(cookieStr: string): Tema {
  const m = cookieStr.match(new RegExp(`(?:^|;\\s*)${COOKIE_TEMA}=([^;]+)`));
  return rapikanTema(m?.[1] ? decodeURIComponent(m[1]) : null);
}
