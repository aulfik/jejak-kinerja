import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { chromium, test, expect, type BrowserContext, type Page } from "@playwright/test";
import { TAHUN_INI, buatEmailUji, loginLewatUI, MAILPIT_URL } from "./helper";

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

test.describe("Skenario 30 — Ekstensi adaptor e-Kinerja BKN", () => {
  test("sinkron SKP, isi rencana aksi, eviden (ambil + isi realisasi <=45/255 + isi bukti dukung), dan keamanan GET/HEAD", async ({}, info) => {
    test.skip(info.project.name !== "desktop", "Ekstensi Chrome hanya untuk desktop.");

    const dir = path.resolve("test-results/ekstensi-bkn-uji");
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

      const tahunStr = String(TAHUN_INI);
      const htmlSpa = fs.readFileSync("e2e/fixtures/bkn-skp.html", "utf-8").replaceAll("2026", tahunStr);
      const htmlRa = fs.readFileSync("e2e/fixtures/bkn-rencana-aksi.html", "utf-8").replaceAll("2026", tahunStr);
      const htmlEv = fs.readFileSync("e2e/fixtures/bkn-eviden.html", "utf-8").replaceAll("2026", tahunStr);

      await ctx.route(`${PORTAL_BKN}/**`, (r) => {
        const req = r.request();
        logRequestBkn.push({ method: req.method().toUpperCase(), url: req.url() });
        const url = req.url();
        if (url.includes("/rencana_aksi")) return r.fulfill({ contentType: "text/html", body: htmlRa });
        if (url.includes("/eviden")) return r.fulfill({ contentType: "text/html", body: htmlEv });
        return r.fulfill({ contentType: "text/html", body: htmlSpa });
      });

      const email = buatEmailUji("ekstensi-bkn");
      const web = await ctx.newPage();
      await loginLewatUI(web, email);
      psql(`select public.admin_tambah_kredit('${email}', 2000, 49000, 'uji ekstensi bkn')`);

      await masukLewatPopup(ctx, idEkstensi, email);

      // 1. Sinkron SKP BKN
      const page = await ctx.newPage();
      await page.goto(`${PORTAL_BKN}/skp/9001`);
      await bukaPanel(page);
      await expect(page.getByRole("button", { name: "Sinkronkan SKP BKN" })).toBeVisible();
      await page.getByRole("button", { name: "Sinkronkan SKP BKN" }).click();
      await expect(page.getByText(/Sinkron SKP BKN berhasil: 2 RHK terbaca/)).toBeVisible();

      const cekRencana = psql(
        `select portal || '|' || coalesce(eksternal_id, '') from public.rencana_skp s
         join auth.users u on u.id = s.user_id
         where u.email = '${email}' and s.status = 'aktif'`,
      );
      expect(cekRencana).toBe("bkn|9001");

      const cekRhk = psql(
        `select count(*) from public.rhk r
         join public.rencana_skp s on s.id = r.rencana_id
         join auth.users u on u.id = s.user_id
         where u.email = '${email}' and r.rhk_pimpinan is not null and jsonb_array_length(r.indikator_terstruktur) > 0`,
      );
      expect(cekRhk).toBe("2");

      // 2. Rencana Aksi (navigasi SPA via pushState tanpa full reload)
      psql(
        `insert into public.rencana_aksi (user_id, rhk_id, periode, tahun, urutan, deskripsi, target)
         select u.id, r.id, 'B01', ${TAHUN_INI}, 1, 'Menyusun rekap layanan kepegawaian Januari', '1 Laporan'
         from auth.users u
         join public.rencana_skp s on s.user_id = u.id and s.status = 'aktif' and s.portal = 'bkn'
         join public.rhk r on r.rencana_id = s.id and r.code = 'U-1'
         where u.email = '${email}'`,
      );

      await page.getByRole("link", { name: "Rencana Aksi" }).click();
      await expect(page).toHaveURL(`${PORTAL_BKN}/skp/9001/penilaian/301/rencana_aksi`);
      await page.getByRole("button", { name: "Muat ulang" }).click();
      await expect(page.getByText("Menyusun rekap layanan kepegawaian Januari")).toBeVisible();

      await page.getByRole("button", { name: "Isi ke portal" }).first().click();
      await expect(page.locator("#modal-ra")).toHaveClass(/show/);
      await expect(page.locator('input[name="deskripsi"]')).toHaveValue("Menyusun rekap layanan kepegawaian Januari");
      await expect(page.locator('input[name="target"]')).toHaveValue("1 Laporan");
      const vueRa = await page.evaluate(() => (window as unknown as { __vueState: Record<string, string> }).__vueState);
      expect(vueRa.deskripsi).toBe("Menyusun rekap layanan kepegawaian Januari");
      expect(vueRa.target).toBe("1 Laporan");
      expect(await page.locator("#btn-ok-ra").getAttribute("data-terklik")).toBe("0");

      await page.locator("#btn-tutup-ra").click();
      await expect(page.getByText("Sudah tersimpan di portal?")).toBeVisible();
      await page.getByRole("button", { name: "Ya", exact: true }).click();
      await expect(page.getByText(/Rencana Aksi ditandai sudah tersimpan di portal/)).toBeVisible();
      expect(
        psql(
          `select count(*) from public.rencana_aksi ra join auth.users u on u.id = ra.user_id
           where u.email = '${email}' and ra.diinput_portal_at is not null`,
        ),
      ).toBe("1");

      // 3. Eviden (navigasi SPA via pushState tanpa full reload)
      await page.getByRole("link", { name: "Eviden" }).click();
      await expect(page).toHaveURL(`${PORTAL_BKN}/skp/9001/penilaian/301/eviden`);
      await expect(page.getByText(`${TAHUN_INI}-02-10`)).toBeVisible();
      await expect(page.getByText(/12 laporan selesai/)).toBeVisible();
      await expect(page.getByText(/Rekap Layanan Januari/)).toBeVisible();
      await expect(page.getByText(/Pertahankan ketepatan waktu/)).toBeVisible();

      // 3a. Ambil dari portal
      await page.getByRole("button", { name: "Ambil dari portal" }).click();
      await expect(page.getByText(/Berhasil mengambil dari portal:/)).toBeVisible();
      const cekRealPortal = psql(
        `select re.teks || '|' || coalesce(re.sumber_data, '') || '|' || coalesce(re.umpan_balik_atasan, '')
         from public.realisasi re
         join auth.users u on u.id = re.user_id
         where u.email = '${email}' and re.periode = 'B01' and re.tahun = ${TAHUN_INI}`,
      );
      expect(cekRealPortal).toBe("12 laporan selesai|SIA|Pertahankan ketepatan waktu");
      expect(
        psql(
          `select count(*) from public.bukti_dukung bd join auth.users u on u.id = bd.user_id
           where u.email = '${email}' and bd.periode = 'B01' and bd.tahun = ${TAHUN_INI}`,
        ),
      ).toBe("2");

      // Siapkan teks realisasi > 45 dan sumber_data valid (<=255 karena DB punya CHECK constraint realisasi_sumber_data_check)
      // serta reset diinput_portal_at untuk menguji pengisian & pemotongan aman ke <=45/<=255.
      const teksPanjang = "Terlaksana kegiatan layanan administrasi kepegawaian bulan Januari tepat waktu";
      const sumberValid = `Sistem Informasi Kepegawaian Terpadu - Rekapitulasi Bulanan Layanan Administrasi Kepegawaian Januari ${TAHUN_INI}`;
      psql(
        `update public.realisasi re set teks = '${teksPanjang}', sumber_data = '${sumberValid}', diinput_portal_at = null
         from auth.users u where u.id = re.user_id and u.email = '${email}' and re.periode = 'B01'`,
      );
      psql(
        `update public.bukti_dukung bd set diinput_portal_at = null
         from auth.users u where u.id = bd.user_id and u.email = '${email}' and bd.periode = 'B01'`,
      );

      await page.getByRole("button", { name: "Muat ulang" }).click();
      await expect(page.getByText(/2 tautan \(0 sudah di portal\)/)).toBeVisible();

      // 3b. Isi realisasi (wajib <=45 / <=255 dan Simpan tidak terklik)
      await page.getByRole("button", { name: "Isi realisasi" }).first().click();
      await expect(page.locator("#modal-realisasi")).toHaveClass(/show/);
      const valReal = await page.locator('input[name="realisasi"]').inputValue();
      const valSumber = await page.locator('input[name="sumber_data"]').inputValue();
      expect(valReal.length).toBeGreaterThan(0);
      expect(valReal.length).toBeLessThanOrEqual(45);
      expect(valSumber.length).toBeGreaterThan(0);
      expect(valSumber.length).toBeLessThanOrEqual(255);
      expect(await page.locator("#btn-simpan-real").getAttribute("data-terklik")).toBe("0");
      await expect(page.getByText(/Realisasi dipendekkan dari .*batas BKN 45/i)).toBeVisible();

      await page.locator("#btn-tutup-real").click();
      await expect(page.getByText("Sudah tersimpan di portal?")).toBeVisible();
      await page.getByRole("button", { name: "Ya", exact: true }).click();
      await expect(page.getByText(/Realisasi ditandai sudah tersimpan di portal/)).toBeVisible();
      expect(
        psql(
          `select count(*) from public.realisasi re join auth.users u on u.id = re.user_id
           where u.email = '${email}' and re.periode = 'B01' and re.diinput_portal_at is not null`,
        ),
      ).toBe("1");

      // 3c. Isi bukti dukung (Simpan tidak terklik)
      await page.getByRole("button", { name: "Isi bukti dukung" }).first().click();
      await expect(page.locator("#modal-bukti")).toHaveClass(/show/);
      await expect(page.locator("#ev-nama-1")).not.toHaveValue("");
      await expect(page.locator("#ev-url-1")).toHaveValue(/https:\/\/drive\.google\.com\/file\/d\/bukti-/);
      await expect(page.locator("#ev-nama-2")).not.toHaveValue("");
      await expect(page.locator("#ev-url-2")).toHaveValue(/https:\/\/drive\.google\.com\/file\/d\/bukti-/);
      expect(await page.locator("#btn-simpan-bukti").getAttribute("data-terklik")).toBe("0");

      await page.locator("#btn-tutup-bukti").click();
      await expect(page.getByText("Sudah tersimpan di portal?")).toBeVisible();
      await page.getByRole("button", { name: "Ya", exact: true }).click();
      await expect(page.getByText(/2 bukti dukung ditandai sudah tersimpan di portal/)).toBeVisible();
      expect(
        psql(
          `select count(*) from public.bukti_dukung bd join auth.users u on u.id = bd.user_id
           where u.email = '${email}' and bd.periode = 'B01' and bd.diinput_portal_at is not null`,
        ),
      ).toBe("2");

      // 4. Keamanan: seluruh permintaan ke kinerja.bkn.go.id hanya GET/HEAD
      expect(logRequestBkn.length).toBeGreaterThan(0);
      const mutasi = logRequestBkn.filter((r) => !["GET", "HEAD"].includes(r.method));
      expect(mutasi).toEqual([]);
    } finally {
      await ctx.close();
    }
  });
});
