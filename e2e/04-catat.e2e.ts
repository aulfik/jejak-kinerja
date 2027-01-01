import { test, expect } from "./uji";
import { buatEmailUji, loginLewatUI, siapkanRencanaViaUI } from "./helper";

test.describe("Skenario 4 — Catat Kegiatan", () => {
  test("kirim pesan cerita, kartu draf muncul, ubah satu kolom, setujui, log muncul di Log, kredit berkurang", async ({
    page,
  }) => {
    const email = buatEmailUji("catat");
    await loginLewatUI(page, email);

    // Setup: simpan rencana dulu lewat form impor
    await siapkanRencanaViaUI(page);

    // Buka /catat
    await page.goto("/catat");

    // Saldo kredit awal: 100 gratis dikurangi impor Rencana SKP.
    const saldoAwal = page.getByText(/^Saldo [\d.]+ kredit · satu catatan/);
    await expect(saldoAwal).toBeVisible({ timeout: 10000 });
    const angkaAwal = Number((await saldoAwal.innerText()).match(/Saldo ([\d.]+)/)![1].replace(/\./g, ""));
    expect(angkaAwal).toBeLessThan(100);

    // Kirim satu pesan
    const cerita = "Hari ini mengajar perkuliahan tatap muka mata kuliah kelas B selama 2 jam";
    await page.fill('textarea[aria-label="Cerita kegiatan"]', cerita);
    await page.click('button[type="submit"]:has-text("Kirim")');

    // Kartu draf muncul
    const inputAktivitas = page.locator('label:has-text("Aktivitas") ~ input, label:has-text("Aktivitas") input').first();
    await expect(inputAktivitas).toBeVisible({ timeout: 60000 });

    // Saldo berkurang sesuai pemakaian AI (diperbarui lewat router.refresh).
    await expect
      .poll(async () => Number(((await saldoAwal.innerText()).match(/Saldo ([\d.]+)/) ?? [])[1]?.replace(/\./g, "")))
      .toBeLessThan(angkaAwal);

    // Ubah satu kolom
    await inputAktivitas.fill("Melaksanakan perkuliahan tatap muka (diedit)");

    // Setujui
    const tombolSetujui = page.locator('button:has-text("Setujui")').first();
    await tombolSetujui.click();

    // Muncul tanda tersimpan
    await expect(page.locator("text=Tersimpan:")).toBeVisible({ timeout: 10000 });

    // Log muncul di halaman Log
    await page.goto("/log");
    await expect(
      page.locator("text=Melaksanakan perkuliahan tatap muka (diedit)").first(),
    ).toBeVisible({ timeout: 10000 });

    // Lampiran gambar + kirim tanpa teks tetap memproses draf log lewat multipart/form-data.
    await page.goto("/catat");
    const pngBase64 =
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
    await page.setInputFiles('input[aria-label="Unggah dokumen PDF atau gambar"]', {
      name: "bukti-uji.png",
      mimeType: "image/png",
      buffer: Buffer.from(pngBase64, "base64"),
    });
    await expect(page.getByText("bukti-uji.png")).toBeVisible();
    await page.click('button[type="submit"]:has-text("Kirim")');
    await expect(page.getByText("📎 bukti-uji.png")).toBeVisible({ timeout: 15000 });
    await expect(page.locator('button:has-text("Setujui")').last()).toBeVisible({ timeout: 60000 });
  });
});
