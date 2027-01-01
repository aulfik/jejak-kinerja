import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./uji";
import { buatEmailUji, jalankanPsql, kepalaAsal, loginLewatUI } from "./helper";

async function auditGelap(page: import("@playwright/test").Page, judul: string, scope = "body") {
  const hasil = await new AxeBuilder({ page }).include(scope).analyze();
  const berat = hasil.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(
    berat.flatMap((v) =>
      v.nodes.slice(0, 3).map((n) => `[${judul}] ${v.id}: ${n.target.join(" ")} ${n.failureSummary ?? ""}`),
    ),
  ).toEqual([]);
}

test.describe("Skenario 24 — Mode Gelap Notion & Panel Admin", () => {
  test("pengalihan tema persisten di cookie dan lolos kontras WCAG AA di halaman publik, aplikasi, dan admin", async ({
    page,
  }) => {
    const email = buatEmailUji("tema-gelap");

    await page.goto("/selamat-datang");
    await expect(page.locator("html")).toHaveAttribute("data-tema", "terang");

    // Ganti ke mode gelap lewat tombol header & verifikasi persistensi setelah reload.
    await page.getByRole("button", { name: /^Tema: Terang\./ }).click();
    await expect(page.locator("html")).toHaveAttribute("data-tema", "gelap");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-tema", "gelap");

    for (const [nama, route] of [
      ["Selamat Datang (gelap)", "/selamat-datang"],
      ["Daftar Istilah (gelap)", "/bantuan/istilah"],
      ["Kontak (gelap)", "/kontak"],
      ["Masuk (gelap)", "/masuk"],
    ]) {
      await page.goto(route, { waitUntil: "networkidle" });
      await expect(page.locator("html")).toHaveAttribute("data-tema", "gelap");
      await auditGelap(page, nama);
    }

    // Login dan promosikan sebagai admin untuk memeriksa seluruh area terautentikasi dalam mode gelap.
    await loginLewatUI(page, email);
    jalankanPsql(`insert into public.admin_users (email, catatan) values ('${email.toLowerCase()}', 'Uji E2E') on conflict do nothing;`);

    await page.goto("/pengaturan", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "Tampilan" })).toBeVisible();
    const grupTema = page.getByRole("group", { name: "Pilih tema tampilan" });
    await expect(grupTema.getByRole("button", { name: "Gelap" })).toHaveAttribute("aria-pressed", "true");

    await grupTema.getByRole("button", { name: "Ikuti sistem" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-tema", "sistem");
    await grupTema.getByRole("button", { name: "Gelap" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-tema", "gelap");

    for (const [nama, route] of [
      ["Beranda (gelap)", "/"],
      ["Log Harian (gelap)", "/log"],
      ["Pengaturan (gelap)", "/pengaturan"],
      ["Panel Admin (gelap)", "/admin"],
    ]) {
      await page.goto(route, { waitUntil: "networkidle" });
      await auditGelap(page, nama, "main");
    }

    // Kembalikan ke terang sebagai penutup tes ini.
    await page.goto("/pengaturan");
    await page.getByRole("group", { name: "Pilih tema tampilan" }).getByRole("button", { name: "Terang" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-tema", "terang");
  });

  test("penolakan non-admin (404/403/401) dan alur operasional penuh di /admin", async ({ page, browser }, info) => {
    const adminEmail = buatEmailUji("admin");
    const targetEmail = buatEmailUji("target");

    // Buat akun target di konteks terpisah terlebih dahulu (100 kredit awal).
    const ctxTarget = await browser.newContext();
    const pageTarget = await ctxTarget.newPage();
    await loginLewatUI(pageTarget, targetEmail);
    await ctxTarget.close();

    // Uji non-admin pada halaman & endpoint admin.
    await loginLewatUI(page, adminEmail);
    if (info.project.name === "desktop") {
      await expect(page.getByRole("link", { name: "Admin", exact: true })).toHaveCount(0);
    }

    const resHalamanNon = await page.goto("/admin");
    expect(resHalamanNon?.status()).toBe(404);

    const resApiNon = await page.request.post("/api/admin/pembayaran", {
      headers: kepalaAsal(page),
      data: { email: targetEmail, paket: "Paket Dasar", kredit: 2000, nominal: 49000, metode: "transfer" },
    });
    expect(resApiNon.status()).toBe(403);

    const ctxTamu = await browser.newContext();
    const resApiTamuCsrf = await ctxTamu.request.post("/api/admin/pembayaran", {
      data: { email: targetEmail, paket: "Paket Dasar", kredit: 2000, nominal: 49000, metode: "transfer" },
    });
    expect(resApiTamuCsrf.status()).toBe(403);
    const resApiTamu = await ctxTamu.request.post("/api/admin/pembayaran", {
      headers: kepalaAsal(test.info().project.use.baseURL),
      data: { email: targetEmail, paket: "Paket Dasar", kredit: 2000, nominal: 49000, metode: "transfer" },
    });
    expect(resApiTamu.status()).toBe(401);
    await ctxTamu.close();

    // Promosikan menjadi admin dan verifikasi navigasi serta ikhtisar.
    jalankanPsql(
      `insert into public.admin_users (email, catatan) values ('${adminEmail.toLowerCase()}', 'Admin E2E') on conflict do nothing;`,
    );

    await page.goto("/");
    if (info.project.name === "desktop") {
      await expect(page.getByRole("link", { name: "Admin", exact: true })).toBeVisible();
      await page.getByRole("link", { name: "Admin", exact: true }).click();
      await expect(page).toHaveURL(/\/admin$/);
    } else {
      await page.goto("/admin");
    }

    await expect(page.getByRole("heading", { name: "Panel Admin" })).toBeVisible();
    await expect(page.getByText("Total Pengguna")).toBeVisible();

    // Catat pembayaran paket untuk targetEmail di /admin/pembayaran.
    await page.goto("/admin/pembayaran");
    await page.getByLabel("Email pengguna").fill(targetEmail);
    await page.getByRole("button", { name: "Catat pembayaran & tambah kredit" }).click();
    await expect(page.getByRole("status")).toContainText(/Tercatat kuitansi JK\/\d{4}\/\d{4}/);
    await expect(page.getByRole("status")).toContainText("2.100 kredit");

    // Cari pengguna dan koreksi +50 kredit di /admin/pengguna.
    await page.goto("/admin/pengguna");
    await page.getByLabel("Cari pengguna").fill(targetEmail);
    await page.getByRole("button", { name: "Cari" }).click();
    await expect(page).toHaveURL(/\/admin\/pengguna\?cari=/);
    const tabelPengguna = page.getByRole("region", { name: "Tabel daftar pengguna" });
    await expect(tabelPengguna.getByText(targetEmail)).toBeVisible();
    await tabelPengguna.getByRole("button", { name: "Koreksi" }).first().click();
    await page.getByLabel("Jumlah koreksi kredit").fill("50");
    await page.getByLabel("Keterangan koreksi").fill("Bonus koreksi E2E");
    await page.getByRole("button", { name: "Simpan koreksi" }).click();
    await expect(page.getByRole("status")).toContainText("2.150 kredit");

    // Ubah lalu reset persona bawaan di /admin/pengaturan agar tidak mengganggu skenario lain.
    await page.goto("/admin/pengaturan");
    await page.getByRole("radiogroup", { name: "Nada bawaan" }).getByRole("radio", { name: "Santai sopan" }).click();
    await page.getByRole("button", { name: "Simpan persona bawaan" }).click();
    await expect(page.getByRole("status")).toContainText("Tersimpan.");
    await page.getByRole("button", { name: "Reset ke bawaan kode" }).click();
    await expect(page.getByRole("status")).toContainText("Tersimpan.");
  });
});
