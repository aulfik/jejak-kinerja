import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// page.tsx adalah server component async (impor server-only), jadi tidak bisa
// dirender di jsdom. Kontrak CSS mobile dijaga dengan membaca sumber langsung.
const sumber = readFileSync(
  path.join(process.cwd(), "src/app/selamat-datang/page.tsx"),
  "utf8",
);

function kelasElemen(marker: RegExp): string {
  const cocok = sumber.match(marker);
  expect(cocok, `elemen dengan marker ${marker} tidak ditemukan`).toBeTruthy();
  return cocok![1];
}

function punyaKelas(kelas: string, ...daftar: string[]) {
  const token = new Set(kelas.split(/\s+/));
  for (const k of daftar) expect(token, `kelas "${k}" tidak ada di "${kelas}"`).toContain(k);
}

describe("hero & header /selamat-datang di mobile", () => {
  it("hero memakai padding mobile ringkas (pt-10 pb-8) dan padding desktop tetap", () => {
    const kelas = kelasElemen(/<section className="([^"]*text-center[^"]*)"/);
    punyaKelas(kelas, "pt-10", "pb-8", "sm:pt-16", "sm:pb-12");
    expect(kelas).not.toContain("pt-12");
    expect(kelas).not.toContain("pb-10");
  });

  it("pills anchor kanal utama disembunyikan di mobile, tampil mulai sm", () => {
    const kelas = kelasElemen(
      /aria-label="Kanal utama Jejak Kinerja"\s*\n?\s*className="([^"]*)"/,
    );
    punyaKelas(kelas, "hidden", "sm:flex");
    expect(kelas).not.toMatch(/(^|\s)flex(\s|$)/);
  });

  it("tombol Masuk di header disembunyikan di mobile, tampil mulai sm", () => {
    const kelas = kelasElemen(/className="([^"]*)"[^>]*>\s*Masuk\s*<\/Link>/);
    punyaKelas(kelas, "hidden", "sm:inline-block");
  });

  it("tombol Coba gratis tetap tampil sebagai CTA tunggal di header mobile", () => {
    const kelas = kelasElemen(/className="([^"]*)"[^>]*>\s*Coba gratis\s*<\/Link>/);
    expect(kelas.split(/\s+/)).not.toContain("hidden");
    punyaKelas(kelas, "bg-blue-600");
  });
});
