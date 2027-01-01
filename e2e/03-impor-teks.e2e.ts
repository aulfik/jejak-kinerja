import { test, expect } from "./uji";
import { TAHUN_INI, buatEmailUji, loginLewatUI } from "./helper";

test.describe("Skenario 3 — Impor lewat Tempel Teks", () => {
  test("impor lewat tempel teks, ubah shortTitle, simpan, dan tampil 4 RHK di halaman Rencana", async ({
    page,
  }) => {
    const email = buatEmailUji("impor");
    await loginLewatUI(page, email);

    await page.goto("/rencana/impor");

    // Pilih tab "Tempel teks"
    const tabTeks = page.locator('button[role="tab"]:has-text("Tempel teks")');
    await tabTeks.click();

    // Teks rekaan minimal 200 karakter
    const teksRekaan = `
      RENCANA SASARAN KINERJA PEGAWAI (SKP) TAHUN ${TAHUN_INI}
      Nama Pegawai: Dosen Contoh, M.T. NIP: 198501012010121001. Pangkat/Gol: Penata / III/c.
      Jabatan: Lektor. Unit Kerja: Jurusan Teknik Elektro.
      Pejabat Penilai: Dekan Contoh. Periode: 1 Januari ${TAHUN_INI} s.d. 31 Desember ${TAHUN_INI}.
      RHK UTAMA:
      1. Terlaksananya proses belajar mengajar mata kuliah sesuai kurikulum yang berlaku (Penugasan dari Ketua Jurusan). Target: 12 SKS. Indikator: Jumlah SKS terlaksana.
      2. Terlaksananya penelitian dan publikasi artikel ilmiah pada jurnal nasional terakreditasi (Penugasan dari Ketua Jurusan). Target: 1 Artikel. Indikator: Jumlah artikel terbit.
      3. Terlaksananya pengabdian kepada masyarakat yang bermanfaat bagi mitra (Penugasan dari Ketua Jurusan). Target: 1 Kegiatan. Indikator: Laporan kegiatan pengabdian.
      RHK TAMBAHAN:
      1. Terlaksananya tugas sebagai panitia kegiatan akademik tingkat fakultas (Penugasan dari Dekan). Target: 1 SK. Indikator: Jumlah kepanitiaan.
    `;
    expect(teksRekaan.trim().length).toBeGreaterThanOrEqual(200);

    await page.fill("textarea#teks", teksRekaan);

    // Tombol baca aktif
    const tombolBaca = page.locator('button[type="submit"]:has-text("Baca Rencana SKP")');
    await expect(tombolBaca).toBeEnabled();
    await tombolBaca.click();

    // Layar tinjau tampil
    await expect(page.locator("text=Periksa hasil bacaan")).toBeVisible({ timeout: 90000 });

    // Ubah shortTitle pada RHK pertama
    const inputShortTitle = page.locator('label:has-text("Judul pendek") input').first();
    await expect(inputShortTitle).toBeVisible();
    await inputShortTitle.fill("Pengajaran Mata Kuliah (Disesuaikan)");

    // Simpan
    const tombolSimpan = page.locator('button:has-text("Sudah benar, simpan")');
    await tombolSimpan.click();

    // Berpindah ke /rencana
    await page.waitForURL((url) => url.pathname === "/rencana", { timeout: 15000 });

    // Halaman Rencana SKP menampilkan 4 RHK
    await expect(page.locator("text=U-1")).toBeVisible();
    await expect(page.locator("text=U-2")).toBeVisible();
    await expect(page.locator("text=U-3")).toBeVisible();
    await expect(page.locator("text=T-1")).toBeVisible();
    await expect(page.locator("text=Pengajaran Mata Kuliah (Disesuaikan)")).toBeVisible();
  });

  test("sunting hasil bacaan, jendela peringatan saat pindah halaman, simpan draf, lalu lanjutkan dan setujui", async ({
    page,
  }) => {
    const email = buatEmailUji("impor-draf");
    await loginLewatUI(page, email);

    await page.goto("/rencana/impor");
    await page.locator('button[role="tab"]:has-text("Tempel teks")').click();

    const teksRekaan = `
      RENCANA SASARAN KINERJA PEGAWAI (SKP) TAHUN ${TAHUN_INI}
      Nama Pegawai: Dosen Contoh, M.T.
      Pejabat Penilai: Dekan Contoh. Periode: 1 Januari ${TAHUN_INI} s.d. 31 Desember ${TAHUN_INI}.
      RHK UTAMA:
      1. Terlaksananya proses belajar mengajar mata kuliah sesuai kurikulum yang berlaku (Penugasan dari Ketua Jurusan). Target: 12 SKS. Indikator: Jumlah SKS terlaksana.
      2. Terlaksananya penelitian dan publikasi artikel ilmiah pada jurnal nasional terakreditasi (Penugasan dari Ketua Jurusan). Target: 1 Artikel. Indikator: Jumlah artikel terbit.
      3. Terlaksananya pengabdian kepada masyarakat yang bermanfaat bagi mitra (Penugasan dari Ketua Jurusan). Target: 1 Kegiatan. Indikator: Laporan kegiatan pengabdian.
      RHK TAMBAHAN:
      1. Terlaksananya tugas sebagai panitia kegiatan akademik tingkat fakultas (Penugasan dari Dekan). Target: 1 SK. Indikator: Jumlah kepanitiaan.
    `;
    await page.fill("textarea#teks", teksRekaan);
    await page.locator('button[type="submit"]:has-text("Baca Rencana SKP")').click();
    await expect(page.locator("text=Periksa hasil bacaan")).toBeVisible({ timeout: 25000 });

    // Sunting kartu Periksa hasil bacaan lalu Simpan ke pratinjau.
    await page.getByRole("button", { name: "Sunting" }).click();
    await page.getByLabel("Jabatan").fill("Lektor Kepala");
    await page.getByLabel("Unit kerja").fill("Fakultas Ilmu Komputer");
    await page.getByLabel("Evaluasi").selectOption("triwulanan");
    await page.getByRole("button", { name: "Simpan", exact: true }).click();
    await expect(page.getByText("Perubahan hasil bacaan diterapkan ke pratinjau.")).toBeVisible();
    await expect(page.getByText("Lektor Kepala")).toBeVisible();
    await expect(page.getByText("Fakultas Ilmu Komputer")).toBeVisible();

    // Coba pindah ke halaman lain sebelum menyetujui -> muncul dialog peringatan + pilih Simpan sebagai draf.
    await page.getByRole("link", { name: "Aktivitas & notifikasi" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Rencana SKP belum disimpan & disetujui")).toBeVisible();
    await dialog.getByRole("button", { name: "Simpan sebagai draf" }).click();

    await page.waitForURL((url) => url.pathname === "/aktivitas", { timeout: 15000 });

    // Kembali ke /rencana/impor -> pulihkan draf dan selesaikan penyimpanan.
    await page.goto("/rencana/impor");
    await expect(page.getByText("Ada draf Rencana SKP yang belum disetujui")).toBeVisible();
    await page.getByRole("button", { name: "Lanjutkan periksa" }).click();
    await expect(page.getByText("Lektor Kepala")).toBeVisible();

    await page.locator('button:has-text("Sudah benar, simpan")').click();
    await page.waitForURL((url) => url.pathname === "/rencana", { timeout: 15000 });
    await expect(page.locator("text=U-1")).toBeVisible();
  });
});
