import { pasangTungguStreaming, test, expect } from "./uji";
import AxeBuilder from "@axe-core/playwright";
import { buatEmailUji, loginLewatUI, siapkanRencanaViaUI } from "./helper";

test.describe("Skenario 21 — Onboarding", () => {
  test("tur sekali dan bisa diulang, daftar periksa dari data, kiat per halaman, istilah", async ({ page, browser }, info) => {
    const email = buatEmailUji("onboarding");
    await loginLewatUI(page, email, { onboarding: true });

    // Tur otomatis di Beranda; navigasi keyboard dan Lewati.
    const tur = page.getByRole("dialog", { name: "Catat kegiatan" });
    await expect(tur).toBeVisible();
    await expect(page.getByText("1/6")).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("dialog", { name: "Log Harian" })).toBeVisible();
    await page.getByRole("button", { name: "Lanjut" }).click();
    await expect(page.getByRole("dialog", { name: "Realisasi" })).toBeVisible();
    const simpanTur = page.waitForResponse((r) => r.url().includes("/api/pengguna/onboarding") && r.request().method() === "PATCH");
    await page.getByRole("button", { name: "Lewati" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect((await simpanTur).ok()).toBe(true);

    // Daftar periksa pengguna baru (belum ada Rencana SKP).
    const daftar = page.getByRole("region", { name: "Mulai memakai Jejak Kinerja" });
    await expect(daftar).toBeVisible();
    await expect(daftar.getByText("0/4 selesai")).toBeVisible();

    // Tur tidak muncul lagi setelah dimuat ulang (tersimpan di profil).
    await page.reload();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await siapkanRencanaViaUI(page);
    await page.goto("/");
    await expect(daftar.getByText("1/4 selesai")).toBeVisible();
    await expect(daftar.getByRole("link", { name: "Catat →" })).toBeVisible();

    // Istilah: fokus keyboard menampilkan penjelasan.
    await page.getByRole("button", { name: "RHK" }).first().focus();
    await expect(page.getByRole("tooltip")).toContainText("Rencana Hasil Kerja");

    // Kiat halaman Catat muncul sekali.
    await page.goto("/catat");
    const kiat = page.getByRole("complementary", { name: "Kiat: Cara mencatat" });
    await expect(kiat).toBeVisible();
    const simpanKiat = page.waitForResponse((r) => r.url().includes("/api/pengguna/onboarding") && r.request().method() === "PATCH");
    await kiat.getByRole("button", { name: "Mengerti" }).click();
    await expect(kiat).toHaveCount(0);
    expect((await simpanKiat).ok()).toBe(true);
    await page.reload();
    await expect(page.getByRole("complementary", { name: /Kiat:/ })).toHaveCount(0);

    // Lintas perangkat: konteks browser baru dengan akun yang sama tidak melihat tur atau kiat Catat lagi.
    if (info.project.name === "desktop") {
      const lain = await browser.newContext();
      const hal = await lain.newPage();
      pasangTungguStreaming(hal);
      await loginLewatUI(hal, email, { onboarding: true });
      await expect(hal.getByRole("dialog")).toHaveCount(0);
      await hal.goto("/catat");
      await expect(hal.getByRole("complementary", { name: /Kiat:/ })).toHaveCount(0);
      // Ulang tur dari sidebar.
      await hal.goto("/");
      await hal.getByRole("button", { name: "Tur aplikasi" }).click();
      await expect(hal.getByRole("dialog", { name: "Catat kegiatan" })).toBeVisible();
      await lain.close();
    }

    // Sembunyikan daftar periksa.
    await page.goto("/");
    await daftar.getByRole("button", { name: "Sembunyikan" }).click();
    await expect(daftar).toHaveCount(0);

    const hasil = await new AxeBuilder({ page }).analyze();
    expect(hasil.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
  });
});
