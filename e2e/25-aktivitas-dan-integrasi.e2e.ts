import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./uji";
import { ambilUserIdDariEmail, aturTemaUI, buatEmailUji, jalankanPsql, kepalaAsal, loginLewatUI } from "./helper";

async function auditKontras(page: import("@playwright/test").Page, judul: string) {
  const hasil = await new AxeBuilder({ page }).include("main").analyze();
  const berat = hasil.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(
    berat.flatMap((v) =>
      v.nodes.slice(0, 3).map((n) => `[${judul}] ${v.id}: ${n.target.join(" ")} ${n.failureSummary ?? ""}`),
    ),
  ).toEqual([]);
}

test.describe("Skenario 25 — Aktivitas Notifikasi & Integrasi (T4)", () => {
  test("lonceng notifikasi, pengingat otomatis, filter, tandai baca, dan hapus di /aktivitas", async ({ page }) => {
    const email = buatEmailUji("aktivitas");
    await loginLewatUI(page, email);
    const userId = ambilUserIdDariEmail(email);

    // Kurangi kredit menjadi 5 sehingga pengingat kredit_menipis tercipta otomatis saat membuka /aktivitas.
    jalankanPsql(
      `insert into public.kredit_mutasi (user_id, jumlah, jenis, keterangan) values ('${userId}', -95, 'koreksi', 'Uji saldo menipis E2E');`,
    );

    await page.goto("/aktivitas", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "Aktivitas & Notifikasi" })).toBeVisible();
    await expect(page.getByText("Saldo kredit AI tersisa 5 kredit")).toBeVisible();

    // Lonceng topbar menampilkan 1 belum dibaca.
    await expect(page.getByRole("link", { name: /Aktivitas & notifikasi \(1 belum dibaca\)/ })).toBeVisible();

    // Audit aksesibilitas terang & gelap.
    await auditKontras(page, "Aktivitas (terang)");
    await aturTemaUI(page, "gelap");
    await page.reload({ waitUntil: "networkidle" });
    await auditKontras(page, "Aktivitas (gelap)");

    // Filter belum dibaca -> tandai semua dibaca -> hapus yang sudah dibaca.
    await page.getByRole("button", { name: /Belum dibaca/ }).click();
    await expect(page.getByText("Saldo kredit AI tersisa 5 kredit")).toBeVisible();

    await page.getByRole("button", { name: "Tandai semua dibaca" }).click();
    await expect(page.getByText("Seluruh pengingat sudah dibaca.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Aktivitas & notifikasi", exact: true })).toBeVisible();

    await page.getByRole("button", { name: /^Semua/ }).click();
    await page.getByRole("button", { name: "Hapus yang sudah dibaca" }).click();
    await expect(page.getByText("Belum ada aktivitas atau pengingat untuk ditampilkan.")).toBeVisible();

    // Kembalikan tema ke terang.
    await aturTemaUI(page, "terang");
  });

  test("pengaturan Google Drive, ekspor kalender .ics, proteksi 401 tamu, dan audit aksesibilitas di /integrasi", async ({
    page,
    browser,
  }) => {
    // Tamu tanpa sesi ditolak 401 di endpoint baru.
    const ctxTamu = await browser.newContext();
    const resNotif = await ctxTamu.request.get("/api/notifikasi");
    expect(resNotif.status()).toBe(401);
    const resIcal = await ctxTamu.request.get("/api/integrasi/ical?tahun=2026");
    expect(resIcal.status()).toBe(401);
    const resDrive = await ctxTamu.request.get("/api/integrasi/drive");
    expect(resDrive.status()).toBe(401);
    const resDriveHub = await ctxTamu.request.get("/api/integrasi/drive/hubungkan");
    expect(resDriveHub.status()).toBe(401);
    const resDrivePicker = await ctxTamu.request.get("/api/integrasi/drive/picker");
    expect(resDrivePicker.status()).toBe(401);
    const resDriveUnggahCsrf = await ctxTamu.request.post("/api/integrasi/drive/unggah");
    expect(resDriveUnggahCsrf.status()).toBe(403);
    const resDriveUnggah = await ctxTamu.request.post("/api/integrasi/drive/unggah", {
      headers: kepalaAsal(test.info().project.use.baseURL),
    });
    expect(resDriveUnggah.status()).toBe(401);
    await ctxTamu.close();

    const email = buatEmailUji("integrasi");
    await loginLewatUI(page, email);

    await page.goto("/integrasi", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "Integrasi", level: 1 })).toBeVisible();
    await expect(page.getByText("Belum diatur")).toBeVisible();

    const urlDrive = "https://drive.google.com/drive/folders/uji-integrasi-123";
    await page.getByLabel("Tautan folder Google Drive utama").fill(urlDrive);
    await page.getByRole("button", { name: "Simpan folder" }).click();
    await expect(page.getByRole("status")).toContainText("Folder Google Drive utama tersimpan.");
    await expect(page.getByText("Terhubung", { exact: true })).toBeVisible();

    // Pastikan persistensi setelah reload dan endpoint status Drive ber-auth.
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByText("Terhubung", { exact: true })).toBeVisible();
    const resStatusDrive = await page.request.get("/api/integrasi/drive");
    expect(resStatusDrive.status()).toBe(200);
    const statusDrive = await resStatusDrive.json();
    expect(statusDrive.terhubung).toBe(false);

    // Unduh berkas iCal langsung dan validasi format RFC 5545.
    const resIcs = await page.request.get("/api/integrasi/ical?tahun=2026&periode=TW1&libur=1");
    expect(resIcs.status()).toBe(200);
    expect(resIcs.headers()["content-type"]).toContain("text/calendar");
    const isiIcs = await resIcs.text();
    expect(isiIcs).toContain("BEGIN:VCALENDAR");
    expect(isiIcs).toContain("END:VCALENDAR");
    expect(isiIcs).toContain("BEGIN:VEVENT");

    // Audit aksesibilitas terang & gelap.
    await auditKontras(page, "Integrasi (terang)");
    await aturTemaUI(page, "gelap");
    await page.reload({ waitUntil: "networkidle" });
    await auditKontras(page, "Integrasi (gelap)");
    await aturTemaUI(page, "terang");
  });
});
