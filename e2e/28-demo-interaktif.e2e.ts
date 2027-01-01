import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { test, expect } from "./uji";

async function auditGelap(page: Page, judul: string) {
  const hasil = await new AxeBuilder({ page }).analyze();
  const berat = hasil.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(
    berat.flatMap((v) =>
      v.nodes.slice(0, 3).map((n) => `[${judul}] ${v.id}: ${n.target.join(" ")} ${n.failureSummary ?? ""}`),
    ),
  ).toEqual([]);
}

async function navigasiSidebarDemo(page: Page, href: string) {
  const buka = page.getByRole("button", { name: "Buka sidebar" });
  if (await buka.isVisible()) {
    await buka.click();
  }
  await page.locator(`a[href="${href}"]`).first().click();
}

function pantauApiAplikasi(page: Page, daftar: string[]) {
  page.on("request", (req) => {
    try {
      const url = new URL(req.url());
      const originAplikasi =
        page.url() && page.url() !== "about:blank"
          ? new URL(page.url()).origin
          : new URL(test.info().project.use.baseURL || "http://localhost:3002").origin;
      if (url.origin === originAplikasi && url.pathname.startsWith("/api/")) {
        daftar.push(req.url());
      }
    } catch {
      // Abaikan URL non-HTTP
    }
  });
}

test.describe("Skenario 28 — Mode Demo Interaktif (/demo)", () => {
  test("masuk dari halaman depan, pilih peran Dosen ASN, dan selesaikan tur 10 langkah tanpa panggilan /api/", async ({
    page,
  }) => {
    const apiCalls: string[] = [];
    const pageErrors: string[] = [];

    pantauApiAplikasi(page, apiCalls);
    page.on("pageerror", (err) => {
      pageErrors.push(err.message);
    });

    await page.goto("/selamat-datang");
    await expect(page.locator("body")).not.toContainText("Setara ±");
    await page.getByRole("link", { name: "Lihat demo interaktif" }).click();

    await page.waitForURL(/\/demo$/);
    const dialogSambutan = page.getByRole("dialog");
    await expect(dialogSambutan.getByRole("heading", { name: "Pilih peran kerja untuk melihat simulasi" })).toBeVisible();

    await dialogSambutan.getByRole("button", { name: /Dosen ASN/ }).click();
    await dialogSambutan.getByRole("button", { name: "Mulai tur lengkap (10 langkah)" }).click();

    await expect(page.getByRole("heading", { name: "Dr. Hendra Wijaya, M.T." })).toBeVisible();
    await expect(page.getByText("Langkah 1/10")).toBeVisible();

    const ruteTur = [
      "/demo",
      "/demo/rencana",
      "/demo/catat",
      "/demo/catat",
      "/demo/log",
      "/demo/log",
      "/demo/realisasi",
      "/demo/pohon",
      "/demo/integrasi",
    ];

    for (let idx = 0; idx < ruteTur.length; idx++) {
      await page.getByRole("button", { name: "Lanjut", exact: true }).click();
      await page.waitForURL((u) => u.pathname === ruteTur[idx]);
      await expect(page.getByText(`Langkah ${idx + 2}/10`)).toBeVisible();
    }

    await expect(page.getByRole("link", { name: "Daftar gratis (100 kredit)" })).toBeVisible();
    await page.getByRole("button", { name: "Selesai", exact: true }).click();
    await expect(page.getByText("Langkah 10/10")).toBeHidden();

    expect(apiCalls).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("interaksi fitur demo: Catat simulasi, ingat:, Log/Kalender/Salin Berurutan, dan Realisasi TW4", async ({
    page,
  }) => {
    const apiCalls: string[] = [];
    const pageErrors: string[] = [];

    pantauApiAplikasi(page, apiCalls);
    page.on("pageerror", (err) => {
      pageErrors.push(err.message);
    });

    await page.goto("/demo");
    const dialogSambutan = page.getByRole("dialog");
    await expect(dialogSambutan.getByRole("heading", { name: "Pilih peran kerja untuk melihat simulasi" })).toBeVisible();
    await dialogSambutan.getByRole("button", { name: /ASN Fungsional/ }).click();
    await dialogSambutan.getByRole("button", { name: "Jelajahi sendiri" }).click();

    await expect(page.getByRole("heading", { name: "Rina Kartika, S.E." })).toBeVisible();

    // 1. Catat simulasi & perintah ingat:
    await navigasiSidebarDemo(page, "/demo/catat");
    await page.waitForURL(/\/demo\/catat$/);

    await page.getByRole("button", { name: /Telaahan staf & rapat SOP/ }).click();
    await expect(page.getByText("Menyusun telaahan staf peningkatan tata kelola layanan unit")).toBeVisible();

    await page.getByRole("button", { name: "Setujui & Simpan ke Log" }).first().click();
    await expect(page.getByText("Tersimpan ke Log Demo").first()).toBeVisible();

    await page.getByRole("button", { name: /Coba perintah ingat:/ }).click();
    await expect(
      page.getByText("setiap rapat unit wajib menyertakan notula dan daftar hadir", { exact: true }),
    ).toBeVisible();

    // 2. Log Harian, petakan menunggu RHK, Salin Berurutan, Kalender, & dialog batasan
    await navigasiSidebarDemo(page, "/demo/log");
    await page.waitForURL(/\/demo\/log$/);

    await page.getByRole("button", { name: /Petakan otomatis \(simulasi\)/ }).click();
    await expect(page.getByRole("button", { name: /Petakan otomatis \(simulasi\)/ })).toBeHidden();

    await page.getByRole("button", { name: /Salin Berurutan/ }).click();
    await expect(page.getByRole("heading", { name: "Salin Berurutan ke e-Kinerja" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("heading", { name: "Salin Berurutan ke e-Kinerja" })).toBeHidden();

    await page.getByRole("tab", { name: /Kalender \(Oktober 2026\)/ }).click();
    await expect(page.getByRole("heading", { name: /^Oktober 2026/ })).toBeVisible();

    await page.getByRole("button", { name: "Impor PDF" }).click();
    await expect(page.getByRole("heading", { name: "Impor PDF e-Kinerja tersedia di akun penuh" })).toBeVisible();
    await page.getByRole("button", { name: "Lanjut lihat demo" }).click();
    await expect(page.getByRole("heading", { name: "Impor PDF e-Kinerja tersedia di akun penuh" })).toBeHidden();

    // 3. Simulasi Realisasi TW4
    await navigasiSidebarDemo(page, "/demo/realisasi");
    await page.waitForURL(/\/demo\/realisasi$/);

    await page.getByRole("button", { name: "Simulasikan Susun AI (TW4)" }).click();
    await expect(page.getByText("Hasil simulasi dari log demo").first()).toBeVisible();

    expect(apiCalls).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("lolos audit kontras mode gelap (WCAG AA) di seluruh 7 halaman demo", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "Audit kontras mode gelap cukup pada viewport desktop.");

    await page.goto("/demo");
    const dialogSambutan = page.getByRole("dialog");
    await expect(dialogSambutan.getByRole("heading", { name: "Pilih peran kerja untuk melihat simulasi" })).toBeVisible();
    await dialogSambutan.getByRole("button", { name: "Jelajahi sendiri" }).click();

    await page.getByRole("button", { name: /^Tema: Terang\./ }).click();
    await expect(page.locator("html")).toHaveAttribute("data-tema", "gelap");

    const ruteAudit: [string, string][] = [
      ["Demo Beranda (gelap)", "/demo"],
      ["Demo Rencana (gelap)", "/demo/rencana"],
      ["Demo Catat (gelap)", "/demo/catat"],
      ["Demo Log (gelap)", "/demo/log"],
      ["Demo Realisasi (gelap)", "/demo/realisasi"],
      ["Demo Pohon (gelap)", "/demo/pohon"],
      ["Demo Integrasi (gelap)", "/demo/integrasi"],
    ];

    for (const [judul, href] of ruteAudit) {
      if (href !== "/demo") {
        await navigasiSidebarDemo(page, href);
        await page.waitForURL((u) => u.pathname === href);
      }
      await expect(page.locator("html")).toHaveAttribute("data-tema", "gelap");
      await auditGelap(page, judul);
    }
  });
});
