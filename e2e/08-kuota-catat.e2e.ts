import { test, expect } from "./uji";
import { buatEmailUji, loginLewatUI, saldoKredit, siapkanRencanaViaUI, sisipkanPemakaianAiPengguna } from "./helper";

test.describe("Skenario 8 — Kredit habis di Catat", () => {
  test("pemakaian yang dicatat memotong kredit; saldo habis → kotak kredit tampil, draf tidak dibuat", async ({ page }, info) => {
    const email = buatEmailUji("habis-catat");
    await loginLewatUI(page, email);
    await siapkanRencanaViaUI(page);

    // Baris pemakaian yang ditulis pengguna sendiri tetap memotong kredit (trigger database).
    const sebelum = saldoKredit(email);
    await sisipkanPemakaianAiPengguna(email, [{ fitur: "log", model: "palsu", output_tokens: sebelum * 1000 }]);
    expect(saldoKredit(email)).toBe(0);

    await page.goto("/catat");
    // Sidebar tertutup di ponsel; saldo di sidebar diperiksa di desktop saja.
    if (info.project.name === "desktop") await expect(page.getByRole("link", { name: /^0 kredit/ })).toBeVisible();
    await page.fill('textarea[aria-label="Cerita kegiatan"]', "Mengajar kuliah kelas B 2 jam");
    await page.click('button[type="submit"]:has-text("Kirim")');

    await expect(page.getByText("Kredit tidak cukup")).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(/Kredit Anda sudah habis/)).toBeVisible();
    await expect(page.locator('button:has-text("Setujui")')).toHaveCount(0);
    // Cerita dikembalikan ke kotak isian supaya tidak hilang.
    await expect(page.locator('textarea[aria-label="Cerita kegiatan"]')).toHaveValue("Mengajar kuliah kelas B 2 jam");
  });
});
