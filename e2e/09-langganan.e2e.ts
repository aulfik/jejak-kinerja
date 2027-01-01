import { test, expect } from "./uji";
import { extractText, getDocumentProxy } from "unpdf";
import { aturSaldoKredit, buatEmailUji, jalankanPsql, loginLewatUI, saldoKredit, siapkanRencanaViaUI } from "./helper";

test.describe("Skenario 9 — Beli paket kredit dan kuitansi", () => {
  test("saldo habis, admin mencatat pembayaran, saldo/pembayaran/kuitansi PDF tampil, catat berjalan lagi", async ({ page }) => {
    const email = buatEmailUji("beli-kredit");
    await loginLewatUI(page, email);
    await siapkanRencanaViaUI(page);

    aturSaldoKredit(email, 0);
    await page.goto("/catat");
    await page.fill('textarea[aria-label="Cerita kegiatan"]', "Mengajar kuliah kelas B 2 jam");
    await page.click('button[type="submit"]:has-text("Kirim")');
    await expect(page.getByText("Kredit tidak cukup")).toBeVisible({ timeout: 15000 });

    const referensi = `BRI-UJI-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    const keluar = jalankanPsql(
      `select public.admin_catat_pembayaran('${email}', 'Paket Dasar', 2000, 49000, 'transfer', '${referensi}')->>'nomor';`,
    );
    const nomor = keluar.match(/JK\/\d{4}\/\d{4}/)?.[0];
    expect(nomor).toBeTruthy();
    expect(saldoKredit(email)).toBe(2000);

    // Halaman Kredit & Paket: saldo, pembayaran, riwayat.
    await page.getByRole("link", { name: /Lihat saldo, pembayaran, dan riwayat kredit/ }).click();
    await expect(page).toHaveURL(/\/langganan$/);
    await expect(page.getByRole("heading", { name: "Kredit & Paket" })).toBeVisible();
    const bayar = page.getByRole("region", { name: "Pembayaran" });
    await expect(bayar.getByText(nomor!, { exact: false })).toBeVisible();
    await expect(page.getByRole("region", { name: "Riwayat kredit" }).getByText("+2.000")).toBeVisible();

    // Kuitansi PDF berisi nomor, nominal, dan terbilang.
    const unduh = page.waitForEvent("download");
    await bayar.getByRole("link", { name: /Kuitansi PDF/ }).click();
    const berkas = await unduh;
    expect(berkas.suggestedFilename()).toBe(`kuitansi-${nomor!.replace(/\//g, "-")}.pdf`);
    const isi = await (await import("node:fs/promises")).readFile(await berkas.path());
    const { text } = await extractText(await getDocumentProxy(new Uint8Array(isi)), { mergePages: true });
    expect(text).toContain("KUITANSI");
    expect(text).toContain(nomor!);
    expect(text).toContain("Rp49.000");
    expect(text).toContain("Pengelola Perorangan Jejak Kinerja");
    expect(text).toContain("Empat puluh sembilan ribu rupiah");
    expect(text).toContain(referensi);

    // Pengguna lain tidak bisa mengunduh kuitansi ini.
    const idKuitansi = (await bayar.getByRole("link", { name: /Kuitansi PDF/ }).getAttribute("href"))!.split("/").pop();
    const tamu = await page.context().browser()!.newContext();
    const r = await tamu.request.get(`${test.info().project.use.baseURL}/api/kuitansi/${idKuitansi}`);
    expect([401, 404]).toContain(r.status());
    await tamu.close();

    await page.goto("/catat");
    await page.fill('textarea[aria-label="Cerita kegiatan"]', "Mengajar kuliah kelas B 2 jam");
    await page.click('button[type="submit"]:has-text("Kirim")');
    await expect(page.locator('button:has-text("Setujui")').first()).toBeVisible({ timeout: 60000 });
    await expect.poll(() => saldoKredit(email)).toBeLessThan(2000);
  });
});
