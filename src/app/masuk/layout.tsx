import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Masuk · Jejak Kinerja",
  description: "Masuk atau daftar ke Jejak Kinerja menggunakan akun Google atau kode OTP email.",
  robots: { index: false, follow: false },
};

export default function MasukLayout({ children }: { children: React.ReactNode }) {
  return children;
}
