import { test, expect } from "./uji";
import AxeBuilder from "@axe-core/playwright";
import { TAHUN_DEPAN, buatDrafSkpLokal, buatEmailUji, kepalaAsal, loginLewatUI, pindahTahunUI } from "./helper";

// Log tahun berikutnya dicatat sebelum Rencana SKP tahun itu ada → menunggu RHK → Rencana dimasukkan → petakan.
// Memakai tahun setelah tahun berjalan supaya tidak bergantung pada tanggal hari ini.
test.describe("Skenario 18 — Petakan log menunggu RHK (transisi tahun Fase 2)", () => {
  test("log menunggu dipetakan lewat tebakan, usulan AI, dan Terapkan", async ({ page }) => {
    const email = buatEmailUji("petakan");
    await loginLewatUI(page, email);

    const tahunPertama = TAHUN_DEPAN;
    const tahunKedua = TAHUN_DEPAN + 1;

    for (const [tanggal, nama] of [
      [`${tahunPertama}-01-04`, "Mengajar mata kuliah sesuai kurikulum"],
      [`${tahunPertama}-01-05`, "Menghadiri upacara hari jadi kampus"],
    ]) {
      const res = await page.request.post("/api/log", {
        headers: kepalaAsal(page),
        data: {
          tanggal,
          rhkId: null,
          namaAktivitas: nama,
          deskripsi: `${nama} terlaksana.`,
          kuantitas: 1,
          satuan: "Kegiatan",
          dokumenPendukung: [],
          isHoliday: false,
        },
      });
      expect(res.ok()).toBeTruthy();
    }

    // Sebelum Rencana tahunPertama ada: belum bisa dipetakan.
    await page.goto(`/log/petakan?tahun=${tahunPertama}`);
    await expect(page.getByText(`Rencana SKP ${tahunPertama} belum dimasukkan`)).toBeVisible();

    const imp = await page.request.post("/api/impor/simpan", {
      headers: kepalaAsal(page),
      data: buatDrafSkpLokal(tahunPertama),
    });
    expect(imp.ok()).toBeTruthy();

    await page.goto(`/log/petakan?tahun=${tahunPertama}`);
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("heading", { name: `Pilih & Tinjau RHK (${tahunPertama})` })).toBeVisible();
    const pilihan = page.getByRole("combobox", { name: /^RHK untuk/ });
    await expect(pilihan).toHaveCount(2);
    const pilihanMengajar = page.getByRole("combobox", { name: /RHK untuk Mengajar mata kuliah/ });
    const pilihanUpacara = page.getByRole("combobox", { name: /RHK untuk Menghadiri upacara/ });
    // Tebakan kata: "mata kuliah sesuai kurikulum" → U-1; upacara → belum dipilih.
    await expect(pilihanMengajar.locator("option:checked")).toHaveText(/^U-1/);
    await expect(pilihanUpacara).toHaveValue("");

    // Hanya isi halaman baru; kontras kerangka aplikasi (sidebar, header, tombol biru pustaka UI) dicatat terpisah.
    const axe = await new AxeBuilder({ page }).include("main li").analyze();
    const berat = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(berat.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(" ")} ${n.failureSummary ?? ""}`))).toEqual([]);

    await page.getByRole("button", { name: "Usulkan dengan AI" }).click();
    await expect(page.getByRole("status")).toContainText("AI mengusulkan RHK");

    await pilihanUpacara.selectOption({ index: 1 });
    await page.getByRole("button", { name: "Terapkan (2)" }).click();
    await expect(page.getByText(`Semua log kerja ${tahunPertama} sudah terhubung ke RHK.`)).toBeVisible();

    await page.goto("/log?tw=semua&jenis=Menunggu");
    await expect(page.getByText("masih menunggu RHK")).toHaveCount(0);

    // Uji hubungkan log individual & per bulan aktif dengan AI di tampilan Daftar dan Kalender (tahunKedua).
    const buatRes = await page.request.post("/api/log", {
      headers: kepalaAsal(page),
      data: {
        tanggal: `${tahunKedua}-01-10`,
        rhkId: null,
        namaAktivitas: "Mengajar praktikum beton",
        deskripsi: "Pendampingan praktikum laboratorium bahan beton",
        kuantitas: 2,
        satuan: "Sesi",
        dokumenPendukung: [],
        isHoliday: false,
      },
    });
    expect(buatRes.ok()).toBeTruthy();

    const imp28 = await page.request.post("/api/impor/simpan", {
      headers: kepalaAsal(page),
      data: buatDrafSkpLokal(tahunKedua),
    });
    expect(imp28.ok()).toBeTruthy();

    await pindahTahunUI(page, tahunKedua, "/log?tw=TW1");
    await expect(page.getByText("Menunggu RHK").first()).toBeVisible();
    await page.getByRole("button", { name: "Hubungkan dengan RHK" }).first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: "Usulkan dengan AI" }).click();
    await expect(page.getByText(/AI mengusulkan RHK/)).toBeVisible();
    await page.getByRole("button", { name: /Simpan Hubungan RHK/ }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // Tampilan Kalender menampilkan penanda RHK & tombol Hubungkan RHK Bulan Ini (AI).
    await page.goto(`/log?tampilan=kalender&bulan=${tahunKedua}-01`);
    await expect(page.getByRole("button", { name: new RegExp(`Hubungkan RHK Januari ${tahunKedua} \\(AI\\)`) })).toBeVisible();
  });
});
