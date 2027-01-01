import { test, expect } from "./uji";
import { buatEmailUji, loginLewatUI, siapkanLogViaUI, siapkanRencanaViaUI, tanggalHariIniJakarta } from "./helper";

test.describe("Skenario 6 — Realisasi", () => {
  test("susun dengan AI, kemajuan x dari y terlihat, item muncul, simpan narasi, muat ulang tampil, salin", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);

    const email = buatEmailUji("realisasi");
    await loginLewatUI(page, email);

    // Setup rencana & log
    await siapkanRencanaViaUI(page);
    await siapkanLogViaUI(page);

    // Buka realisasi triwulan berjalan
    const twIni = `TW${Math.ceil(Number(tanggalHariIniJakarta().slice(5, 7)) / 3)}`;
    await page.goto(`/realisasi?periode=${twIni}`);

    // Sebelum Susun AI: tombol kecil log harian terhubung tampil & editor manual bisa langsung dipakai
    await expect(page.getByText(/Log harian terhubung \(\d+\)/).first()).toBeVisible({ timeout: 10000 });
    const pilLog = page.getByRole("button", { name: /Mengajar/i }).first();
    if (await pilLog.count()) {
      await pilLog.click();
      await expect(page.getByRole("button", { name: "Tutup pratinjau log" })).toBeVisible();
      await page.getByRole("button", { name: "Tutup pratinjau log" }).click();
    }

    // Simpan manual pada salah satu baris RHK sebelum AI dijalankan
    const editorManual = page.getByPlaceholder(/Tulis realisasi U-2 secara manual/i);
    if (await editorManual.count()) {
      await editorManual.fill("Catatan realisasi manual U-2 sebelum AI.");
      const simpanManual = page.waitForResponse(
        (r) => r.url().includes("/api/realisasi/simpan") && r.status() === 200,
        { timeout: 20000 },
      );
      await page.locator("#rhk-U-2").getByRole("button", { name: "Simpan", exact: true }).click();
      await simpanManual;
      await expect(page.locator("#rhk-U-2").getByText("Sudah Tersimpan")).toBeVisible();
    }

    // Tombol Susun RHK dengan AI pada baris tunggal (U-1) bekerja tanpa menyusun seluruh RHK sekaligus
    await page.getByRole("button", { name: "Susun U-1 dengan AI" }).click();
    await expect(page.locator("#rhk-U-1").getByText("Draf Baru Hasil Susunan AI:")).toBeVisible({ timeout: 30000 });

    // Klik "Susun dengan AI" global
    const tombolSusun = page.locator('button:has-text("Susun Ulang AI"), button:has-text("Susun dengan AI")').first();
    await expect(tombolSusun).toBeVisible({ timeout: 10000 });
    await tombolSusun.click();

    // Kemajuan terlihat (mis. "0 dari 4 RHK selesai" atau "x dari y RHK selesai")
    await expect(page.locator("text=/\\d+ dari \\d+ RHK selesai/").first()).toBeVisible({
      timeout: 10000,
    });

    // Draf baru hasil susunan AI muncul
    await expect(
      page.locator("text=Draf Baru Hasil Susunan AI:").first(),
    ).toBeVisible({ timeout: 60000 });

    // Simpan satu narasi
    const simpanPromise = page.waitForResponse(
      (r) => r.url().includes("/api/realisasi/simpan") && r.status() === 200,
      { timeout: 20000 },
    );
    // Nama persis: has-text juga mencocokkan tombol filter "Belum tersimpan".
    const tombolSimpanNarasi = page.getByRole("button", { name: "Simpan", exact: true }).first();
    await tombolSimpanNarasi.click();
    await simpanPromise;

    // Tanda sudah tersimpan muncul
    await expect(page.locator("text=Sudah Tersimpan").first()).toBeVisible({ timeout: 15000 });

    // Muat ulang, teks tersimpan tampil
    await page.reload();
    await expect(page.locator("text=Narasi Realisasi Tersimpan").first()).toBeVisible({ timeout: 10000 });
    await expect(page.locator("text=Sudah Tersimpan").first()).toBeVisible();

    // Salin
    const tombolSalin = page.locator('button[aria-label*="realisasi"]').first();
    await expect(tombolSalin).toBeVisible();
    await tombolSalin.click();
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    expect(clip).toBeTruthy();
  });
});
