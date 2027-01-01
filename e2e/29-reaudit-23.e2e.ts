import { execFileSync } from "node:child_process";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const EMAIL_DASAR = "reaudit23-uji";
const emailUntukProyek = (proyek: string) => `${EMAIL_DASAR}-${proyek}@example.com`;
const MAILPIT_URL = process.env.MAILPIT_URL || "http://127.0.0.1:54324";
const CONTAINER_DB = "supabase_db_jejak-kinerja";

function jalankanPsql(sql: string): string {
  return execFileSync(
    "docker",
    ["exec", CONTAINER_DB, "psql", "-U", "postgres", "-d", "postgres", "-t", "-A", "-c", sql],
    { encoding: "utf8" },
  ).trim();
}

async function ambilOtpMailpit(email: string): Promise<string> {
  for (let i = 0; i < 30; i += 1) {
    const res = await fetch(`${MAILPIT_URL}/api/v1/messages`);
    if (res.ok) {
      const daftar = (await res.json()) as {
        messages?: Array<{ ID: string; To?: Array<{ Address?: string }> }>;
      };
      const pesan = daftar.messages?.find((m) =>
        m.To?.some((t) => t.Address?.toLowerCase() === email.toLowerCase()),
      );
      if (pesan) {
        const detailRes = await fetch(`${MAILPIT_URL}/api/v1/message/${pesan.ID}`);
        if (detailRes.ok) {
          const detail = (await detailRes.json()) as { Text?: string; HTML?: string };
          const cocok = (detail.Text || detail.HTML || "").match(/\b(\d{6})\b/);
          if (cocok) return cocok[1];
        }
      }
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Kode OTP Mailpit tidak ditemukan untuk ${email}`);
}

async function hapusPesanMailpit(email: string): Promise<void> {
  const res = await fetch(`${MAILPIT_URL}/api/v1/messages`).catch(() => null);
  if (!res?.ok) return;
  const daftar = (await res.json().catch(() => null)) as {
    messages?: Array<{ ID: string; To?: Array<{ Address?: string }> }>;
  } | null;
  const ids = (daftar?.messages ?? [])
    .filter((m) => m.To?.some((t) => t.Address?.toLowerCase() === email.toLowerCase()))
    .map((m) => m.ID);
  if (ids.length > 0) {
    await fetch(`${MAILPIT_URL}/api/v1/messages`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ IDs: ids }),
    }).catch(() => undefined);
  }
}

async function cekKontrasAxe(page: Page, konteks?: string) {
  let builder = new AxeBuilder({ page }).withRules(["color-contrast"]);
  if (konteks) builder = builder.include(konteks);
  const hasil = await builder.analyze();
  const berat = hasil.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical",
  );
  expect(
    berat,
    `Pelanggaran kontras Axe: ${JSON.stringify(berat.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.html) })))}`,
  ).toEqual([]);
}

async function hitungRasioKontras(page: Page, selector: string): Promise<number> {
  return page.evaluate((sel) => {
    const el = Array.from(document.querySelectorAll(sel)).find(
      (node) => node.getBoundingClientRect().width > 0,
    );
    if (!el) throw new Error(`Elemen tidak ditemukan: ${sel}`);
    const parseRgb = (warna: string): [number, number, number] => {
      const m = warna.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      if (!m) return [255, 255, 255];
      return [Number(m[1]), Number(m[2]), Number(m[3])];
    };
    const luminansi = ([r, g, b]: [number, number, number]) => {
      const u = [r, g, b].map((c) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * u[0] + 0.7152 * u[1] + 0.0722 * u[2];
    };
    const fg = parseRgb(getComputedStyle(el).color);
    let bgEl: Element | null = el;
    let bg: [number, number, number] = [255, 255, 255];
    while (bgEl) {
      const bgStr = getComputedStyle(bgEl).backgroundColor;
      if (bgStr && !bgStr.endsWith(", 0)") && bgStr !== "transparent") {
        bg = parseRgb(bgStr);
        break;
      }
      bgEl = bgEl.parentElement;
    }
    const l1 = luminansi(fg);
    const l2 = luminansi(bg);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }, selector);
}

test.describe("REAUDIT-23: verifikasi UI, filter RHK, dan aksesibilitas", () => {
  const rhk1Id = "11111111-1111-4111-8111-111111111101";
  const rhk2Id = "11111111-1111-4111-8111-111111111102";

  test.beforeAll(async () => {
    for (const p of ["desktop", "ponsel"]) {
      const email = emailUntukProyek(p);
      await hapusPesanMailpit(email);
      jalankanPsql(`DELETE FROM public.admin_users WHERE email = '${email}';`);
      jalankanPsql(`DELETE FROM auth.users WHERE lower(email) = '${email}';`);
    }
  });

  test.afterAll(async () => {
    for (const p of ["desktop", "ponsel"]) {
      const email = emailUntukProyek(p);
      jalankanPsql(`DELETE FROM public.admin_users WHERE email = '${email}';`);
      jalankanPsql(`DELETE FROM auth.users WHERE lower(email) = '${email}';`);
      await hapusPesanMailpit(email);
    }
  });

  test("gelembung simulasi suara di /selamat-datang lolos kontras dan tanpa pelanggaran Axe", async ({ page }, info) => {
    await page.goto("/selamat-datang");
    await expect(page.locator("#ekosistem-telegram")).toBeVisible();

    const rasio = await hitungRasioKontras(page, "#ekosistem-telegram .bg-blue-600 p");
    expect(rasio).toBeGreaterThanOrEqual(4.5);

    await cekKontrasAxe(page);
    await page.screenshot({
      path: `/tmp/reaudit-23-selamat-datang-${info.project.name}.png`,
      fullPage: false,
    });
  });

  test("badge jumlah log di sidebar /demo/log memenuhi kontras >= 4.5 dan bebas pelanggaran Axe", async ({ page }, info) => {
    await page.goto("/demo/log");
    const tombolJelajahi = page.getByRole("button", { name: "Jelajahi sendiri" });
    if (await tombolJelajahi.isVisible({ timeout: 2000 }).catch(() => false)) {
      await tombolJelajahi.click();
    }
    await expect(page.getByRole("heading", { name: /Log Harian/i })).toBeVisible();

    if (info.project.name === "ponsel") {
      await page.getByRole("button", { name: "Buka sidebar" }).click();
    }
    const badgeSelector = 'aside a[href="/demo/log"] span.tabular-nums';
    await expect(page.locator(`${badgeSelector}:visible`)).toBeVisible();

    const rasio = await hitungRasioKontras(page, badgeSelector);
    expect(rasio).toBeGreaterThanOrEqual(4.5);

    await cekKontrasAxe(page);
    await page.screenshot({
      path: `/tmp/reaudit-23-demo-log-${info.project.name}.png`,
      fullPage: false,
    });
  });

  test("alur Beranda -> /log?rhk=<id>, fallback ?rhk_id=, PilihTahun, NavAdmin, dan DashboardToken lolos verifikasi", async ({ page }, info) => {
    const emailUji = emailUntukProyek(info.project.name);
    await hapusPesanMailpit(emailUji);
    await page.goto("/masuk");
    await page.getByLabel("Alamat email").fill(emailUji);
    await page.getByRole("button", { name: "Kirim kode" }).click();
    await expect(page.locator("#kode-otp")).toBeVisible();

    const kode = await ambilOtpMailpit(emailUji);
    await page.locator("#kode-otp").fill(kode);
    await page.getByRole("button", { name: "Masuk", exact: true }).click();
    await page.waitForURL((u) => !u.pathname.startsWith("/masuk"));

    const userId = jalankanPsql(`SELECT id FROM auth.users WHERE lower(email) = '${emailUji}' LIMIT 1;`);
    expect(userId).toMatch(/^[0-9a-f-]{36}$/);

    // Seed rencana SKP 2026, 2 RHK, 3 log, hak admin, dan 1 baris ai_usage agar seluruh elemen REAUDIT-23 tampil.
    const rencanaId = info.project.name === "desktop" ? "22222222-2222-4222-8222-222222222201" : "22222222-2222-4222-8222-222222222202";
    const r1 = info.project.name === "desktop" ? rhk1Id : "11111111-1111-4111-8111-111111111103";
    const r2 = info.project.name === "desktop" ? rhk2Id : "11111111-1111-4111-8111-111111111104";
    jalankanPsql(`
      INSERT INTO public.admin_users (email, catatan)
      VALUES ('${emailUji}', 'uji reaudit-23')
      ON CONFLICT (email) DO NOTHING;

      DELETE FROM public.rencana_skp WHERE user_id = '${userId}' AND tahun = 2026;
      INSERT INTO public.rencana_skp (id, user_id, tahun, versi, status, periode_evaluasi, dokumen)
      VALUES ('${rencanaId}', '${userId}', 2026, 1, 'aktif', 'triwulanan', '{"periode":"Januari - Desember 2026"}'::jsonb);

      INSERT INTO public.rhk (id, user_id, rencana_id, urutan, code, jenis, title, short_title, default_satuan)
      VALUES
        ('${r1}', '${userId}', '${rencanaId}', 1, 'U-1', 'Utama', 'Melaksanakan pengajaran mata kuliah semester berjalan', 'Pengajaran MK', 'Pertemuan'),
        ('${r2}', '${userId}', '${rencanaId}', 2, 'U-2', 'Utama', 'Melaksanakan bimbingan akademik mahasiswa', 'Bimbingan Akademik', 'Kegiatan')
      ON CONFLICT (id) DO NOTHING;

      DELETE FROM public.logs WHERE user_id = '${userId}';
      INSERT INTO public.logs (user_id, rhk_id, tanggal, nama_aktivitas, deskripsi, kuantitas, satuan, is_holiday, menunggu_rhk)
      VALUES
        ('${userId}', '${r1}', '2026-12-10', 'Aktivitas Khusus RHK Pertama', 'Melaksanakan perkuliahan tatap muka pertemuan awal sesuai RPS.', 1, 'Pertemuan', false, false),
        ('${userId}', '${r2}', '2026-12-11', 'Aktivitas Khusus RHK Kedua', 'Melaksanakan bimbingan akademik mahasiswa semester genap.', 1, 'Kegiatan', false, false);

      DELETE FROM public.ai_usage WHERE user_id = '${userId}';
      INSERT INTO public.ai_usage (user_id, fitur, model, input_tokens, output_tokens, cache_read_tokens, tagih, penyedia, provider_request_id, status_panggilan, durasi_ms, saluran)
      VALUES ('${userId}', 'log', 'river-uji', 120, 45, 0, false, 'river', NULL, 'sukses', 420, 'web');
    `);

    // 1. Beranda: PilihTahun aria-label + dropdown kontras + tautan RHK ke /log?rhk=<id>
    await page.goto("/");
    const tombolTahun = page.locator('button[aria-label^="Pilih tahun SKP "]');
    await expect(tombolTahun).toBeVisible();
    const ariaTahun = await tombolTahun.getAttribute("aria-label");
    expect(ariaTahun).toBe("Pilih tahun SKP 2026");

    await tombolTahun.click();
    await expect(page.getByRole("menu", { name: "Daftar tahun SKP" })).toBeVisible();
    await cekKontrasAxe(page);
    await page.screenshot({
      path: `/tmp/reaudit-23-beranda-${info.project.name}.png`,
      fullPage: false,
    });
    await page.keyboard.press("Escape");

    const tautanRhk1 = page.locator(`a[href="/log?rhk=${r1}"]`);
    await expect(tautanRhk1).toBeVisible();
    await tautanRhk1.click();

    // 2. /log?rhk=<r1> hanya menampilkan log RHK pertama
    await page.waitForURL((u) => u.pathname === "/log" && u.searchParams.get("rhk") === r1);
    await expect(page.getByText("Aktivitas Khusus RHK Pertama").locator("visible=true").first()).toBeVisible();
    await expect(page.getByText("Aktivitas Khusus RHK Kedua")).toHaveCount(0);
    await page.screenshot({
      path: `/tmp/reaudit-23-log-filter-${info.project.name}.png`,
      fullPage: false,
    });

    // Fallback ?rhk_id= di saring-log.ts
    await page.goto(`/log?rhk_id=${r2}`);
    await expect(page.getByText("Aktivitas Khusus RHK Kedua").locator("visible=true").first()).toBeVisible();
    await expect(page.getByText("Aktivitas Khusus RHK Pertama")).toHaveCount(0);

    // 3. /admin/token: NavAdmin aria-label + 3 sel tabel DashboardToken kontras
    await page.goto("/admin/token");
    await expect(page.getByRole("heading", { name: /Token & Biaya River AI/i })).toBeVisible();

    const navLinks = page.locator('nav[aria-label="Bagian admin"] a');
    const jumlahNav = await navLinks.count();
    expect(jumlahNav).toBe(5);
    for (let i = 0; i < jumlahNav; i += 1) {
      const label = await navLinks.nth(i).getAttribute("aria-label");
      expect(label && label.trim().length > 0).toBe(true);
    }

    if (info.project.name === "desktop") {
      await expect(
        page.getByRole("region", { name: "Log audit request AI", exact: true }).getByText("420 ms"),
      ).toBeVisible();
    } else {
      await expect(page.getByText("river-uji", { exact: true })).toBeVisible();
    }
    await cekKontrasAxe(page);
    await page.screenshot({
      path: `/tmp/reaudit-23-admin-token-${info.project.name}.png`,
      fullPage: false,
    });
  });
});
