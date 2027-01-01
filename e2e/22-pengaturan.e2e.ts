import { pasangTungguStreaming, test, expect } from "./uji";
import { ambilUserIdDariEmail, buatEmailUji, jalankanPsql, loginLewatUI } from "./helper";

test.describe("Skenario 22 — Pengaturan Profil, Akun, Asisten", () => {
  test("ubah profil, navigasi bagian, info akun, dan keluar dari semua perangkat", async ({ page, browser }) => {
    const email = buatEmailUji("pengaturan");
    await loginLewatUI(page, email);

    // Profil: isian tersimpan dan bertahan setelah muat ulang; NIP berhuruf ditolak.
    await page.goto("/pengaturan");
    const nav = page.getByRole("navigation", { name: "Bagian pengaturan" });
    await expect(nav.getByRole("link", { name: "Profil" })).toHaveAttribute("aria-current", "page");
    await page.getByLabel("NIP").fill("1980abc");
    await page.getByRole("button", { name: "Simpan profil" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "NIP" })).toContainText("NIP hanya boleh berisi angka");

    await page.getByLabel("Nama pegawai").fill("  Dr. Uji   Pengaturan ");
    await page.getByLabel("NIP").fill("198001012005011001");
    await page.getByLabel("Jabatan").fill("Lektor Kepala");
    await page.getByLabel("Unit kerja").fill("Jurusan Contoh");
    await page.getByLabel("Instansi").fill("Universitas Uji");

    // Pindah tab saat ada perubahan belum disimpan memunculkan dialog peringatan.
    await nav.getByRole("link", { name: "Asisten" }).click();
    const dialogPeringatan = page.getByRole("dialog");
    await expect(dialogPeringatan.getByText("Profil belum disimpan")).toBeVisible();
    await dialogPeringatan.getByRole("button", { name: "Lanjutkan menyunting" }).click();
    await expect(dialogPeringatan).toBeHidden();

    await page.getByRole("button", { name: "Simpan profil" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Profil tersimpan." })).toBeVisible();
    await page.reload();
    await expect(page.getByLabel("Nama pegawai")).toHaveValue("Dr. Uji Pengaturan");
    await expect(page.getByLabel("Jabatan")).toHaveValue("Lektor Kepala");
    const id = ambilUserIdDariEmail(email);
    expect(jalankanPsql(`select nip from public.profiles where id = '${id}';`)).toContain("198001012005011001");

    // Asisten: persona dan ingatan.
    await nav.getByRole("link", { name: "Asisten" }).click();
    await expect(page).toHaveURL(/\/pengaturan\/asisten$/);
    await expect(page.getByRole("heading", { name: "Gaya Bicara Asisten AI" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Ingatan Asisten" })).toBeVisible();

    // Kredit & Paket tetap di /langganan dengan navigasi yang sama.
    await nav.getByRole("link", { name: "Kredit & Paket" }).click();
    await expect(page).toHaveURL(/\/langganan$/);
    await expect(
      page.getByRole("navigation", { name: "Bagian pengaturan" }).getByRole("link", { name: "Kredit & Paket" }),
    ).toHaveAttribute("aria-current", "page");

    // Akun: email, metode masuk, zona bahaya.
    await page.goto("/pengaturan/akun");
    await expect(page.getByText(email)).toBeVisible();
    await expect(page.getByText("Kode lewat email")).toBeVisible();
    await expect(page.getByText("Zona Bahaya: Hapus Akun")).toBeVisible();

    // Sesi kedua di "perangkat lain", lalu keluar dari semua perangkat.
    const lain = await browser.newContext();
    const halamanLain = await lain.newPage();
    pasangTungguStreaming(halamanLain);
    await loginLewatUI(halamanLain, email);
    await halamanLain.goto("/log");
    await expect(halamanLain).toHaveURL(/\/log$/);

    await page.getByRole("button", { name: "Keluar dari semua perangkat" }).click();
    await page.waitForURL(/\/masuk/);
    await halamanLain.goto("/log");
    await halamanLain.waitForURL(/\/masuk/);
    await lain.close();
  });
});
