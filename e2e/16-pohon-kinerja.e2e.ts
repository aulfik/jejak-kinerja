import { execFileSync } from "node:child_process";
import { test, expect } from "./uji";
import type { Page } from "@playwright/test";
import { TAHUN_INI, buatEmailUji, kepalaAsal, loginLewatUI, siapkanRencanaViaUI, tanggalHariIniJakarta } from "./helper";

function psql(sql: string): string {
  return execFileSync(
    "docker",
    ["exec", "supabase_db_jejak-kinerja", "psql", "-U", "postgres", "-d", "postgres", "-tA", "-c", sql],
    { encoding: "utf-8" },
  ).trim();
}

/** Simpul RHK (li terdalam yang memuat tombol RHK tersebut). */
const simpulRhk = (page: Page, kode: string) =>
  page.locator("li").filter({ has: page.getByRole("button", { name: new RegExp(`^${kode}\\b`) }) }).last();

const ALASAN = "Belum ada penugasan penelitian";

test.describe("Skenario 16 — Pohon Kinerja dan RHK nonaktif (Fase 4 langkah 3)", () => {
  test("pohon per pemberi penugasan, kelompok kegiatan, tandai tidak aktif dipakai realisasi", async ({ page, browser }, info) => {
    const email = buatEmailUji("pohon");
    await loginLewatUI(page, email);
    await siapkanRencanaViaUI(page);

    const hariIni = tanggalHariIniJakarta();
    const tglA = hariIni >= `${TAHUN_INI}-01-05` ? `${TAHUN_INI}-01-05` : hariIni;
    const tglB = hariIni >= `${TAHUN_INI}-01-12` ? `${TAHUN_INI}-01-12` : hariIni;

    psql(
      `insert into public.logs (user_id, rhk_id, tanggal, nama_aktivitas, deskripsi, kuantitas, satuan)
       select u.id, r.id, x.tgl::date, x.nama, 'Mengajar sesuai jadwal kuliah semester genap', x.q, 'Sesi'
       from auth.users u join public.rhk r on r.user_id = u.id and r.code = 'U-1'
       join public.rencana_skp s on s.id = r.rencana_id and s.status = 'aktif'
       cross join (values ('${tglA}', 'Mengajar Statistika (kelas A)', 2), ('${tglB}', 'Mengajar Statistika (kelas B)', 1)) as x(tgl, nama, q)
       where u.email = '${email}'`,
    );

    await page.goto("/rencana");
    // Verifikasi filter instan Semua / Utama / Tambahan bekerja tanpa reload server.
    await page.getByRole("button", { name: /^Tambahan \(/ }).click();
    await expect(page.getByText("T-1", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("U-1", { exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: /^Semua \(/ }).click();
    await expect(page.getByText("U-1", { exact: true }).first()).toBeVisible();

    if (info.project.name === "ponsel") {
      await page.goto("/pohon");
    } else {
      await page.getByRole("link", { name: "Pohon Kinerja" }).click();
    }
    await expect(page).toHaveURL(/\/pohon/);
    await expect(page.getByRole("heading", { name: /Pemberi penugasan:\s*Ketua Jurusan/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Pemberi penugasan:\s*Dekan/ })).toBeVisible();

    // Di ponsel RHK tertutup; di desktop terbuka.
    const u1 = simpulRhk(page, "U-1");
    const u2 = simpulRhk(page, "U-2");
    if (info.project.name === "ponsel") {
      await u1.getByRole("button", { name: /^U-1\b/ }).click();
      await u2.getByRole("button", { name: /^U-2\b/ }).click();
    }
    await expect(u1.getByRole("button", { name: /^U-1\b/ })).toHaveAttribute("aria-expanded", "true");

    // Kelompok kegiatan: bulan • aktivitas, dua log digabung.
    const tw1U1 = u1.locator("li").filter({ hasText: "Triwulan I (Jan–Mar)" });
    await expect(tw1U1).toContainText("2 log · 3 Sesi");
    await tw1U1.getByRole("button", { name: /Mengajar Statistika/ }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("Mengajar Statistika (kelas A)");
    await expect(dialog).toContainText("Mengajar Statistika (kelas B)");
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);

    // Tandai U-2 tidak aktif di TW1.
    const tw1U2 = u2.locator("li").filter({ hasText: "Triwulan I (Jan–Mar)" });
    await expect(tw1U2).toContainText("Belum ada log");
    await tw1U2.getByRole("button", { name: "Tandai tidak aktif (U-2 TW1)" }).click();
    await tw1U2.getByLabel("Alasan U-2 tidak aktif di TW1").fill(ALASAN);
    await tw1U2.getByRole("button", { name: "Simpan" }).click();
    await expect(tw1U2).toContainText("Tidak aktif");
    await expect(tw1U2).toContainText(ALASAN);

    // Realisasi memakai alasan dosen apa adanya, tanpa kekurangan dan tanpa memanggil AI.
    const res = await page.request.post("/api/realisasi", {
      headers: kepalaAsal(page),
      data: { periode: "TW1", rhkCode: "U-2" },
    });
    expect(res.status()).toBe(200);
    const { item } = await res.json();
    expect(item).toMatchObject({ narasi: ALASAN, kondisi: "dikosongkan", kekurangan: [] });

    // Pengguna lain tidak bisa menandai RHK ini.
    const rhkId = psql(
      `select r.id from public.rhk r join public.rencana_skp s on s.id = r.rencana_id and s.status = 'aktif'
       join auth.users u on u.id = r.user_id where u.email = '${email}' and r.code = 'U-2'`,
    );
    const konteksLain = await browser.newContext();
    const lain = await konteksLain.newPage();
    await loginLewatUI(lain, buatEmailUji("pohon-lain"));
    const tolak = await lain.request.post(`/api/rhk/${rhkId}/nonaktif`, {
      headers: kepalaAsal(lain),
      data: { periode: "TW2", alasan: "penyusup masuk" },
    });
    expect(tolak.status()).toBe(404);
    const hapusLain = await lain.request.delete(`/api/rhk/${rhkId}/nonaktif?periode=TW1`, {
      headers: kepalaAsal(lain),
    });
    expect(hapusLain.status()).toBeLessThan(500);
    await konteksLain.close();
    expect(psql(`select count(*) from public.rhk_nonaktif where rhk_id = '${rhkId}'`)).toBe("1");

    // Tidak ada geser horizontal.
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth),
    ).toBe(false);
    await page.screenshot({ path: `test-results/pohon-${info.project.name}.png`, fullPage: true });

    // Tanda ikut ke versi baru saat Rencana SKP direvisi.
    await siapkanRencanaViaUI(page);
    expect(
      psql(
        `select n.alasan from public.rhk_nonaktif n join public.rhk r on r.id = n.rhk_id
         join public.rencana_skp s on s.id = r.rencana_id and s.status = 'aktif'
         join auth.users u on u.id = r.user_id where u.email = '${email}' and r.code = 'U-2' and n.periode = 'TW1'`,
      ),
    ).toBe(ALASAN);

    // Aktifkan lagi.
    await page.goto("/rencana?tampilan=pohon");
    const u2b = simpulRhk(page, "U-2");
    if (info.project.name === "ponsel") await u2b.getByRole("button", { name: /^U-2\b/ }).click();
    const tw1U2b = u2b.locator("li").filter({ hasText: "Triwulan I (Jan–Mar)" });
    await tw1U2b.getByRole("button", { name: "Aktifkan lagi" }).click();
    await expect(tw1U2b).toContainText("Belum ada log");
  });
});
