import { test, expect } from "./uji";

test.describe("Skenario 1 — Pengunjung Baru", () => {
  test("menampilkan halaman depan, tautan hukum, navigasi masuk, dan OG image tanpa login", async ({
    page,
    request,
    isMobile,
  }) => {
    // 1. / menampilkan halaman depan
    await page.goto("/");
    await expect(page).toHaveTitle(/Jejak Kinerja/);
    await expect(page.locator("text=Jejak Kinerja").first()).toBeVisible();
    await expect(
      page.locator("text=Ceritakan Kegiatan Harian Anda").first(),
    ).toBeVisible();

    // 2. Di ponsel tidak ada gulir horizontal
    if (isMobile) {
      const tidakAdaScrollHorizontal = await page.evaluate(() => {
        return document.documentElement.scrollWidth <= window.innerWidth;
      });
      expect(tidakAdaScrollHorizontal).toBe(true);
    }

    // 3. Open Graph tag di <head> dan URL og:image menjawab gambar tanpa sesi
    const ogImageMeta = page.locator('meta[property="og:image"]');
    await expect(ogImageMeta).toHaveCount(1);
    const ogImageUrl = await ogImageMeta.getAttribute("content");
    expect(ogImageUrl).toBeTruthy();
    if (ogImageUrl) {
      const resImage = await request.get(ogImageUrl);
      expect(resImage.status()).toBe(200);
      const contentType = resImage.headers()["content-type"];
      expect(contentType).toMatch(/image\/(png|jpeg|webp|svg\+xml)/);
    }

    // 4. Tautan ke /privasi berfungsi
    const privasiLink = page.locator('footer a[href="/privasi"]');
    await expect(privasiLink).toBeVisible();
    await privasiLink.click();
    await expect(page).toHaveURL(/\/privasi/);
    await expect(page.getByRole("heading", { name: "Kebijakan Privasi", level: 1 })).toBeVisible();

    // 5. Tautan ke /syarat berfungsi
    await page.goto("/");
    const syaratLink = page.locator('footer a[href="/syarat"]');
    await expect(syaratLink).toBeVisible();
    await syaratLink.click();
    await expect(page).toHaveURL(/\/syarat/);
    await expect(page.getByRole("heading", { name: "Syarat dan Ketentuan Layanan", level: 1 })).toBeVisible();

    // 6. "Coba gratis" menuju /masuk
    await page.goto("/");
    const cobaGratisBtn = page.locator('a:has-text("Coba Gratis")').first();
    await expect(cobaGratisBtn).toBeVisible();
    await cobaGratisBtn.click();
    await expect(page).toHaveURL(/\/masuk/);
    await expect(page.locator('input#email')).toBeVisible();
  });
});
