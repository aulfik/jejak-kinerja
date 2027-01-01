import { test, expect } from "./uji";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { TAHUN_DEPAN, TAHUN_INI, ambilUserIdDariEmail, buatEmailUji, jalankanPsql, loginLewatUI, saldoKredit, siapkanRencanaViaUI } from "./helper";

// Keluaran psql berisi judul kolom dan garis; ambil baris angka pertama.
const angka = (sql: string) => Number(jalankanPsql(sql).split("\n").map((b) => b.trim()).find((b) => /^-?\d+$/.test(b)) ?? NaN);

// CSV gaya Excel lokal (titik koma, tanggal dd/mm/yyyy, judul kolom berbeda dari ekspor aplikasi).
const CSV = [
  "Tgl;Nama Kegiatan;Uraian;Jumlah;Satuan;Kode RHK",
  `03/11/${TAHUN_INI};Mengajar mata kuliah sesuai kurikulum;Perkuliahan pertemuan 5;2;SKS;U-1`,
  `04/11/${TAHUN_INI};Panitia kegiatan akademik fakultas;Rapat persiapan wisuda;1;Kegiatan;`,
  `05/01/${TAHUN_DEPAN};Mengajar awal semester genap;;;;`,
  "kemarin;Tanggal tidak dikenali;;;;",
  `03/11/${TAHUN_INI};Mengajar mata kuliah sesuai kurikulum;Baris berulang;2;SKS;U-1`,
].join("\r\n");

async function pdfLog(): Promise<Buffer> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const hal = pdf.addPage([595, 842]);
  const baris = [
    "LAPORAN LOG HARIAN PEGAWAI - CETAKAN E-KINERJA",
    `Nama: Dosen Contoh   NIP: 198501012010121001   Periode: November ${TAHUN_INI}`,
    "Tanggal | Kegiatan | Uraian | Jumlah | Satuan",
    `${TAHUN_INI}-11-10 | Membimbing skripsi mahasiswa teknik | Bimbingan bab dua | 1 | Kegiatan`,
    `${TAHUN_INI}-11-11 | Menguji seminar proposal mahasiswa | Seminar proposal tiga mahasiswa | 3 | Mahasiswa`,
    `${TAHUN_INI}-11-12 | Menyusun soal ujian tengah semester | Soal UTS Statistika | 1 | Dokumen`,
    "Dicetak dari sistem e-Kinerja untuk keperluan arsip pegawai. Halaman 1 dari 1.",
  ];
  baris.forEach((t, i) => hal.drawText(t, { x: 40, y: 800 - i * 22, size: 10, font }));
  return Buffer.from(await pdf.save());
}

test.describe("Skenario 20 — Impor massal log", () => {
  test("CSV: pemetaan, tebakan RHK, menunggu RHK, duplikat; ekspor diimpor ulang; PDF lewat AI", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "tabel pratinjau lebar; cukup di desktop");
    const email = buatEmailUji("impor-log");
    await loginLewatUI(page, email);
    await siapkanRencanaViaUI(page);
    const idPengguna = ambilUserIdDariEmail(email);
    const jumlahLog = () => angka(`select count(*) from public.logs where user_id = '${idPengguna}';`);

    await page.goto("/log");
    await page.getByRole("link", { name: "Impor" }).click();
    await expect(page).toHaveURL(/\/log\/impor$/);

    // 1. CSV gaya Excel.
    await page.getByLabel("Berkas CSV").setInputFiles({ name: "log.csv", mimeType: "text/csv", buffer: Buffer.from(CSV) });
    await expect(page.getByRole("heading", { name: "Pratinjau" })).toBeVisible();
    await expect(page.getByText(/5 baris: 4 siap, 1 kemungkinan duplikat \(tidak dicentang\), 1 perlu diperbaiki, 1 akan menunggu RHK/)).toBeVisible();
    await expect(page.getByLabel("RHK baris 2")).toHaveValue(/.+/); // panitia → ditebak
    await expect(page.getByText("RHK ditebak dari kata, periksa")).toBeVisible();
    await expect(page.getByText(`Menunggu RHK ${TAHUN_DEPAN}`)).toBeVisible();
    await expect(page.getByText(/Tanggal "kemarin" tidak dikenali/)).toBeVisible();
    await expect(page.getByText("Kemungkinan sudah tercatat")).toBeVisible();

    await page.getByRole("button", { name: "Simpan 3 log" }).click();
    await expect(page.getByText("3 log tersimpan.")).toBeVisible();
    await expect(page.getByText(/1 di antaranya menunggu RHK/)).toBeVisible();
    expect(jumlahLog()).toBe(3);
    expect(angka(`select count(*) from public.logs where user_id = '${idPengguna}' and menunggu_rhk;`)).toBe(1);

    // 2. Ekspor CSV aplikasi diimpor ulang: dikenali tanpa pemetaan manual, semuanya duplikat.
    const ekspor = await page.request.get(`/api/log/ekspor?tahun=${TAHUN_INI}`);
    await page.getByRole("button", { name: "Impor berkas lain" }).click();
    await page.getByLabel("Berkas CSV").setInputFiles({ name: "ekspor.csv", mimeType: "text/csv", buffer: await ekspor.body() });
    await expect(page.getByText(/2 baris: 2 siap, 2 kemungkinan duplikat/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Simpan 0 log" })).toBeDisabled();

    // 3. PDF dibaca AI (palsu di lingkungan uji), memotong kredit.
    const saldo = saldoKredit(email);
    await page.getByRole("tab", { name: /PDF e-Kinerja/ }).click();
    await page.getByLabel("Berkas PDF").setInputFiles({ name: "log.pdf", mimeType: "application/pdf", buffer: await pdfLog() });
    await expect(page.getByText(/Ditemukan 3 kegiatan/)).toBeVisible({ timeout: 60000 });
    await expect(page.getByText("Membimbing skripsi mahasiswa teknik")).toBeVisible();
    // Tanpa kode RHK: dipilih manual untuk baris yang belum tertebak.
    for (const pilih of await page.getByRole("combobox", { name: /^RHK baris/ }).all()) {
      if (!(await pilih.inputValue())) await pilih.selectOption({ index: 1 });
    }
    await page.getByRole("button", { name: "Simpan 3 log" }).click();
    await expect(page.getByText("3 log tersimpan.")).toBeVisible();
    expect(jumlahLog()).toBe(6);
    expect(angka(`select count(*) from public.ai_usage where user_id = '${idPengguna}' and fitur = 'impor_log';`)).toBe(1);
    expect(saldoKredit(email)).toBeLessThan(saldo);
  });
});
