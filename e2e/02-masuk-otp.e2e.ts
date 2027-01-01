import { test, expect } from "./uji";
import { buatEmailUji, loginLewatUI } from "./helper";

test.describe("Skenario 2 — Masuk OTP", () => {
  test("beranda pertama kali mengajak impor Rencana SKP", async ({ page }) => {
    const email = buatEmailUji("masuk");
    await loginLewatUI(page, email);

    // Setelah masuk, beranda terbuka
    await expect(page).toHaveURL(/\/$/);

    // Pengguna baru belum punya SKP: beranda menampilkan ajakan impor
    await expect(
      page.locator("text=Selamat datang di Jejak Kinerja").first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(
      page.locator("text=Mulai dengan Mengimpor Dokumen").first(),
    ).toBeVisible();

    const linkImpor = page.locator('a[href="/rencana/impor"]').first();
    await expect(linkImpor).toBeVisible();
  });
});
