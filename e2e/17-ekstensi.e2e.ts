import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { chromium, test, expect, type BrowserContext, type Page } from "@playwright/test";
import { TAHUN_INI, buatEmailUji, buatKlienNodePengguna, loginLewatUI, siapkanRencanaViaUI, MAILPIT_URL } from "./helper";

const APP = process.env.APP_URL || "http://localhost:3002";
const PORTAL = "https://osdm.kemdiktisaintek.go.id";
const FOLDER = "https://drive.google.com/drive/folders/folder-utama-uji";
const TEKS_REALISASI = "Terlaksana 2 sesi perkuliahan sesuai jadwal; Sumber data: presensi.";

function psql(sql: string): string {
  return execFileSync(
    "docker",
    ["exec", "supabase_db_jejak-kinerja", "psql", "-U", "postgres", "-d", "postgres", "-tA", "-c", sql],
    { encoding: "utf-8" },
  ).trim();
}

const hariIni = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

async function idPesan(email: string): Promise<string[]> {
  const res = await fetch(`${MAILPIT_URL}/api/v1/messages?limit=200`);
  const d = await res.json();
  return (d.messages ?? [])
    .filter((m: { To?: { Address?: string }[] }) => m.To?.some((t) => t.Address?.toLowerCase() === email.toLowerCase()))
    .map((m: { ID: string }) => m.ID);
}

/** Kode OTP dari email yang belum ada di `lama` (email login web sebelumnya diabaikan). */
async function kodeBaru(email: string, lama: Set<string>): Promise<string> {
  for (let i = 0; i < 50; i++) {
    const baru = (await idPesan(email)).find((id) => !lama.has(id));
    if (baru) {
      const msg = await (await fetch(`${MAILPIT_URL}/api/v1/message/${baru}`)).json();
      const kode = (msg.Text || msg.HTML || "").match(/\b(\d{6})\b/)?.[1];
      if (kode) return kode;
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error("Kode OTP baru tidak ditemukan");
}

async function masukLewatPopup(ctx: BrowserContext, idEkstensi: string, email: string): Promise<Page> {
  const popup = await ctx.newPage();
  await popup.goto(`chrome-extension://${idEkstensi}/popup.html`);
  await expect(popup.getByRole("button", { name: "Masuk dengan Google" })).toBeVisible();
  const lama = new Set(await idPesan(email));
  await popup.getByLabel("Email akun Jejak Kinerja").fill(email);
  await popup.getByRole("button", { name: "Kirim kode" }).click();
  await popup.getByLabel("Kode dari email").fill(await kodeBaru(email, lama));
  await popup.getByRole("button", { name: "Masuk", exact: true }).click();
  await expect(popup.getByText(`Masuk sebagai ${email}`)).toBeVisible();
  return popup;
}

/** Buka panel ekstensi di halaman portal (panel mengingat keadaan terbuka antar muat ulang). */
async function bukaPanel(page: Page) {
  const pemicu = page.getByRole("button", { name: "Jejak Kinerja", exact: true });
  await expect(pemicu).toBeVisible();
  if ((await pemicu.getAttribute("aria-expanded")) !== "true") await pemicu.click();
}

test.describe("Skenario 17 — Ekstensi pengisi formulir (Fase 4 langkah 4)", () => {
  test("login OTP, khusus berbayar, isi log dan realisasi tanpa menekan Simpan, tanda sudah di portal", async ({}, info) => {
    test.skip(info.project.name !== "desktop", "Ekstensi Chrome hanya untuk desktop.");

    // Tanpa token → 401 (API tidak bisa dipakai tanpa login ekstensi).
    expect((await fetch(`${APP}/api/ekstensi/data`)).status).toBe(401);
    expect((await fetch(`${APP}/api/ekstensi/data`, { headers: { Authorization: "Bearer palsu" } })).status).toBe(401);

    const dir = path.resolve("test-results/ekstensi-uji");
    execFileSync("node", ["scripts/bangun-ekstensi.cjs", "--keluar", dir], { env: { ...process.env, JK_APP_URL: APP } });
    const ctx = await chromium.launchPersistentContext("", {
      channel: "chromium",
      headless: true,
      baseURL: APP,
      args: [`--disable-extensions-except=${dir}`, `--load-extension=${dir}`],
    });
    try {
      let [sw] = ctx.serviceWorkers();
      if (!sw) sw = await ctx.waitForEvent("serviceworker");
      const idEkstensi = new URL(sw.url()).host;

      await ctx.route(`${PORTAL}/skp/pegawai/logharian/**`, (r) =>
        r.fulfill({ contentType: "text/html", body: fs.readFileSync("e2e/fixtures/portal-logharian.html", "utf-8") }),
      );
      await ctx.route(`${PORTAL}/skp/pegawai/evalperiodik/**`, (r) =>
        r.fulfill({ contentType: "text/html", body: fs.readFileSync("e2e/fixtures/portal-realisasi.html", "utf-8") }),
      );
      await ctx.route(`${PORTAL}/skp/pegawai/evalakhir/**`, (r) =>
        r.fulfill({ contentType: "text/html", body: fs.readFileSync("e2e/fixtures/portal-realisasi-akhir.html", "utf-8") }),
      );
      await ctx.route(`${PORTAL}/skp/pegawai/realisasikualitatif/**`, (r) =>
        r.fulfill({ contentType: "text/html", body: fs.readFileSync("e2e/fixtures/portal-realisasi-akhir.html", "utf-8") }),
      );
      const htmlRencana = fs.readFileSync("e2e/fixtures/portal-rencana.html", "utf-8");
      await ctx.route(`${PORTAL}/skp/pegawai/skpkualitatifjajf/**`, (r) =>
        r.fulfill({ contentType: "text/html", body: htmlRencana }),
      );
      await ctx.route(`${PORTAL}/skp/pegawai/skp/**`, (r) =>
        r.fulfill({ contentType: "text/html", body: htmlRencana }),
      );

      // Siapkan akun lewat web: Rencana SKP, dua log di triwulan berjalan, folder utama, satu realisasi.
      const email = buatEmailUji("ekstensi");
      const web = await ctx.newPage();
      await loginLewatUI(web, email);
      await siapkanRencanaViaUI(web);
      const hi = hariIni();
      const tw = Math.ceil(Number(hi.slice(5, 7)) / 3);
      const mulai = `${hi.slice(0, 4)}-${String((tw - 1) * 3 + 1).padStart(2, "0")}-01`;
      const kedua = mulai < hi ? `${mulai.slice(0, 8)}02` : mulai;
      const aktif = `from auth.users u join public.rhk r on r.user_id = u.id
        join public.rencana_skp s on s.id = r.rencana_id and s.status = 'aktif' where u.email = '${email}'`;
      psql(
        `insert into public.logs (user_id, rhk_id, tanggal, nama_aktivitas, deskripsi, kuantitas, satuan, created_at)
         select u.id, r.id, x.tgl::date, x.nama, x.desk, x.q, x.sat, x.ts ${aktif.replace("where", "cross join (values ('U-1', '" + mulai + "', 'Mengajar kelas A', 'Mengajar kelas A <pertemuan 3> selama dua jam', 2, 'Sesi', now()), ('U-2', '" + kedua + "', 'Menulis draf artikel', 'Menulis bagian metode draf artikel jurnal', 1, 'Draf', now() + interval '1 second')) as x(kode, tgl, nama, desk, q, sat, ts) where r.code = x.kode and")}`,
      );
      psql(`update public.profiles set folder_drive_utama = '${FOLDER}' where id = (select id from auth.users where email = '${email}')`);
      psql(
        `insert into public.realisasi (user_id, rhk_id, periode, tahun, teks)
         select u.id, r.id, 'TW${tw}', s.tahun, '${TEKS_REALISASI}' ${aktif} and r.code = 'U-1'`,
      );
      const TEKS_REALISASI_TAHUNAN = `Terlaksana perkuliahan penuh satu tahun akademik ${TAHUN_INI}; Sumber data: presensi`;
      psql(
        `insert into public.realisasi (user_id, rhk_id, periode, tahun, teks)
         select u.id, r.id, 'Tahunan', s.tahun, '${TEKS_REALISASI_TAHUNAN}' ${aktif} and r.code = 'U-1'`,
      );

      // 1. Login di popup; belum pernah membeli paket kredit → ditolak.
      const popup = await masukLewatPopup(ctx, idEkstensi, email);
      await expect(popup.getByRole("status")).toContainText("sudah membeli paket kredit");
      await expect(popup.getByRole("button", { name: "Beli paket kredit" })).toBeVisible();
      await expect(popup.locator("#form-catat-cepat")).toBeHidden();

      const portal = await ctx.newPage();
      await portal.goto(`${PORTAL}/skp/pegawai/logharian/cal`);
      await bukaPanel(portal);
      await expect(portal.getByText("Ekstensi untuk akun yang sudah membeli paket kredit.")).toBeVisible();
      await expect(portal.getByRole("button", { name: "Beli paket kredit" })).toBeVisible();

      // 2. Admin mencatat pembelian paket kredit → data termuat.
      psql(`select public.admin_tambah_kredit('${email}', 2000, 49000, 'uji ekstensi')`);
      await popup.getByRole("button", { name: "Sinkronkan" }).click();
      await expect(popup.getByRole("status")).toContainText(/Saldo 2\.\d{3} kredit/);
      await expect(popup.getByRole("status")).toContainText("2 log (0 sudah di portal)");
      await expect(popup.locator("#form-catat-cepat")).toBeVisible();

      await portal.reload();
      await bukaPanel(portal);
      await expect(portal.getByText("Log 1/2")).toBeVisible();
      await expect(portal.getByText("Tidak resmi")).toBeVisible();

      // 3. Isi formulir: membuka modal portal dan mengisi semua kolom, tanpa menekan Simpan.
      await portal.getByRole("button", { name: "Isi formulir" }).click();
      await expect(portal.locator("#modalTambah")).toBeVisible();
      await expect(portal.locator("#create_tanggal")).toHaveValue(mulai);
      await expect(portal.locator("#create_aktivitas")).toHaveValue("Mengajar kelas A");
      await expect(portal.locator("#create_deskripsi")).toHaveValue("Mengajar kelas A <pertemuan 3> selama dua jam");
      await expect(portal.locator("#modalTambah .note-editable")).toHaveText("Mengajar kelas A <pertemuan 3> selama dua jam");
      await expect(portal.locator("#create_indikator")).toHaveValue("kualitatif_9002"); // indikator U-1
      await expect(portal.locator("#create_kuantitas_output")).toHaveValue("2");
      await expect(portal.locator("#create_satuan_output")).toHaveValue("Sesi");
      await expect(portal.locator("#create_link")).toHaveValue(FOLDER);
      await portal.waitForTimeout(500);
      expect(await portal.evaluate(() => (window as unknown as { __simpan: unknown[] }).__simpan.length)).toBe(0);

      // 4. Pengguna menekan Simpan sendiri → ekstensi bertanya → tandai sudah masuk → pindah ke log 2.
      await portal.locator("#tombol-simpan-portal").click();
      await expect(portal.getByText("Sudah tersimpan di portal?")).toBeVisible();
      await portal.getByRole("button", { name: "Tandai sudah masuk" }).click();
      await expect(portal.getByText("Log 2/2")).toBeVisible();
      expect(
        psql(`select count(*) from public.logs l join auth.users u on u.id = l.user_id where u.email = '${email}' and l.diinput_portal_at is not null`),
      ).toBe("1");

      // 5. Alt+F mengisi log 2; Batal → "Belum" → tidak ditandai.
      await portal.locator("body").click();
      await portal.keyboard.press("Alt+KeyF");
      await expect(portal.locator("#create_aktivitas")).toHaveValue("Menulis draf artikel");
      await expect(portal.locator("#create_indikator")).toHaveValue("kualitatif_9003"); // indikator U-2
      await portal.locator("#tombol-batal-portal").click();
      await portal.getByRole("button", { name: "Belum" }).click();
      expect(
        psql(`select count(*) from public.logs l join auth.users u on u.id = l.user_id where u.email = '${email}' and l.diinput_portal_at is not null`),
      ).toBe("1");

      // 6. Tanda terlihat di halaman Log web.
      await web.goto(`/log?tw=TW${tw}`);
      await expect(web.getByText("Sudah di portal").first()).toBeVisible();
      await expect(web.getByText("Sudah di portal")).toHaveCount(1);

      // 7. Realisasi: RHK dikenali dari judul formulir dan teks tersimpan diisi.
      const real = await ctx.newPage();
      await real.goto(`${PORTAL}/skp/pegawai/evalperiodik/index`);
      await bukaPanel(real);
      await real.getByRole("tab", { name: "Realisasi" }).click();
      await real.getByRole("button", { name: "Isi Realisasi 1" }).click();
      await expect(real.getByText("Formulir realisasi: U-1")).toBeVisible();
      await real.getByRole("button", { name: "Isi realisasi", exact: true }).click();
      await expect(real.locator("#isi_realisasi_realisasi")).toHaveValue(TEKS_REALISASI);
      await expect(real.locator("#isi_realisasi_link")).toHaveValue(FOLDER);
      await real.getByRole("button", { name: "Tutup", exact: true }).click();
      await real.getByRole("button", { name: "Isi Realisasi Asing" }).click();
      await expect(real.getByText("RHK pada formulir ini tidak dikenali")).toBeVisible();
      await real.getByRole("button", { name: "Tutup", exact: true }).click();

      // 8. Keamanan API: token A tidak bisa menandai log milik B; masukan tidak valid ditolak.
      const { sesi } = (await sw.evaluate(() =>
        (globalThis as unknown as { chrome: { storage: { local: { get: (k: string) => Promise<object> } } } }).chrome.storage.local.get("sesi"),
      )) as { sesi: { akses: string } };
      const emailB = buatEmailUji("ekstensi-lain");
      const { user: userB } = await buatKlienNodePengguna(emailB);
      const logB = psql(
        `insert into public.logs (user_id, is_holiday, tanggal, nama_aktivitas, deskripsi)
         values ('${userB.id}', true, '${mulai}', 'Cuti', 'Cuti tahunan pengguna lain') returning id`,
      ).split("\n")[0];
      const kepala = { Authorization: `Bearer ${sesi.akses}`, "Content-Type": "application/json" };
      const curang = await fetch(`${APP}/api/ekstensi/tandai`, { method: "POST", headers: kepala, body: JSON.stringify({ logId: logB, sudah: true }) });
      expect(curang.status).toBe(404);
      expect(psql(`select coalesce(diinput_portal_at::text, 'kosong') from public.logs where id = '${logB}'`)).toBe("kosong");
      const salah = await fetch(`${APP}/api/ekstensi/tandai`, { method: "POST", headers: kepala, body: JSON.stringify({ logId: "x", sudah: "ya" }) });
      expect(salah.status).toBe(400);
      const dataA = await (await fetch(`${APP}/api/ekstensi/data?tw=TW${tw}`, { headers: kepala })).json();
      expect(dataA.logs.map((l: { id: string }) => l.id)).not.toContain(logB);
      expect(dataA.logs).toHaveLength(2);
      expect((await fetch(`${APP}/api/ekstensi/impor/log`, { method: "POST", headers: { Origin: APP } })).status).toBe(401);
      const curangImpor = await fetch(`${APP}/api/ekstensi/impor/log`, {
        method: "POST",
        headers: kepala,
        body: JSON.stringify({
          sumber: "modal",
          perbaruiId: logB,
          baris: [{ tanggal: mulai, rhkId: null, isHoliday: true, namaAktivitas: "Retas", deskripsi: "Percobaan ubah milik pengguna lain" }],
        }),
      });
      expect(curangImpor.status).toBe(404);
      const linkBahaya = await fetch(`${APP}/api/ekstensi/impor/log`, {
        method: "POST",
        headers: kepala,
        body: JSON.stringify({
          sumber: "modal",
          baris: [{ tanggal: mulai, rhkId: null, isHoliday: false, namaAktivitas: "XSS", deskripsi: "Uji validasi tautan berbahaya", linkBukti: "javascript:alert(1)" }],
        }),
      });
      expect(linkBahaya.status).toBe(400);
      expect((await fetch(`${APP}/api/ekstensi/impor/rhk`, { method: "POST", headers: { Origin: APP } })).status).toBe(401);
      expect((await fetch(`${APP}/api/ekstensi/impor/realisasi`, { method: "POST", headers: { Origin: APP } })).status).toBe(401);
      const rhkUserB = psql(`insert into public.rencana_skp (user_id, tahun, versi, status, dokumen) values ('${userB.id}', ${TAHUN_INI}, 1, 'aktif', '{}') returning id`).split("\n")[0];
      const rhkIdB = psql(`insert into public.rhk (user_id, rencana_id, urutan, code, jenis, title, short_title) values ('${userB.id}', '${rhkUserB}', 1, 'U-1', 'Utama', 'RHK B', 'RHK B') returning id`).split("\n")[0];
      const curangReal = await fetch(`${APP}/api/ekstensi/impor/realisasi`, {
        method: "POST",
        headers: kepala,
        body: JSON.stringify({ tahun: TAHUN_INI, periode: `TW${tw}`, items: [{ rhkId: rhkIdB, teks: "Curang" }] }),
      });
      expect(curangReal.status).toBe(404);

      // 8b. Status sinkron Jejak Kinerja ↔ OSDM, Dialog Peringatan Impor, deteksi #modalUbah, dan pindai kalender OSDM.
      await expect(portal.getByText("Status Sinkron Jejak Kinerja ↔ OSDM")).toBeVisible();
      await expect(portal.getByText("Belum sinkron")).toBeVisible();

      await portal.locator("#tombol-buka-ubah").click();
      await expect(portal.getByText("Log portal terdeteksi")).toBeVisible();
      await expect(portal.getByText("Belum di Jejak Kinerja", { exact: true })).toBeVisible();
      await portal.getByRole("button", { name: "Impor log ini ke Jejak Kinerja" }).click();
      // Dialog Peringatan Impor muncul; tes batal dulu lalu konfirmasi.
      await expect(portal.getByRole("alertdialog", { name: "Peringatan Impor" })).toBeVisible();
      await portal.getByRole("button", { name: "Batal", exact: true }).click();
      await expect(portal.getByText("Impor dibatalkan.")).toBeVisible();
      await portal.getByRole("button", { name: "Impor log ini ke Jejak Kinerja" }).click();
      await portal.getByRole("button", { name: "Ya, Impor Log" }).click();
      await expect(portal.getByText("Log berhasil diimpor ke Jejak Kinerja.")).toBeVisible();
      expect(
        psql(`select count(*) from public.logs l join auth.users u on u.id = l.user_id where u.email = '${email}' and l.nama_aktivitas = 'Review Kurikulum Prodi' and l.diinput_portal_at is not null`),
      ).toBe("1");

      // Ubah kuantitas di modal portal → ekstensi mendeteksi perbedaan → perbarui via dialog peringatan.
      await portal.locator("#update_kuantitas_output").fill("3");
      await portal.locator("#update_kuantitas_output").dispatchEvent("change");
      await expect(portal.getByText("Perbedaan portal vs Jejak Kinerja")).toBeVisible();
      await portal.getByRole("button", { name: "Perbarui Jejak Kinerja" }).click();
      await expect(portal.getByRole("alertdialog", { name: "Peringatan Impor" })).toBeVisible();
      await portal.getByRole("button", { name: "Ya, Perbarui Jejak Kinerja" }).click();
      await expect(portal.getByText("Log Jejak Kinerja diperbarui dari formulir portal.")).toBeVisible();
      expect(
        psql(`select kuantitas::int from public.logs l join auth.users u on u.id = l.user_id where u.email = '${email}' and l.nama_aktivitas = 'Review Kurikulum Prodi'`),
      ).toBe("3");

      // Tutup modal → buka blok sinkronisasi → pindai kalender OSDM → pratinjau → dialog peringatan → impor 2 event (1 kerja menunggu RHK, 1 libur).
      await portal.locator("#tombol-tutup-ubah").click();
      const tombolSinkronBlok = portal.getByRole("button", { name: /Status Sinkron Jejak Kinerja ↔ OSDM/ });
      if ((await tombolSinkronBlok.getAttribute("aria-expanded")) !== "true") await tombolSinkronBlok.click();
      await expect(portal.getByText("Deteksi Kalender OSDM")).toBeVisible();
      await portal.getByRole("button", { name: "Pindai kalender OSDM → Impor" }).click();
      await expect(portal.getByText("Impor dari Kalender OSDM")).toBeVisible();
      await expect(portal.getByText("Seminar Proposal Mahasiswa")).toBeVisible();
      await expect(portal.getByText("Belum Terisi")).toHaveCount(0);
      await portal.getByRole("button", { name: /Impor \d+ log terpilih/ }).click();
      await expect(portal.getByRole("alertdialog", { name: "Peringatan Impor" })).toBeVisible();
      await portal.getByRole("button", { name: /Ya, Impor \d+ Log/ }).click();
      await expect(portal.getByRole("status")).toContainText("2 log diimpor");
      expect(
        psql(`select count(*) from public.logs l join auth.users u on u.id = l.user_id where u.email = '${email}' and l.nama_aktivitas = 'Seminar Proposal Mahasiswa' and l.menunggu_rhk = true and l.diinput_portal_at is not null`),
      ).toBe("1");
      expect(
        psql(`select count(*) from public.logs l join auth.users u on u.id = l.user_id where u.email = '${email}' and l.nama_aktivitas = 'Libur / Cuti' and l.is_holiday = true`),
      ).toBe("1");

      // 8c. Impor RHK & Realisasi TW dari tabel OSDM + cek status sinkron DB ↔ OSDM.
      await real.reload();
      await bukaPanel(real);
      await real.getByRole("tab", { name: "Realisasi" }).click();
      await expect(real.getByText(`Status Sinkron TW${tw} Jejak Kinerja ↔ OSDM`)).toBeVisible();
      await real.getByRole("button", { name: "Impor RHK dari tabel OSDM" }).click();
      await expect(real.getByRole("alertdialog", { name: "Peringatan Impor" })).toBeVisible();
      await real.getByRole("button", { name: /Ya, Impor \d+ RHK/ }).click();
      await expect(real.getByRole("status")).toContainText("3 RHK berhasil diimpor");
      expect(
        psql(`select count(*) from public.rhk r join public.rencana_skp s on s.id = r.rencana_id join auth.users u on u.id = r.user_id where u.email = '${email}' and s.status = 'aktif'`),
      ).toBe("3");

      await real.getByRole("button", { name: `Impor Realisasi TW${tw} dari OSDM` }).click();
      await expect(real.getByRole("alertdialog", { name: "Peringatan Impor" })).toBeVisible();
      await real.getByRole("button", { name: /Ya, Impor \d+ Realisasi/ }).click();
      await expect(real.getByRole("status")).toContainText(`realisasi TW${tw} diimpor`);
      await expect(real.getByText("✓ Sinkron", { exact: true })).toBeVisible();
      expect(
        psql(`select count(*) from public.realisasi x join auth.users u on u.id = x.user_id where u.email = '${email}' and x.periode = 'TW${tw}' and x.teks like '%Tersusun draf artikel ilmiah%'`),
      ).toBe("1");

      // 8c-2. Evaluasi Akhir Tahunan: auto-deteksi tab Realisasi + periode Tahunan, isi & impor realisasi Tahunan.
      const akhirPage = await ctx.newPage();
      await akhirPage.goto(`${PORTAL}/skp/pegawai/realisasikualitatif/tahunan`);
      await bukaPanel(akhirPage);
      await expect(akhirPage.getByRole("tab", { name: "Realisasi" })).toHaveAttribute("aria-selected", "true");
      await expect(akhirPage.getByRole("button", { name: "Pilih periode" })).toContainText("Tahunan");
      await expect(akhirPage.getByText("Status Sinkron Tahunan Jejak Kinerja ↔ OSDM")).toBeVisible();
      await akhirPage.getByRole("button", { name: "Isi Realisasi Akhir 1" }).click();
      await expect(akhirPage.getByText("Formulir realisasi: U-1")).toBeVisible();
      // Pastikan focus trap modal Bootstrap 4 tidak menghalangi interaksi dropdown periode kustom di panel ekstensi.
      await akhirPage.getByRole("button", { name: "Pilih periode" }).click();
      await akhirPage.getByRole("option", { name: /^TW4 / }).click();
      await expect(akhirPage.getByText("Status Sinkron TW4 Jejak Kinerja ↔ OSDM")).toBeVisible();
      await akhirPage.getByRole("button", { name: "Pilih periode" }).click();
      await akhirPage.getByRole("option", { name: /^Tahunan / }).click();
      await expect(akhirPage.getByText("Status Sinkron Tahunan Jejak Kinerja ↔ OSDM")).toBeVisible();
      await expect(akhirPage.getByText("Formulir realisasi: U-1")).toBeVisible();
      await akhirPage.getByRole("button", { name: "Isi realisasi", exact: true }).click();
      await expect(akhirPage.locator("#isi_realisasi_realisasi")).toHaveValue(TEKS_REALISASI_TAHUNAN);
      await expect(akhirPage.locator("#isi_realisasi_link")).toHaveValue(FOLDER);
      await akhirPage.getByRole("button", { name: "Tutup", exact: true }).click();
      await akhirPage.getByRole("button", { name: "Impor Realisasi Tahunan dari OSDM" }).click();
      await expect(akhirPage.getByRole("alertdialog", { name: "Peringatan Impor" })).toBeVisible();
      await akhirPage.getByRole("button", { name: /Ya, Impor \d+ Realisasi/ }).click();
      await expect(akhirPage.getByRole("status")).toContainText("realisasi Tahunan diimpor");
      await expect(akhirPage.getByText("✓ Sinkron", { exact: true })).toBeVisible();
      expect(
        psql(`select count(*) from public.realisasi x join auth.users u on u.id = x.user_id where u.email = '${email}' and x.periode = 'Tahunan' and x.teks like '%Terbit 1 artikel ilmiah akhir tahun 2026%'`),
      ).toBe("1");
      await akhirPage.close();

      // 8d. Tab Rencana SKP OSDM: sinkronisasi in-place (menjaga RHK lokal & realisasi, redaksi NIP) + impor tahun baru.
      const rencanaPage = await ctx.newPage();
      await rencanaPage.goto(`${PORTAL}/skp/pegawai/skpkualitatifjajf/index`);
      await bukaPanel(rencanaPage);
      await expect(rencanaPage.getByRole("tab", { name: "Rencana" })).toHaveAttribute("aria-selected", "true");
      await expect(rencanaPage.getByText(`Rencana SKP ${hi.slice(0, 4)} (Kualitatif)`)).toBeVisible();
      await rencanaPage.getByRole("button", { name: "Bandingkan & Pilih" }).click();
      await expect(rencanaPage.getByText("Identitas, Perilaku BerAKHLAK & Lampiran")).toBeVisible();
      await expect(rencanaPage.getByText("Hanya Jejak Kinerja")).toBeVisible();
      await expect(rencanaPage.getByText("Tidak dihapus otomatis")).toBeVisible();

      await rencanaPage.getByRole("button", { name: /Impor Terpilih/ }).click();
      await expect(rencanaPage.getByRole("alertdialog", { name: "Peringatan Impor" })).toBeVisible();
      await rencanaPage.getByRole("button", { name: "Ya, Impor Terpilih" }).click();
      await expect(rencanaPage.getByRole("status")).toContainText("diperbarui");

      expect(
        psql(`select count(*) from public.rhk r join public.rencana_skp s on s.id = r.rencana_id join auth.users u on u.id = r.user_id where u.email = '${email}' and s.tahun = ${Number(hi.slice(0, 4))} and s.status = 'aktif'`),
      ).toBe("4");
      expect(
        psql(`select count(*) from public.rhk r join public.rencana_skp s on s.id = r.rencana_id join auth.users u on u.id = r.user_id where u.email = '${email}' and s.tahun = ${Number(hi.slice(0, 4))} and s.status = 'aktif' and r.title like '%kepanitiaan seminar%'`),
      ).toBe("1");
      expect(
        psql(`select coalesce(s.dokumen->'pejabatPenilai'->>'nama', '') || '|' || coalesce(s.dokumen->'pejabatPenilai'->>'nip', 'NULL') || '|' || coalesce(s.dokumen->'pegawai'->>'nip', 'NULL') || '|' || jsonb_array_length(s.dokumen->'perilaku') from public.rencana_skp s join auth.users u on u.id = s.user_id where u.email = '${email}' and s.tahun = ${Number(hi.slice(0, 4))} and s.status = 'aktif'`),
      ).toBe("Prof. Hendra Kusuma, Ph.D.|NULL|NULL|7");
      expect(
        psql(`select count(*) from public.realisasi x join auth.users u on u.id = x.user_id where u.email = '${email}' and x.periode = 'TW${tw}' and x.teks like '%Tersusun draf artikel ilmiah%'`),
      ).toBe("1");

      // Membuka tahun baru yang belum punya Rencana SKP di DB → tab Rencana tetap terbuka dan bisa impor langsung.
      const tahunBerikut = Number(hi.slice(0, 4)) + 1;
      await rencanaPage.goto(`${PORTAL}/skp/pegawai/skpkualitatifjajf/index?tahun=${tahunBerikut}`);
      await bukaPanel(rencanaPage);
      await expect(rencanaPage.getByRole("button", { name: `Impor 3 RHK ke ${tahunBerikut}` })).toBeVisible();
      await rencanaPage.getByRole("button", { name: `Impor 3 RHK ke ${tahunBerikut}` }).click();
      await expect(rencanaPage.getByRole("alertdialog", { name: "Peringatan Impor" })).toBeVisible();
      await rencanaPage.getByRole("button", { name: /Ya, Impor 3 RHK/ }).click();
      await expect(rencanaPage.getByRole("status")).toContainText("3 RHK berhasil diimpor");
      expect(
        psql(`select count(*) from public.rhk r join public.rencana_skp s on s.id = r.rencana_id join auth.users u on u.id = r.user_id where u.email = '${email}' and s.tahun = ${tahunBerikut} and s.status = 'aktif'`),
      ).toBe("3");

      // 9. Keluar menghapus sesi dan cache; panel meminta masuk lagi.
      await popup.reload();
      await popup.getByRole("button", { name: "Keluar" }).click();
      await expect(popup.getByLabel("Email akun Jejak Kinerja")).toBeVisible();
      const tersimpan = await sw.evaluate(() =>
        (globalThis as unknown as { chrome: { storage: { local: { get: (k: null) => Promise<object> } } } }).chrome.storage.local.get(null),
      );
      expect(Object.keys(tersimpan)).toEqual([]);
      await portal.reload();
      await bukaPanel(portal);
      await expect(portal.getByText("Masuk dulu lewat ikon ekstensi")).toBeVisible();
    } finally {
      await ctx.close();
    }
  });
});
