import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { chromium, test, expect, type BrowserContext, type Page } from "@playwright/test";
import { TAHUN_INI, buatEmailUji, loginLewatUI, tanggalHariIniJakarta, MAILPIT_URL } from "./helper";

const NAMA_BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const APP = process.env.APP_URL || "http://localhost:3000";
const PORTAL_BKN = "https://kinerja.bkn.go.id";

function psql(sql: string): string {
  return execFileSync(
    "docker",
    ["exec", "supabase_db_jejak-kinerja", "psql", "-U", "postgres", "-d", "postgres", "-tA", "-c", sql],
    { encoding: "utf-8" },
  ).trim();
}

async function idPesan(email: string): Promise<string[]> {
  const res = await fetch(`${MAILPIT_URL}/api/v1/messages?limit=200`);
  const d = await res.json();
  return (d.messages ?? [])
    .filter((m: { To?: { Address?: string }[] }) => m.To?.some((t) => t.Address?.toLowerCase() === email.toLowerCase()))
    .map((m: { ID: string }) => m.ID);
}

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

async function bukaPanel(page: Page) {
  const pemicu = page.getByRole("button", { name: "Jejak Kinerja", exact: true });
  await expect(pemicu).toBeVisible();
  if ((await pemicu.getAttribute("aria-expanded")) !== "true") await pemicu.click();
}

test.describe("Skenario 31 — Ekstensi Progress Harian e-Kinerja BKN", () => {
  test("mengisi seluruh field Progress Harian, menghormati #is_selesai, tidak menekan Simpan, dan hanya GET/HEAD", async ({}, info) => {
    test.skip(info.project.name !== "desktop", "Ekstensi Chrome hanya untuk desktop.");

    const dir = path.resolve("test-results/ekstensi-kh-uji");
    execFileSync("node", ["scripts/bangun-ekstensi.cjs", "--keluar", dir], { env: { ...process.env, JK_APP_URL: APP } });

    const ctx = await chromium.launchPersistentContext("", {
      channel: "chromium",
      headless: true,
      baseURL: APP,
      args: [`--disable-extensions-except=${dir}`, `--load-extension=${dir}`],
    });

    const logRequestBkn: { method: string; url: string }[] = [];

    try {
      let [sw] = ctx.serviceWorkers();
      if (!sw) sw = await ctx.waitForEvent("serviceworker");
      const idEkstensi = new URL(sw.url()).host;

      const tgl = tanggalHariIniJakarta();
      const blnNum = Number(tgl.slice(5, 7));
      const kodePeriode = `B${String(blnNum).padStart(2, "0")}`;
      const namaBulan = NAMA_BULAN[blnNum - 1];
      const tahunStr = String(TAHUN_INI);
      const htmlSkp = fs.readFileSync("e2e/fixtures/bkn-skp.html", "utf-8").replaceAll("2026", tahunStr);
      const htmlKh = fs
        .readFileSync("e2e/fixtures/bkn-kinerja-harian.html", "utf-8")
        .replaceAll("2026", tahunStr)
        .replaceAll("Juli", namaBulan);

      await ctx.route(`${PORTAL_BKN}/**`, (r) => {
        const req = r.request();
        logRequestBkn.push({ method: req.method().toUpperCase(), url: req.url() });
        if (req.url().includes("/kinerja_harian/")) {
          return r.fulfill({ contentType: "text/html", body: htmlKh });
        }
        return r.fulfill({ contentType: "text/html", body: htmlSkp });
      });

      const email = buatEmailUji("ekstensi-kh");
      const web = await ctx.newPage();
      await loginLewatUI(web, email);
      psql(`select public.admin_tambah_kredit('${email}', 2000, 49000, 'uji progress harian')`);
      await masukLewatPopup(ctx, idEkstensi, email);

      // 1. Sinkron SKP BKN
      const page = await ctx.newPage();
      await page.goto(`${PORTAL_BKN}/skp/9001`);
      await bukaPanel(page);
      await page.getByRole("button", { name: "Sinkronkan SKP BKN" }).click();
      await expect(page.getByText(/Sinkron SKP BKN berhasil: 2 RHK terbaca/)).toBeVisible();

      // 2. Siapkan Rencana Aksi & Log bulan berjalan (tidak melebihi hari ini)
      psql(
        `insert into public.rencana_aksi (user_id, rhk_id, periode, tahun, urutan, deskripsi, target)
         select u.id, r.id, '${kodePeriode}', ${TAHUN_INI}, 1, 'Menyusun rekap layanan kepegawaian ${namaBulan}', '1 Laporan'
         from auth.users u
         join public.rencana_skp s on s.user_id = u.id and s.status = 'aktif' and s.portal = 'bkn'
         join public.rhk r on r.rencana_id = s.id and r.code = 'U-1'
         where u.email = '${email}'`,
      );
      psql(
        `insert into public.logs (user_id, rhk_id, tanggal, nama_aktivitas, deskripsi, kuantitas, satuan, link_bukti, is_holiday)
         select u.id, r.id, '${tgl}'::date, 'Rekap layanan ${namaBulan}', 'Menyusun rekap layanan kepegawaian minggu berjalan', 2, 'Laporan', 'https://drive.google.com/file/d/kh-bulan', false
         from auth.users u
         join public.rencana_skp s on s.user_id = u.id and s.status = 'aktif' and s.portal = 'bkn'
         join public.rhk r on r.rencana_id = s.id and r.code = 'U-1'
         where u.email = '${email}'`,
      );

      // 3. Buka halaman Progress Harian /kinerja_harian/9001/<bulan>/0
      await page.goto(`${PORTAL_BKN}/kinerja_harian/9001/${blnNum}/0`);
      await bukaPanel(page);
      await page.getByRole("button", { name: "Muat ulang" }).click();
      await expect(page.getByText(`Rekap layanan ${namaBulan}`)).toBeVisible();
      await expect(page.getByRole("button", { name: "Isi ke portal" })).toBeVisible();

      // 3a. Pengisian default: #is_selesai tetap false
      await page.getByRole("button", { name: "Isi ke portal" }).click();
      await expect(page.locator("#kegiatan_harian")).toHaveValue("Menyusun rekap layanan kepegawaian minggu berjalan");
      await expect(page.locator("#rencana_aksi")).toHaveValue("ra-1");
      await expect(page.locator("#tanggal")).toHaveValue(tgl);
      await expect(page.locator("#jam_mulai")).toHaveValue("08:00");
      await expect(page.locator("#jam_selesai")).toHaveValue("16:00");
      await expect(page.locator("#sumber_data")).toHaveValue("https://drive.google.com/file/d/kh-bulan");
      await expect(page.locator("#realisasi")).toHaveValue("2");
      await expect(page.locator("#bukti_dukung")).toHaveValue("https://drive.google.com/file/d/kh-bulan");
      await expect(page.locator("#is_selesai")).not.toBeChecked();

      // 3b. Pengguna mencentang #is_selesai di panel → ikut tercentang saat diisi ulang
      await page.getByLabel(/SELESAI RENCANA AKSI PERIODE INI \(#is_selesai\)/).check();
      await page.getByRole("button", { name: "Isi ke portal" }).click();
      await expect(page.locator("#is_selesai")).toBeChecked();

      // Pastikan tombol Simpan portal tidak pernah ditekan otomatis
      expect(await page.evaluate(() => (window as unknown as { __simpanDitekan: boolean }).__simpanDitekan)).toBe(false);

      // Pastikan DB belum ditandai otomatis, lalu tandai lewat tombol manual panel
      expect(
        psql(
          `select count(*) from public.logs l join auth.users u on u.id = l.user_id where u.email = '${email}' and l.diinput_portal_at is not null`,
        ),
      ).toBe("0");

      await page.getByRole("button", { name: "Tandai sudah di portal" }).click();
      await expect(page.getByText("Log ditandai sudah tersimpan di portal.")).toBeVisible();
      expect(
        psql(
          `select count(*) from public.logs l join auth.users u on u.id = l.user_id where u.email = '${email}' and l.diinput_portal_at is not null`,
        ),
      ).toBe("1");

      // 4. Keamanan: semua request ke kinerja.bkn.go.id hanya GET/HEAD
      expect(logRequestBkn.length).toBeGreaterThan(0);
      const mutasi = logRequestBkn.filter((r) => !["GET", "HEAD"].includes(r.method));
      expect(mutasi).toEqual([]);
    } finally {
      await ctx.close();
    }
  });
});
