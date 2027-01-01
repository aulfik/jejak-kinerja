import { test, expect } from "./uji";
import AxeBuilder from "@axe-core/playwright";
import { buatEmailUji, loginLewatUI, siapkanLogViaUI, siapkanRencanaViaUI } from "./helper";

export type TemuanA11y = {
  halaman: string;
  id: string;
  impact: string | null | undefined;
  description: string;
  nodes: number;
  contoh?: string[];
};

export const temuanAxeGlobal: TemuanA11y[] = [];

test.describe("Skenario 12 — Aksesibilitas (axe)", () => {
  test("audit aksesibilitas pada halaman depan, masuk, beranda, catat, log, dan realisasi", async ({
    page,
  }) => {
    const daftarHalamanTamu = [
      { nama: "Halaman Depan (Selamat Datang)", path: "/" },
      { nama: "Halaman Masuk", path: "/masuk" },
    ];

    for (const h of daftarHalamanTamu) {
      await page.goto(h.path);
      const hasil = await new AxeBuilder({ page }).analyze();
      const berat = hasil.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical",
      );
      for (const b of berat) {
        temuanAxeGlobal.push({
          halaman: h.nama,
          id: b.id,
          impact: b.impact,
          description: b.description,
          nodes: b.nodes.length,
          contoh: b.nodes.slice(0, 3).map((n) => `${n.target.join(" ")} ${n.failureSummary?.split("\n")[1] ?? ""}`.trim()),
        });
        console.warn(`[A11Y] ${h.nama} — ${b.id} (${b.impact}): ${b.description}`);
      }
    }

    // Login untuk memeriksa halaman terautentikasi
    const email = buatEmailUji("a11y");
    await loginLewatUI(page, email);

    // Setup rencana & log
    await siapkanRencanaViaUI(page);
    await siapkanLogViaUI(page);

    const daftarHalamanMasuk = [
      { nama: "Beranda", path: "/" },
      { nama: "Catat", path: "/catat" },
      { nama: "Log", path: "/log" },
      { nama: "Realisasi", path: "/realisasi" },
      { nama: "Kalender", path: "/log?tampilan=kalender" },
      { nama: "Rencana SKP", path: "/rencana" },
      { nama: "Pohon Kinerja", path: "/rencana?tampilan=pohon" },
      { nama: "Pengaturan Profil", path: "/pengaturan" },
      { nama: "Pengaturan Akun", path: "/pengaturan/akun" },
      { nama: "Pengaturan Asisten", path: "/pengaturan/asisten" },
      { nama: "Petakan log", path: "/log/petakan" },
      { nama: "Impor Rencana", path: "/rencana/impor" },
      { nama: "Impor Log", path: "/log/impor" },
      { nama: "Kredit & Paket", path: "/langganan" },
    ];

    for (const h of daftarHalamanMasuk) {
      await page.goto(h.path, { waitUntil: "networkidle" });
      const hasil = await new AxeBuilder({ page }).analyze();
      const berat = hasil.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical",
      );
      for (const b of berat) {
        temuanAxeGlobal.push({
          halaman: h.nama,
          id: b.id,
          impact: b.impact,
          description: b.description,
          nodes: b.nodes.length,
          contoh: b.nodes.slice(0, 3).map((n) => `${n.target.join(" ")} ${n.failureSummary?.split("\n")[1] ?? ""}`.trim()),
        });
        console.warn(`[A11Y] ${h.nama} — ${b.id} (${b.impact}): ${b.description}`);
      }
    }

    // Semua temuan serius/kritis harus nol (WCAG AA). Contoh elemen dicetak supaya mudah diperbaiki.
    expect(temuanAxeGlobal.map((t) => `${t.halaman}: ${t.id} ×${t.nodes} — ${(t.contoh ?? []).join(" | ")}`)).toEqual([]);
  });
});
