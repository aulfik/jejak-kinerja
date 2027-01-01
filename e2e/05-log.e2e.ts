import fs from "node:fs";
import { test, expect } from "./uji";
import { buatEmailUji, loginLewatUI, siapkanLogViaUI, siapkanRencanaViaUI } from "./helper";

test.describe("Skenario 5 — Halaman Log", () => {
  test("ubah log via dialog, salin berurutan, salin kolom clipboard, ekspor CSV BOM UTF-8, hapus log", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);

    const email = buatEmailUji("log");
    await loginLewatUI(page, email);

    // Setup: simpan rencana & 1 log
    await siapkanRencanaViaUI(page);
    await siapkanLogViaUI(page);

    // Buka halaman Log
    await page.goto("/log");
    await expect(page.locator('button:has-text("Ubah")').first()).toBeVisible({ timeout: 10000 });

    // 1. Ubah log lewat dialog
    await page.click('button:has-text("Ubah")');
    await expect(page.locator("text=Ubah Log Kegiatan")).toBeVisible({ timeout: 10000 });

    const inputAktivitasModal = page.locator("input#edit-aktivitas");
    await inputAktivitasModal.fill("Aktivitas Diubah Melalui Dialog");
    const putPromise = page.waitForResponse(
      (r) => r.url().includes("/api/log/") && r.request().method() === "PUT",
    );
    await page.click('button:has-text("Simpan Perubahan")');
    await putPromise;
    await expect(page.locator("text=Ubah Log Kegiatan")).toHaveCount(0);

    // Muat ulang halaman, perubahan tersimpan tampil
    await page.reload();
    await expect(
      page.locator("text=Aktivitas Diubah Melalui Dialog").first(),
    ).toBeVisible({ timeout: 10000 });

    // 2. Dialog salin berurutan berjalan
    const tombolSalinBerurutan = page.locator('button:has-text("Salin Berurutan")').first();
    await tombolSalinBerurutan.click();
    await expect(page.locator("text=Salin Berurutan ke e-Kinerja")).toBeVisible({ timeout: 10000 });
    await page.click('button:has-text("Tutup")');

    // 3. Salin per kolom: baca clipboard
    const tombolSalinAktivitas = page.locator('button[aria-label="Salin aktivitas" i]').first();
    await expect(tombolSalinAktivitas).toBeVisible();
    await tombolSalinAktivitas.click();
    const isiClipboard = await page.evaluate(() => navigator.clipboard.readText());
    expect(isiClipboard).toBe("Aktivitas Diubah Melalui Dialog");

    // 4. Ekspor CSV mengunduh file yang diawali BOM UTF-8 dan memuat log tadi
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Ekspor CSV" }).click();
    const download = await downloadPromise;
    const downloadPath = await download.path();
    expect(downloadPath).toBeTruthy();
    if (downloadPath) {
      const buf = fs.readFileSync(downloadPath);
      const hasBom = buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf;
      expect(hasBom).toBe(true);
      const csvContent = buf.toString("utf-8");
      expect(csvContent).toContain("Aktivitas Diubah Melalui Dialog");
    }

    // 5. Hapus log
    const deletePromise = page.waitForResponse((r) => r.url().includes("/api/log") && r.request().method() === "DELETE");
    await page.click('button:has-text("Hapus")');
    const dialogHapus = page.getByRole("dialog");
    await expect(dialogHapus).toBeVisible();
    await dialogHapus.getByRole("button", { name: "Hapus", exact: true }).click();
    await deletePromise;

    await expect(page.locator("text=Aktivitas Diubah Melalui Dialog")).toHaveCount(0, { timeout: 15000 });
  });
});
