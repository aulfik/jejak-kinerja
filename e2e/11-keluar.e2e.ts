import { test, expect } from "./uji";
import { buatEmailUji, loginLewatUI } from "./helper";

test.describe("Skenario 11 — Keluar", () => {
  test("keluar dari menu pengguna", async ({ page, isMobile }) => {
    const email = buatEmailUji("keluar");
    await loginLewatUI(page, email);

    if (isMobile) {
      const tombolSidebar = page.locator('button[aria-label="Buka sidebar"]');
      if (await tombolSidebar.isVisible()) {
        await tombolSidebar.click();
      }
    }

    // Tombol keluar di sidebar
    const tombolKeluar = page.locator('button:has-text("Keluar")').first();
    await expect(tombolKeluar).toBeVisible({ timeout: 10000 });
    await tombolKeluar.click();

    // Langsung dialihkan ke halaman masuk (tanpa perlu muat ulang)
    await page.waitForURL((url) => url.pathname === "/masuk", { timeout: 15000 });
    await expect(page.getByRole("button", { name: /Masuk dengan Google/i })).toBeVisible();
    await expect(page.locator('button[aria-label="Buka sidebar"]')).toHaveCount(0);

    // Mencoba akses /log tanpa sesi dialihkan ke /masuk
    await page.goto("/log");
    await page.waitForURL(/\/masuk/);
  });
});
