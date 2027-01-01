import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { expect, type Page } from "@playwright/test";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";

function bacaEnv(): Record<string, string | undefined> {
  const p = path.resolve(process.cwd(), ".env.local");
  const content = fs.existsSync(p) ? fs.readFileSync(p, "utf-8") : "";
  const map: Record<string, string> = {};
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx !== -1) {
      map[trimmed.slice(0, idx)] = trimmed.slice(idx + 1);
    }
  }
  return { ...map, ...process.env };
}

/** Env gabungan: .env.local (dibaca juga oleh server dev di folder yang sama) lalu env proses. */
export const env = bacaEnv();
export const URL_SB = env.NEXT_PUBLIC_SUPABASE_URL || "http://127.0.0.1:54321";
export const KEY_SB = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "";
export const MAILPIT_URL = env.MAILPIT_URL || "http://127.0.0.1:54324";

export function tanggalHariIniJakarta(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
}

export const TAHUN_INI = Number(tanggalHariIniJakarta().slice(0, 4));
export const TAHUN_LALU = TAHUN_INI - 1;
export const TAHUN_DEPAN = TAHUN_INI + 1;

export function kepalaAsal(pageOrOrigin?: Page | string): Record<string, string> {
  let origin: string;
  if (typeof pageOrOrigin === "string") {
    origin = new URL(pageOrOrigin).origin;
  } else if (pageOrOrigin) {
    const u = pageOrOrigin.url();
    origin = u && u !== "about:blank" ? new URL(u).origin : (process.env.APP_URL || "http://localhost:3002");
  } else {
    origin = process.env.APP_URL || "http://localhost:3002";
  }
  return {
    Origin: origin,
    "Sec-Fetch-Site": "same-origin",
  };
}

/** Atur cookie tahun SKP aktif lalu buka halaman tujuan. */
export async function pindahTahunUI(page: Page, tahun: number, tujuan: string): Promise<void> {
  await page.evaluate((t) => {
    document.cookie = `skp_tahun=${t}; path=/; max-age=31536000; samesite=lax`;
  }, tahun);
  await page.goto(tujuan);
}

/** Ubah tema via tombol topbar bila terlihat, atau via /pengaturan pada viewport ponsel. */
export async function aturTemaUI(page: Page, target: "gelap" | "terang"): Promise<void> {
  const tombolTopbar = page.getByRole("button", { name: /^Tema:/ }).first();
  if (await tombolTopbar.isVisible().catch(() => false)) {
    for (let i = 0; i < 3; i += 1) {
      const sekarang = await page.locator("html").getAttribute("data-tema");
      if (sekarang === target) return;
      await tombolTopbar.click();
    }
    await expect(page.locator("html")).toHaveAttribute("data-tema", target);
    return;
  }

  const asal = new URL(page.url());
  const jalurAsal = `${asal.pathname}${asal.search}`;
  await page.goto("/pengaturan", { waitUntil: "networkidle" });
  const label = target === "gelap" ? "Gelap" : "Terang";
  await page.getByRole("group", { name: "Pilih tema tampilan" }).getByRole("button", { name: label }).click();
  await expect(page.locator("html")).toHaveAttribute("data-tema", target);
  if (jalurAsal !== "/pengaturan") {
    await page.goto(jalurAsal, { waitUntil: "networkidle" });
  }
}

export function buatEmailUji(awalan = "e2e"): string {
  const stamp = Date.now();
  const acak = Math.random().toString(36).substring(2, 7);
  return `${awalan}-${stamp}-${acak}@contoh.test`;
}

export async function ambilKodeOtp(email: string): Promise<string> {
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 300));
    try {
      const res = await fetch(`${MAILPIT_URL}/api/v1/messages`);
      if (!res.ok) continue;
      const data = await res.json();
      const m = data.messages?.find((x: { To?: { Address?: string }[] }) =>
        x.To?.some((t) => t.Address?.toLowerCase() === email.toLowerCase()),
      );
      if (m) {
        const msgRes = await fetch(`${MAILPIT_URL}/api/v1/message/${m.ID}`);
        if (!msgRes.ok) continue;
        const msg = await msgRes.json();
        const code = (msg.Text || msg.HTML || "").match(/\b(\d{6})\b/)?.[1];
        if (code) return code;
      }
    } catch {}
  }
  throw new Error(`OTP untuk ${email} tidak ditemukan di Mailpit`);
}

export function jalankanPsql(sql: string): string {
  const bersih = sql.replace(/"/g, '\\"');
  return execSync(
    `docker exec supabase_db_jejak-kinerja psql -U postgres -d postgres -c "${bersih}"`,
    { encoding: "utf-8" },
  );
}

export function ambilUserIdDariEmail(email: string): string {
  const res = execSync(
    `docker exec supabase_db_jejak-kinerja psql -U postgres -d postgres -t -A -c "SELECT id FROM auth.users WHERE email = '${email}';"`,
    { encoding: "utf-8" },
  );
  return res.trim();
}

/**
 * Masuk lewat halaman /masuk. Bawaan: tur, kiat halaman, dan daftar periksa onboarding ditandai sudah dilihat
 * supaya tidak menutupi elemen yang diuji; skenario onboarding memakai { onboarding: true }.
 */
export async function loginLewatUI(page: Page, email: string, opsi: { onboarding?: boolean } = {}): Promise<void> {
  await page.goto("/masuk");
  await page.waitForSelector("input#email", { state: "visible" });
  await page.fill("input#email", email);
  await page.click('button[type="submit"]:has-text("Kirim kode")');

  const inputKode = page.getByLabel("Kode dari email");
  await inputKode.waitFor({ state: "visible", timeout: 10000 });
  const otp = await ambilKodeOtp(email);
  await inputKode.fill(otp);
  await page.click('button[type="submit"]:has-text("Masuk")');

  await page.waitForURL((url) => !url.pathname.includes("/masuk"), { timeout: 15000 });
  if (!opsi.onboarding) {
    const r = await page.request.patch("/api/pengguna/onboarding", {
      headers: {
        Origin: new URL(page.url()).origin,
        "Sec-Fetch-Site": "same-origin",
      },
      data: { tandai: ["tur", "kiat:catat", "kiat:log", "kiat:realisasi", "daftar_tutup"] },
    });
    if (!r.ok()) throw new Error(`Gagal menandai onboarding: ${r.status()}`);
    // Tunggu hidrasi selesai supaya klik pertama di tes tidak hilang.
    await page.reload({ waitUntil: "networkidle" });
  }
}

export function contohTeksSkp(tahun = TAHUN_INI): string {
  return `
RENCANA SASARAN KINERJA PEGAWAI (SKP) TAHUN ${tahun}
Nama Pegawai: Dosen Contoh, M.T. NIP: 198501012010121001. Pangkat/Gol: Penata / III/c.
Jabatan: Lektor. Unit Kerja: Jurusan Teknik Elektro.
Pejabat Penilai: Dekan Contoh. Periode: 1 Januari ${tahun} s.d. 31 Desember ${tahun}.
RHK UTAMA:
1. Terlaksananya proses belajar mengajar mata kuliah sesuai kurikulum yang berlaku (Penugasan dari Ketua Jurusan). Target: 12 SKS. Indikator: Jumlah SKS terlaksana.
2. Terlaksananya penelitian dan publikasi artikel ilmiah pada jurnal nasional terakreditasi (Penugasan dari Ketua Jurusan). Target: 1 Artikel. Indikator: Jumlah artikel terbit.
3. Terlaksananya pengabdian kepada masyarakat yang bermanfaat bagi mitra (Penugasan dari Ketua Jurusan). Target: 1 Kegiatan. Indikator: Laporan kegiatan pengabdian.
RHK TAMBAHAN:
1. Terlaksananya tugas sebagai panitia kegiatan akademik tingkat fakultas (Penugasan dari Dekan). Target: 1 SK. Indikator: Jumlah kepanitiaan.
`;
}

export const CONTOH_TEKS_SKP = contohTeksSkp(TAHUN_INI);

export async function siapkanRencanaViaUI(page: Page, opsi: { tahun?: number } = {}): Promise<void> {
  const tahun = opsi.tahun ?? TAHUN_INI;
  await page.goto("/rencana/impor");
  await page.click('button[role="tab"]:has-text("Tempel teks")');
  await page.fill("textarea#teks", contohTeksSkp(tahun));
  await page.click('button[type="submit"]:has-text("Baca Rencana SKP")');
  const tombolSimpan = page.locator('button:has-text("Sudah benar, simpan")');
  await tombolSimpan.waitFor({ state: "visible", timeout: 90000 });
  await tombolSimpan.click();
  await page.waitForURL((url) => url.pathname === "/rencana", { timeout: 15000 });
  await page.locator("text=U-1").first().waitFor({ state: "visible", timeout: 10000 });
}

export async function siapkanLogViaUI(page: Page): Promise<void> {
  await page.goto("/catat");
  await page.fill('textarea[aria-label="Cerita kegiatan"]', "Mengajar perkuliahan kelas B selama 2 jam");
  await page.click('button[type="submit"]:has-text("Kirim")');
  const tombolSetujui = page.locator('button:has-text("Setujui")').first();
  await tombolSetujui.waitFor({ state: "visible", timeout: 60000 });
  await tombolSetujui.click();
  await page.locator("text=Tersimpan:").first().waitFor({ state: "visible", timeout: 15000 });
}

export async function buatKlienNodePengguna(email: string) {
  const jar = new Map<string, string>();
  const sb = createServerClient(URL_SB, KEY_SB, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (list) => list.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))),
    },
  });
  const { error: errOtp } = await sb.auth.signInWithOtp({ email });
  if (errOtp) throw errOtp;
  const otp = await ambilKodeOtp(email);
  const { data: { user }, error: errVerify } = await sb.auth.verifyOtp({ email, token: otp, type: "email" });
  if (errVerify || !user) throw errVerify ?? new Error("Verifikasi OTP node gagal");
  return { sb, user, jar };
}

export async function sisipkanPemakaianAiPengguna(
  email: string,
  rows: {
    fitur: "log" | "impor" | "realisasi";
    model?: string;
    input_tokens?: number;
    output_tokens?: number;
    permintaan_id?: string;
    periode?: string | null;
  }[],
) {
  const { sb, user } = await buatKlienNodePengguna(email);
  const payload = rows.map((r) => ({
    user_id: user.id,
    fitur: r.fitur,
    model: r.model ?? "palsu",
    input_tokens: r.input_tokens ?? 0,
    output_tokens: r.output_tokens ?? 0,
    permintaan_id: r.permintaan_id ?? crypto.randomUUID(),
    periode: r.periode ?? null,
  }));
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const klienTulis = serviceKey
    ? createSupabaseClient(URL_SB, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      })
    : sb;
  const { error } = await klienTulis.from("ai_usage").insert(payload);
  if (error) throw error;
  return { sb, user };
}

const DRAF_SKP_LOKAL_DASAR = {
  dokumenDikenali: true,
  tahun: TAHUN_INI,
  periode: `1 Januari - 31 Desember ${TAHUN_INI}`,
  pendekatan: "Kuantitatif",
  instansi: "Universitas Contoh",
  pegawai: {
    nama: "Dosen Contoh",
    nip: "198501012010121001",
    pangkatGol: "Penata / III/c",
    jabatan: "Lektor",
    unitKerja: "Fakultas Teknik",
  },
  pejabatPenilai: {
    nama: "Dekan Contoh",
    nip: "197501012000031001",
    pangkatGol: "Pembina Utama Muda / IV/c",
    jabatan: "Dekan",
    unitKerja: "Fakultas Teknik",
  },
  periodeEvaluasi: "triwulanan" as const,
  rhk: [
    {
      code: "U-1",
      jenis: "Utama" as const,
      title: "Terlaksananya proses belajar mengajar mata kuliah sesuai kurikulum",
      shortTitle: "Pengajaran Mata Kuliah",
      penugasanDari: ["Ketua Jurusan"],
      indikator: [
        {
          teks: "Jumlah SKS mata kuliah yang diampu per semester",
          aspek: ["kuantitas" as const],
          target: { operator: "=" as const, nilai: 12, satuan: "SKS", per: "semester", catatan: null },
          jenisBukti: ["SK Pengajaran", "Presensi Kuliah"],
          catatan: "",
        },
      ],
      targetDeskripsi: "12 SKS per semester",
      defaultSatuan: "SKS",
    },
    {
      code: "U-2",
      jenis: "Utama" as const,
      title: "Terlaksananya penelitian dan publikasi artikel ilmiah pada jurnal nasional terakreditasi",
      shortTitle: "Penelitian dan Publikasi",
      penugasanDari: ["Ketua Jurusan"],
      indikator: [
        {
          teks: "Jumlah artikel ilmiah yang dipublikasikan pada jurnal nasional",
          aspek: ["kuantitas" as const],
          target: { operator: "=" as const, nilai: 1, satuan: "Artikel", per: "tahun", catatan: null },
          jenisBukti: ["Artikel Jurnal", "Bukti Submit"],
          catatan: "",
        },
      ],
      targetDeskripsi: "1 Artikel per tahun",
      defaultSatuan: "Artikel",
    },
    {
      code: "U-3",
      jenis: "Utama" as const,
      title: "Terlaksananya pengabdian kepada masyarakat yang bermanfaat bagi mitra",
      shortTitle: "Pengabdian Kepada Masyarakat",
      penugasanDari: ["Ketua Jurusan"],
      indikator: [
        {
          teks: "Jumlah kegiatan pengabdian masyarakat yang terlaksana",
          aspek: ["kuantitas" as const],
          target: { operator: "=" as const, nilai: 1, satuan: "Kegiatan", per: "tahun", catatan: null },
          jenisBukti: ["Laporan Pengabdian", "Surat Keterangan Mitra"],
          catatan: "",
        },
      ],
      targetDeskripsi: "1 Kegiatan per tahun",
      defaultSatuan: "Kegiatan",
    },
    {
      code: "T-1",
      jenis: "Tambahan" as const,
      title: "Terlaksananya tugas sebagai panitia kegiatan akademik tingkat fakultas",
      shortTitle: "Panitia Akademik Fakultas",
      penugasanDari: ["Dekan"],
      indikator: [
        {
          teks: "Jumlah kepanitiaan kegiatan akademik yang diikuti",
          aspek: ["kuantitas" as const],
          target: { operator: "=" as const, nilai: 1, satuan: "SK", per: "tahun", catatan: null },
          jenisBukti: ["SK Kepanitiaan"],
          catatan: "",
        },
      ],
      targetDeskripsi: "1 SK per tahun",
      defaultSatuan: "SK",
    },
  ],
  perilaku: [
    {
      aspek: "Berorientasi Pelayanan",
      butir: ["Memahami dan memenuhi kebutuhan masyarakat"],
      ekspektasiKhusus: "Ramah dan cekatan dalam melayani mahasiswa",
    },
  ],
  lampiran: {
    dukunganSumberDaya: ["Laboratorium komputer dan akses jurnal elektronik"],
    skemaPertanggungjawaban: ["Laporan kinerja berkala per triwulan"],
    konsekuensi: ["Apresiasi capaian kinerja sesuai ketentuan instansi"],
  },
  hitungan: {
    rhkUtamaDiDokumen: 3,
    rhkTambahanDiDokumen: 1,
  },
  peringatan: [],
  dokumenLain: [],
};

export function buatDrafSkpLokal(tahun = TAHUN_INI) {
  return {
    ...DRAF_SKP_LOKAL_DASAR,
    tahun,
    periode: `1 Januari - 31 Desember ${tahun}`,
  };
}

export const DRAF_SKP_LOKAL = buatDrafSkpLokal(TAHUN_INI);

/** Saldo kredit pengguna (jumlah mutasi). */
export function saldoKredit(email: string): number {
  const out = execSync(
    `docker exec supabase_db_jejak-kinerja psql -U postgres -d postgres -t -A -c "select coalesce(sum(m.jumlah),0) from public.kredit_mutasi m join auth.users u on u.id = m.user_id where u.email = '${email}';"`,
    { encoding: "utf-8" },
  );
  return Number(out.trim());
}

/** Atur saldo kredit menjadi `target` lewat koreksi admin. */
export function aturSaldoKredit(email: string, target: number): void {
  const selisih = target - saldoKredit(email);
  if (selisih === 0) return;
  execSync(
    `docker exec supabase_db_jejak-kinerja psql -U postgres -d postgres -t -A -c "select public.admin_tambah_kredit('${email}', ${selisih}, null, 'uji', 'koreksi');"`,
    { encoding: "utf-8" },
  );
}
