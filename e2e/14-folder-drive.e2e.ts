import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { test, expect } from "./uji";
import { buatEmailUji, kepalaAsal, loginLewatUI, siapkanLogViaUI, siapkanRencanaViaUI } from "./helper";

const FOLDER_RHK = "https://drive.google.com/drive/folders/folder-rhk-u1";
const FOLDER_UTAMA = "https://drive.google.com/drive/folders/folder-utama";

function psql(sql: string): string {
  return execFileSync(
    "docker",
    ["exec", "supabase_db_jejak-kinerja", "psql", "-U", "postgres", "-d", "postgres", "-tA", "-c", sql],
    { encoding: "utf-8" },
  ).trim();
}

test.describe("Skenario 14 — Folder Drive (Fase 4 langkah 1)", () => {
  test("folder RHK dan folder utama dipakai sebagai cadangan bukti, tidak bisa diubah pengguna lain", async ({
    page,
    browser,
  }, info) => {
    test.skip(info.project.name !== "desktop", "Cukup sekali di desktop; tata letak ponsel dicek skenario aksesibilitas.");

    const email = buatEmailUji("drive");
    await loginLewatUI(page, email);
    await siapkanRencanaViaUI(page);
    await siapkanLogViaUI(page);

    // Log palsu tercatat di RHK mana? Ambil kodenya supaya uji tidak bergantung pada AI palsu.
    const kode = psql(
      `select r.code from public.logs l join public.rhk r on r.id = l.rhk_id join auth.users u on u.id = l.user_id where u.email = '${email}' limit 1`,
    );
    expect(kode).not.toBe("");

    // 1. Isian tidak valid ditolak.
    await page.goto("/rencana");
    await page.getByRole("button", { name: `Isi Folder bukti ${kode}` }).click();
    await page.getByLabel(`Folder bukti ${kode}`).fill("folder saya");
    await page.getByRole("button", { name: "Simpan", exact: true }).click();
    await expect(page.locator('p[role="alert"]')).toContainText("https://");

    // 2. Isian valid tersimpan dan bertahan setelah muat ulang.
    await page.getByLabel(`Folder bukti ${kode}`).fill(FOLDER_RHK);
    await page.getByRole("button", { name: "Simpan", exact: true }).click();
    await expect(page.getByRole("link", { name: FOLDER_RHK })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("link", { name: FOLDER_RHK })).toBeVisible();

    // 3. Folder utama di Pengaturan.
    await page.goto("/pengaturan");
    await page.getByRole("button", { name: "Isi Folder bukti utama" }).click();
    await page.getByLabel("Folder bukti utama", { exact: true }).fill(FOLDER_UTAMA);
    await page.getByRole("button", { name: "Simpan", exact: true }).click();
    await expect(page.getByRole("link", { name: FOLDER_UTAMA })).toBeVisible();

    // 4. Log tanpa tautan sendiri memakai folder RHK.
    await page.goto("/log");
    await expect(page.getByText(FOLDER_RHK).first()).toBeVisible();
    await expect(page.getByText("(folder RHK)").first()).toBeVisible();

    // 5. Ekspor CSV ikut memakai folder RHK.
    const unduh = page.waitForEvent("download");
    await page.getByRole("button", { name: "Ekspor CSV" }).click();
    const berkas = await unduh;
    const isi = fs.readFileSync((await berkas.path())!, "utf-8");
    expect(isi).toContain(FOLDER_RHK);

    // 6. Hapus folder RHK → jatuh ke folder utama.
    await page.goto("/rencana");
    await page.getByRole("button", { name: `Ubah Folder bukti ${kode}` }).click();
    await page.getByRole("button", { name: "Hapus tautan" }).click();
    await expect(page.getByRole("button", { name: `Isi Folder bukti ${kode}` })).toBeVisible();
    await page.goto("/log");
    await expect(page.getByText(FOLDER_UTAMA).first()).toBeVisible();
    await expect(page.getByText("(folder utama)").first()).toBeVisible();

    // 7. Pengguna lain tidak bisa mengubah folder RHK ini.
    const rhkId = psql(
      `select r.id from public.rhk r join auth.users u on u.id = r.user_id where u.email = '${email}' and r.code = '${kode}' limit 1`,
    );
    const konteksLain = await browser.newContext();
    const halamanLain = await konteksLain.newPage();
    await loginLewatUI(halamanLain, buatEmailUji("drive-lain"));
    const res = await halamanLain.request.patch(`/api/rhk/${rhkId}`, {
      headers: kepalaAsal(halamanLain),
      data: { linkBukti: "https://drive.google.com/drive/folders/penyusup" },
    });
    expect(res.status()).toBe(404);
    await konteksLain.close();
    expect(psql(`select coalesce(link_bukti, '') from public.rhk where id = '${rhkId}'`)).toBe("");

    // 8. Folder RHK ikut ke versi baru saat Rencana SKP direvisi.
    const isi2 = await page.request.patch(`/api/rhk/${rhkId}`, {
      headers: kepalaAsal(page),
      data: { linkBukti: FOLDER_RHK },
    });
    expect(isi2.status()).toBe(200);
    await siapkanRencanaViaUI(page);
    await expect(page.getByRole("link", { name: FOLDER_RHK })).toBeVisible();
  });
});
