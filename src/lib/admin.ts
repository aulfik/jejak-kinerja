import { z } from "zod";

export const METODE_BAYAR = ["transfer", "qris", "ewallet", "tunai", "mayar", "lainnya"] as const;
export type MetodeBayar = (typeof METODE_BAYAR)[number];

export const LABEL_METODE_BAYAR: Record<MetodeBayar, string> = {
  transfer: "Transfer bank",
  qris: "QRIS",
  ewallet: "Dompet digital",
  tunai: "Tunai",
  mayar: "Mayar",
  lainnya: "Lainnya",
};

export const SkemaCatatPembayaran = z.object({
  email: z.string().trim().email("Format email tidak valid.").max(200),
  paket: z.string().trim().min(2, "Nama paket minimal 2 karakter.").max(80),
  kredit: z.coerce.number().int("Kredit harus bilangan bulat.").min(1).max(1_000_000),
  nominal: z.coerce.number().int("Nominal harus bilangan bulat.").min(0).max(100_000_000),
  metode: z.enum(METODE_BAYAR).default("transfer"),
  referensi: z
    .string()
    .trim()
    .max(100)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
});

export const SkemaKoreksiKredit = z.object({
  email: z.string().trim().email("Format email tidak valid.").max(200),
  jumlah: z.coerce
    .number()
    .int("Jumlah kredit harus bilangan bulat.")
    .min(-1_000_000)
    .max(1_000_000)
    .refine((n) => n !== 0, "Jumlah koreksi tidak boleh nol."),
  keterangan: z.string().trim().min(3, "Keterangan minimal 3 karakter.").max(200),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
});

export function bersihkanCariAdmin(s?: string | null): string {
  return (s ?? "").trim().replace(/[\r\n\t]+/g, " ").slice(0, 80);
}

export type RingkasanAdmin = {
  totalPengguna: number;
  penggunaAktif30Hari: number;
  totalPembayaran: number;
  totalPendapatan: number;
  kreditBeredar: number;
  interaksiBulanIni: number;
  tokenMasukBulanIni: number;
  tokenKeluarBulanIni: number;
  pemakaianPerFitur: {
    fitur: string;
    model: string;
    panggilan: number;
    permintaan: number;
    tokenMasuk: number;
    tokenKeluar: number;
    tokenCache: number;
  }[];
};

export type BarisPenggunaAdmin = {
  id: string;
  email: string;
  nama: string | null;
  unitKerja: string | null;
  instansi: string | null;
  saldo: number;
  pernahBeli: boolean;
  totalBayar: number;
  jumlahLog: number;
  createdAt: string;
  lastSignInAt: string | null;
};

export const SkemaKlaimTertunda = z.object({
  id: z.string().uuid("ID pembayaran tertunda tidak valid."),
  email: z.string().trim().email("Format email tujuan tidak valid.").max(200),
});

export type BarisPembayaranTertundaAdmin = {
  id: string;
  penyedia: string;
  referensi: string;
  email: string;
  namaPembeli: string | null;
  paket: string;
  kredit: number;
  nominal: number;
  status: string;
  alasan: string | null;
  createdAt: string;
};

export type BarisPembayaranAdmin = {
  id: string;
  nomor: string;
  email: string;
  nama: string | null;
  paket: string;
  kredit: number;
  nominal: number;
  metode: MetodeBayar | string;
  referensi: string | null;
  dibuatOleh: string;
  createdAt: string;
};
