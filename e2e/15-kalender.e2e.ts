import { execFileSync } from "node:child_process";
import { test, expect } from "./uji";
import { buatEmailUji, loginLewatUI, siapkanRencanaViaUI } from "./helper";

function psql(sql: string): string {
  return execFileSync(
    "docker",
    ["exec", "supabase_db_jejak-kinerja", "psql", "-U", "postgres", "-d", "postgres", "-tA", "-c", sql],
    { encoding: "utf-8" },
  ).trim();
}

// Oktober 2026 sudah lewat seluruhnya (hari ini ≥ November 2026) dan tidak punya libur SKB:
// 22 hari kerja. Satu log kegiatan + satu cuti pribadi → 20 hari belum diisi.
test.describe("Skenario 15 — Kalender (Fase 4 langkah 2)", () => {
  test("status hari, libur SKB, tandai cuti, catat untuk tanggal", async ({ page }) => {
    const email = buatEmailUji("kalender");
    await loginLewatUI(page, email);
    await siapkanRencanaViaUI(page, { tahun: 2026 });

    psql(
      `insert into public.logs (user_id, rhk_id, tanggal, nama_aktivitas, deskripsi)
       select u.id, r.id, '2026-10-05', 'Mengajar kelas A', 'Mengajar kelas A selama dua jam pelajaran'
       from auth.users u join public.rhk r on r.user_id = u.id
       where u.email = '${email}' limit 1`,
    );

    // Tab Daftar → Kalender.
    await page.goto("/log");
    await page.getByRole("link", { name: "Kalender" }).click();
    await expect(page).toHaveURL(/tampilan=kalender/);

    await page.goto("/log?tampilan=kalender&bulan=2026-10");
    await expect(page.getByRole("heading", { name: "Oktober 2026", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Senin, 5 Oktober 2026: Terisi, 1 log/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Selasa, 6 Oktober 2026: Belum diisi/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Sabtu, 3 Oktober 2026: Akhir pekan/ })).toBeVisible();
    await expect(page.getByLabel("Ringkasan bulan")).toContainText("Belum diisi: 21");

    // Tandai cuti pada Rabu 7 Oktober.
    await page.getByRole("button", { name: /^Rabu, 7 Oktober 2026/ }).click();
    await page.getByRole("button", { name: "Tandai cuti" }).click();
    await page.getByLabel("Keterangan cuti").fill("Cuti sakit");
    await page.getByRole("button", { name: "Simpan cuti" }).click();
    await expect(page.getByRole("button", { name: /^Rabu, 7 Oktober 2026: Cuti pribadi/ })).toBeVisible();
    await expect(page.getByLabel("Ringkasan bulan")).toContainText("Belum diisi: 20");
    await expect(page.getByLabel("Rincian tanggal")).toContainText("Cuti sakit");

    // Catat untuk tanggal ini → isian awal di Catat.
    await page.getByRole("button", { name: /^Selasa, 6 Oktober 2026/ }).click();
    await page.getByRole("link", { name: "Catat untuk tanggal ini" }).click();
    await expect(page).toHaveURL(/\/catat\?tanggal=2026-10-06/);
    await expect(page.getByLabel("Cerita kegiatan", { exact: true })).toHaveValue("Pada Selasa, 6 Oktober 2026: ");

    // Libur SKB tampil dengan namanya; navigasi panah dan dropdown bulan.
    await page.goto("/log?tampilan=kalender&bulan=2026-09");
    await page.getByRole("link", { name: "Bulan sebelumnya" }).click();
    await expect(page.getByRole("heading", { name: "Agustus 2026", exact: true })).toBeVisible();
    await expect(
      page.getByRole("button", { name: /^Senin, 17 Agustus 2026: Libur nasional \/ cuti bersama \(Proklamasi Kemerdekaan\)/ }),
    ).toBeVisible();

    // Dropdown bulan melompat langsung ke Mei 2026.
    await page.getByRole("button", { name: "Agustus 2026", exact: true }).click();
    await page.getByRole("dialog", { name: "Pilih bulan dan tahun kalender" }).getByRole("link", { name: "Mei" }).click();
    await expect(page.getByRole("heading", { name: "Mei 2026", exact: true })).toBeVisible();

    // Tidak ada geser horizontal (terutama di ponsel).
    const meluap = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(meluap).toBe(false);
  });
});
