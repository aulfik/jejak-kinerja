import { test, expect } from "./uji";
import { aturSaldoKredit, buatEmailUji, loginLewatUI, siapkanLogViaUI, siapkanRencanaViaUI, tanggalHariIniJakarta, env } from "./helper";

test.describe("Skenario 7 — Kredit tidak cukup di Realisasi", () => {
  test("saldo kecil: susun berhenti, kotak kredit dan paket tampil, WA tersembunyi bila kosong", async ({ page }) => {
    const email = buatEmailUji("kredit-real");
    await loginLewatUI(page, email);
    await siapkanRencanaViaUI(page);
    await siapkanLogViaUI(page);

    aturSaldoKredit(email, 4);
    const twIni = `TW${Math.ceil(Number(tanggalHariIniJakarta().slice(5, 7)) / 3)}`;
    await page.goto(`/realisasi?periode=${twIni}`);
    await expect(page.getByText(/Saldo 4 kredit/)).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/Kredit Anda mungkin tidak cukup/)).toBeVisible();

    await page.click('button:has-text("Susun dengan AI")');
    await expect(page.getByText("Kredit tidak cukup")).toBeVisible({ timeout: 15000 });
    await expect(page.getByText("Rp49.000 · tidak hangus")).toBeVisible();
    await expect(page.getByText("Rp99.000 · tidak hangus")).toBeVisible();

    if (!env.NEXT_PUBLIC_WA_ADMIN) {
      await expect(page.locator('a[href*="wa.me"]')).toHaveCount(0);
    }
  });
});
