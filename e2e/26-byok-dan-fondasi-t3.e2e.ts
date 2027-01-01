import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./uji";
import { ambilUserIdDariEmail, aturTemaUI, buatEmailUji, jalankanPsql, loginLewatUI, siapkanRencanaViaUI } from "./helper";

async function auditKontras(page: import("@playwright/test").Page, judul: string) {
  const hasil = await new AxeBuilder({ page }).include("main").analyze();
  const berat = hasil.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(
    berat.flatMap((v) =>
      v.nodes.slice(0, 3).map((n) => `[${judul}] ${v.id}: ${n.target.join(" ")} ${n.failureSummary ?? ""}`),
    ),
  ).toEqual([]);
}

test.describe("Skenario 26 — Kunci API Pribadi (Anthropic & OpenAI) & Fondasi T3", () => {
  test("BYOK Anthropic & OpenAI tersimpan aman (hint saja), catat jalan saat saldo 0 kredit, dan audit kontras", async ({
    page,
  }) => {
    const email = buatEmailUji("byok");
    await loginLewatUI(page, email);
    await siapkanRencanaViaUI(page);
    const userId = ambilUserIdDariEmail(email);

    // Nolkan seluruh sisa kredit pengguna untuk membuktikan BYOK tidak memotong kredit platform.
    const saldoSekarang = Number(
      jalankanPsql(`select coalesce(sum(jumlah), 0) from public.kredit_mutasi where user_id = '${userId}';`)
        .split("\n")
        .find((l) => /^\s*-?\d+\s*$/.test(l))
        ?.trim() ?? "0",
    );
    if (saldoSekarang > 0) {
      jalankanPsql(
        `insert into public.kredit_mutasi (user_id, jumlah, jenis, keterangan) values ('${userId}', -${saldoSekarang}, 'koreksi', 'Nolkan kredit untuk uji BYOK');`,
      );
    }

    await page.goto("/pengaturan/asisten", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "Kunci API Pribadi (Anthropic & OpenAI)" })).toBeVisible();

    const kunciAnthropic = "sk-ant-api03-uji-e2e-1234567890abcdef";
    await page.getByLabel("API Key Anthropic").fill(kunciAnthropic);
    await page.getByRole("radiogroup", { name: "Penyedia AI aktif" }).getByRole("radio", { name: /Anthropic/ }).click();
    await page.getByRole("button", { name: "Simpan pengaturan AI" }).click();
    await expect(page.getByRole("status")).toContainText("Pengaturan kunci API pribadi tersimpan.");
    await expect(page.getByText("Tersimpan (sk-ant-...cdef)")).toBeVisible();

    // Reload dan pastikan plaintext tidak pernah dikirim balik ke DOM browser.
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByText("Tersimpan (sk-ant-...cdef)")).toBeVisible();
    const htmlAsisten = await page.content();
    expect(htmlAsisten).not.toContain(kunciAnthropic);

    // Audit terang & gelap di /pengaturan/asisten.
    await auditKontras(page, "Asisten BYOK (terang)");
    await aturTemaUI(page, "gelap");
    await page.reload({ waitUntil: "networkidle" });
    await auditKontras(page, "Asisten BYOK (gelap)");
    await aturTemaUI(page, "terang");

    // Catat kegiatan saat saldo platform 0 -> tetap berhasil berkat BYOK tanpa error 402!
    await page.goto("/catat", { waitUntil: "networkidle" });
    await page.fill('textarea[aria-label="Cerita kegiatan"]', "Mengajar statistika kelas B pagi tadi");
    await page.click('button[type="submit"]:has-text("Kirim")');
    await expect(page.locator('button:has-text("Setujui")').first()).toBeVisible({ timeout: 30000 });

    // Uji tambah kunci OpenAI lalu bersihkan kembali ke bawaan layanan.
    await page.goto("/pengaturan/asisten", { waitUntil: "networkidle" });
    const kunciOpenai = "sk-proj-uji-e2e-9876543210fedcba";
    await page.getByLabel("API Key OpenAI", { exact: true }).fill(kunciOpenai);
    await page.getByRole("radiogroup", { name: "Penyedia AI aktif" }).getByRole("radio", { name: /^OpenAI \(kunci sendiri\)/ }).click();
    await page.getByRole("button", { name: "Simpan pengaturan AI" }).click();
    await expect(page.getByText("Tersimpan (sk-...dcba)")).toBeVisible();

    await page.getByRole("button", { name: "Hapus kunci Anthropic" }).click();
    await expect(page.getByRole("status")).toContainText("Anthropic pribadi dihapus");
    await page.getByRole("button", { name: "Hapus kunci OpenAI" }).click();
    await expect(page.getByRole("status")).toContainText("OpenAI pribadi dihapus");
  });

  test("fondasi Telegram (/start KODE) & webhook T3 menolak panggilan tidak sah", async ({ page, browser }) => {
    const ctxTamu = await browser.newContext();
    expect((await ctxTamu.request.get("/api/pengguna/kunci-ai")).status()).toBe(401);
    expect((await ctxTamu.request.get("/api/integrasi/telegram")).status()).toBe(401);
    expect((await ctxTamu.request.post("/api/telegram/webhook", { data: {} })).status()).toBe(503);
    expect((await ctxTamu.request.post("/api/pembayaran/webhook", { data: {} })).status()).toBe(503);
    await ctxTamu.close();

    const email = buatEmailUji("t3-telegram");
    await loginLewatUI(page, email);
    await page.goto("/integrasi", { waitUntil: "networkidle" });

    await page.getByRole("button", { name: "Buat kode tautan" }).click();
    await expect(page.locator("code", { hasText: /^\/start [A-Z0-9]{8}$/ })).toBeVisible();

    await page.reload({ waitUntil: "networkidle" });
    await expect(page.locator("code", { hasText: /^\/start [A-Z0-9]{8}$/ })).toBeVisible();
  });
});
