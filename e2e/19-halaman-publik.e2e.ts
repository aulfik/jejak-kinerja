import { test, expect } from "./uji";
import AxeBuilder from "@axe-core/playwright";

test.describe("Skenario 19 — Bantuan, Tentang, Kontak, Fitur (tanpa login)", () => {
  test("pencarian bantuan, artikel, navigasi publik, formulir laporan", async ({ page }) => {
    await page.goto("/bantuan");
    await expect(page.getByRole("heading", { name: "Pusat Bantuan" })).toBeVisible();
    await page.getByRole("searchbox", { name: "Cari bantuan" }).fill("kuitansi");
    await expect(page.getByText(/\d+ artikel cocok/)).toBeVisible();
    await page.getByRole("link", { name: /Kredit dan paket/ }).click();
    await expect(page).toHaveURL(/\/bantuan\/06-kredit-dan-paket$/);
    await expect(page.getByRole("heading", { name: "Kredit dan paket", level: 1 })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Membeli paket" })).toBeVisible();

    await page.getByRole("navigation", { name: "Menu utama" }).getByRole("link", { name: "Fitur" }).click();
    await expect(page).toHaveURL(/\/fitur\/catat$/);
    await page.getByRole("link", { name: "Realisasi" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Narasi realisasi");

    await page.goto("/tentang");
    await expect(page.getByText("tidak berafiliasi", { exact: false }).first()).toBeVisible();

    await page.goto("/kontak");
    const kirimEmail = page.getByRole("button", { name: "Kirim lewat Email" });
    await expect(kirimEmail).toBeDisabled();
    await page.getByLabel("Apa yang terjadi?").fill("Tombol simpan realisasi tidak merespons.");
    await expect(kirimEmail).toBeEnabled();
    if (process.env.NEXT_PUBLIC_WA_ADMIN) {
      await expect(page.getByRole("button", { name: "Kirim lewat WhatsApp" })).toBeEnabled();
    }

    for (const jalur of ["/bantuan", "/bantuan/01-memulai", "/tentang", "/kontak", "/fitur/ekstensi"]) {
      await page.goto(jalur);
      const hasil = await new AxeBuilder({ page }).analyze();
      expect(hasil.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${jalur} ${v.id}`)).toEqual([]);
    }

    const r = await page.request.get("/bantuan/tidak-ada");
    expect(r.status()).toBe(404);
  });
});
