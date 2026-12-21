import type { Metadata } from "next";
import { DemoProvider } from "@/components/demo/demo-provider";
import { DemoShell } from "@/components/demo/demo-shell";
import { PelacakDemo } from "@/components/demo/pelacak-demo";

export const metadata: Metadata = {
  title: "Demo Interaktif · Jejak Kinerja",
  description:
    "Jelajahi alur lengkap Jejak Kinerja dengan data fiktif ASN dan Dosen tanpa login: catat kegiatan, log harian, realisasi, dan pohon kinerja.",
  robots: { index: false, follow: true },
};

export default function LayoutDemo({ children }: { children: React.ReactNode }) {
  return (
    <DemoProvider>
      <PelacakDemo />
      <DemoShell>{children}</DemoShell>
    </DemoProvider>
  );
}
