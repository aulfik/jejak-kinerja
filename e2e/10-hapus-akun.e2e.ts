import { test, expect } from "./uji";
import { buatEmailUji, loginLewatUI, siapkanRencanaViaUI } from "./helper";

test.describe("Skenario 10 — Hapus Akun", () => {
  test("konfirmasi ketik HAPUS, pengguna keluar, masuk lagi dengan email sama menghasilkan akun kosong", async ({
    page,
  }) => {
    const email = buatEmailUji("hapus-akun");
    await loginLewatUI(page, email);

    // Setup rencana
    await siapkanRencanaViaUI(page);

    // Buka pengaturan
    await page.goto("/pengaturan/akun");
    await expect(page.locator("text=Zona Bahaya: Hapus Akun")).toBeVisible({ timeout: 10000 });

    // Buka form konfirmasi hapus akun
    await page.click('button:has-text("Hapus Akun dan Semua Data")');
    const inputKonfirmasi = page.locator('input[placeholder="HAPUS"]');
    await expect(inputKonfirmasi).toBeVisible();

    // Ketik "HAPUS"
    await inputKonfirmasi.fill("HAPUS");
    const hapusPromise = page.waitForResponse(
      (r) => r.url().includes("/api/pengguna/hapus") && r.status() === 200,
      { timeout: 30000 },
    );
    await page.click('button:has-text("Hapus akun permanen")');
    await hapusPromise;

    // Pengguna keluar dan dialihkan ke /masuk
    await page.waitForURL(/\/masuk/, { timeout: 15000 });

    // Masuk lagi dengan email yang sama
    await loginLewatUI(page, email);

    // Akun kosong: beranda mengajak impor Rencana SKP
    await expect(page).toHaveURL(/\/$/);
    await expect(
      page.locator("text=Selamat datang di Jejak Kinerja").first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(
      page.locator("text=Mulai dengan Mengimpor Dokumen").first(),
    ).toBeVisible();
  });
});
