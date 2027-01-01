import { test, expect } from "./uji";
import { TAHUN_INI, TAHUN_LALU, buatDrafSkpLokal, buatEmailUji, jalankanPsql, kepalaAsal, loginLewatUI, pindahTahunUI, siapkanRencanaViaUI } from "./helper";

test.describe("Skenario 23 — Gelombang 2: Tinjauan Ingatan & Arsip Tahunan", () => {
  test("tinjau ingatan lintas tahun, unduh arsip PDF/JSON ber-auth, dan daftar arsip di Akun", async ({
    page,
    browser,
  }) => {
    const email = buatEmailUji("g2");
    await loginLewatUI(page, email);
    await siapkanRencanaViaUI(page, { tahun: TAHUN_LALU });

    // Tambah dua ingatan tahun lalu: satu merujuk kode RHK + semester + tahun lama, satu sudah melewati berlaku_sampai.
    const res1 = await page.request.post("/api/ingatan", {
      headers: kepalaAsal(page),
      data: { jenis: "pelajaran", isi: `Rapat prodi dicatat di U-1 semester ganjil ${TAHUN_LALU}` },
    });
    expect(res1.ok()).toBe(true);
    const res2 = await page.request.post("/api/ingatan", {
      headers: kepalaAsal(page),
      data: {
        jenis: "pengguna",
        isi: "Jadwal kuliah TA 2025/2026 setiap Selasa",
        berlaku_sampai: "2020-01-01",
      },
    });
    expect(res2.ok()).toBe(true);

    // Sisipkan satu log tahun lalu agar arsip PDF & JSON memuat kegiatan.
    jalankanPsql(
      `insert into public.logs (user_id, rhk_id, tanggal, nama_aktivitas, deskripsi, kuantitas, satuan)
       select u.id, r.id, '${TAHUN_LALU}-04-14'::date, 'Mengajar Pengantar Statistika', 'Pertemuan ke-4 materi peluang', 2, 'Pertemuan'
       from auth.users u join public.rhk r on r.user_id = u.id and r.code = 'U-1'
       where u.email = '${email}'`,
    );

    // Beri jeda singkat supaya created_at rencana tahun ini > updated_at ingatan tahun lalu.
    await new Promise((r) => setTimeout(r, 150));

    // Impor Rencana SKP tahun berjalan.
    const imporTahunIni = await page.request.post("/api/impor/simpan", {
      headers: kepalaAsal(page),
      data: buatDrafSkpLokal(TAHUN_INI),
    });
    expect(imporTahunIni.ok()).toBe(true);

    // Pindah tahun aktif ke tahun berjalan lalu periksa halaman Rencana menampilkan callout tinjauan ingatan & tombol Arsip PDF.
    await pindahTahunUI(page, TAHUN_INI, "/rencana");
    await expect(page.getByRole("heading", { name: `Rencana SKP ${TAHUN_INI}` })).toBeVisible();
    await expect(page.getByRole("link", { name: "Arsip PDF" })).toHaveAttribute(
      "href",
      new RegExp(`^/api/arsip\\?tahun=${TAHUN_INI}&rencanaId=[0-9a-f-]+&format=pdf$`),
    );
    await expect(page.getByText(/butir ingatan asisten/i)).toBeVisible();

    // Tinjau ingatan di Pengaturan -> Asisten: kedua butir muncul di kotak #tinjau-ingatan.
    await page.goto("/pengaturan/asisten");
    const kotakTinjau = page.locator("#tinjau-ingatan");
    await expect(kotakTinjau).toBeVisible();
    await expect(kotakTinjau).toContainText(`Tinjau ingatan untuk ${TAHUN_INI}`);
    await expect(kotakTinjau).toContainText(`Rapat prodi dicatat di U-1 semester ganjil ${TAHUN_LALU}`);
    await expect(kotakTinjau).toContainText("Jadwal kuliah TA 2025/2026 setiap Selasa");

    // Tetap pakai item pertama, lalu Nonaktifkan item kedua -> kotak tinjau hilang & bertahan setelah reload.
    await kotakTinjau.locator("li").nth(0).getByRole("button", { name: "Tetap pakai" }).click();
    await expect(kotakTinjau.locator("li")).toHaveCount(1);
    await kotakTinjau.locator("li").nth(0).getByRole("button", { name: "Nonaktifkan" }).click();
    await expect(kotakTinjau).toHaveCount(0);

    await page.reload();
    await expect(page.locator("#tinjau-ingatan")).toHaveCount(0);

    // Verifikasi endpoint Arsip PDF dan JSON untuk akun login, serta 401 untuk tamu.
    const pdfRes = await page.request.get(`/api/arsip?tahun=${TAHUN_LALU}&format=pdf`);
    expect(pdfRes.status()).toBe(200);
    expect(pdfRes.headers()["content-type"]).toContain("application/pdf");
    const pdfBytes = await pdfRes.body();
    expect(pdfBytes.subarray(0, 5).toString("ascii")).toBe("%PDF-");

    const jsonRes = await page.request.get(`/api/arsip?tahun=${TAHUN_LALU}&format=json`);
    expect(jsonRes.status()).toBe(200);
    const jsonData = await jsonRes.json();
    expect(jsonData.tahun).toBe(TAHUN_LALU);
    expect(jsonData.logs.length).toBeGreaterThanOrEqual(1);

    const zipRes = await page.request.get(`/api/arsip?tahun=${TAHUN_LALU}&format=zip`);
    expect(zipRes.status()).toBe(200);
    expect(zipRes.headers()["content-type"]).toContain("application/zip");
    const zipBytes = await zipRes.body();
    expect(zipBytes.subarray(0, 4)).toEqual(Buffer.from([0x50, 0x4b, 0x03, 0x04]));

    const tamu = await browser.newContext();
    const resTamu = await tamu.request.get(`/api/arsip?tahun=${TAHUN_LALU}&format=pdf`);
    expect(resTamu.status()).toBe(401);
    const resTamuZip = await tamu.request.get(`/api/arsip?tahun=${TAHUN_LALU}&format=zip`);
    expect(resTamuZip.status()).toBe(401);
    await tamu.close();

    // Verifikasi seksi Arsip & Cadangan Data di Pengaturan -> Akun.
    await page.goto("/pengaturan/akun");
    await expect(page.getByRole("heading", { name: "Arsip & Cadangan Data" })).toBeVisible();
    await expect(page.getByText(`Tahun ${TAHUN_LALU}`)).toBeVisible();
    await expect(page.locator(`a[href="/api/arsip?tahun=${TAHUN_LALU}&format=pdf"]`)).toBeVisible();
    await expect(page.locator(`a[href="/api/arsip?tahun=${TAHUN_LALU}&format=zip"]`)).toBeVisible();
    await expect(page.locator(`a[href="/api/log/ekspor?tahun=${TAHUN_LALU}"]`)).toBeVisible();
    await expect(page.locator(`a[href="/api/arsip?tahun=${TAHUN_LALU}&format=json"]`)).toBeVisible();
  });
});
