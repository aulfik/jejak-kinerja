// Uji fitur AI Jejak Kinerja dengan data asli SKP2026: impor PDF, catat dari chat, realisasi TW3.
// MEMAKAI KREDIT API penyedia aktif (AI_PROVIDER). Butuh `npm run db:start` dan `npm run dev`.
// Hasil lengkap ditulis ke scripts/hasil/ (diabaikan git).
// Opsi hemat kredit: UJI_RHK=U-1,T-9 (realisasi hanya RHK itu), UJI_TANPA_CATAT=1 (lewati uji catat).
const { createRequire } = require("node:module");
const fs = require("node:fs");
const path = require("node:path");
const REPO = path.resolve(__dirname, "..");
// Data uji pribadi (Rencana SKP PDF + skp_database.json) dari repo SKP2026; tidak ikut repo ini.
const SKP = process.env.SKP2026_DIR ?? path.resolve(REPO, "..", "SKP2026");
const OUT = path.join(__dirname, "hasil", `uji-ai-${Date.now()}.json`);
fs.mkdirSync(path.dirname(OUT), { recursive: true });
const req = createRequire(REPO + "/package.json");
const { createServerClient } = req("@supabase/ssr");

// Nilai dari .env.local; env proses didahulukan supaya uji bisa diarahkan ke stack atau port lain.
const berkasEnv = fs.existsSync(REPO + "/.env.local") ? fs.readFileSync(REPO + "/.env.local", "utf8") : "";
const env = {
  ...Object.fromEntries(
    berkasEnv.split("\n").filter((l) => l.includes("=") && !l.startsWith("#"))
      .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
  ),
  ...process.env,
};
const APP = process.env.APP_URL || "http://localhost:3000";
const MAILPIT = env.MAILPIT_URL || "http://127.0.0.1:54324";
// Harga per 1 juta token (USD) dari dokumentasi API saat ini.
const HARGA = { "claude-haiku-5-5": [0.1, 0.5, 0.01], "claude-sonnet-5-5": [2, 10, 0.2] };
const KURS = 16500;

async function masuk(email) {
  const jar = new Map();
  const sb = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (l) => l.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))),
    },
  });
  // Jangan menghapus isi Mailpit: uji lain bisa sedang menunggu kodenya. Email dicari per penerima.
  await sb.auth.signInWithOtp({ email });
  let kode;
  for (let i = 0; i < 20 && !kode; i++) {
    await new Promise((r) => setTimeout(r, 300));
    const d = await (await fetch(`${MAILPIT}/api/v1/messages`)).json();
    const m = d.messages?.find((x) => x.To?.some((t) => t.Address === email));
    if (m) kode = ((await (await fetch(`${MAILPIT}/api/v1/message/${m.ID}`)).json()).Text.match(/\b(\d{6})\b/) || [])[1];
  }
  const { data, error } = await sb.auth.verifyOtp({ email, token: kode, type: "email" });
  if (error) throw error;
  return { sb, user: data.user, cookie: () => [...jar].map(([n, v]) => `${n}=${v}`).join("; ") };
}

async function panggil(u, p, init) {
  const t0 = Date.now();
  const res = await fetch(APP + p, { ...init, headers: { cookie: u.cookie(), ...(init.headers || {}) } });
  const json = await res.json().catch(() => null);
  return { status: res.status, json, detik: Math.round((Date.now() - t0) / 1000) };
}

async function biayaTerakhir(u) {
  const { data } = await u.sb.from("ai_usage").select("*").order("created_at", { ascending: false }).limit(1);
  const x = data[0];
  const h = HARGA[x.model];
  const dasar = { model: x.model, input: x.input_tokens, output: x.output_tokens, cache: x.cache_read_tokens };
  if (!h) return { ...dasar, usd: null, rupiah: null }; // harga penyedia ini belum diketahui
  const usd = ((x.input_tokens) * h[0] + x.output_tokens * h[1] + x.cache_read_tokens * h[2]) / 1e6;
  return { ...dasar, usd: +usd.toFixed(4), rupiah: Math.round(usd * KURS) };
}

(async () => {
  const hasil = {};
  const u = await masuk(`uji-ai-${Date.now()}@contoh.test`);
  const db = JSON.parse(fs.readFileSync(SKP + "/data/skp_database.json", "utf8"));

  // 1. Impor PDF
  const form = new FormData();
  let pdfPath = process.env.SKP_PDF_PATH;
  if (!pdfPath) {
    const dokumenDir = path.join(SKP, "dokumen");
    if (fs.existsSync(dokumenDir)) {
      const file = fs.readdirSync(dokumenDir).find((f) => f.startsWith("Rencana SKP") && f.endsWith(".pdf"));
      if (file) pdfPath = path.join(dokumenDir, file);
    }
  }
  if (!pdfPath || !fs.existsSync(pdfPath)) {
    throw new Error("Berkas PDF Rencana SKP tidak ditemukan. Setel env SKP_PDF_PATH.");
  }
  const pdf = fs.readFileSync(pdfPath);
  form.set("file", new Blob([pdf], { type: "application/pdf" }), "rencana.pdf");
  let r = await panggil(u, "/api/impor", { method: "POST", body: form });
  if (r.status !== 200) throw new Error("impor gagal: " + JSON.stringify(r.json));
  const draf = r.json.draf;
  const kodeAsli = db.rhkList.map((x) => x.code);
  const kodeImpor = draf.rhk.map((x) => x.code);
  hasil.impor = {
    detik: r.detik, biaya: await biayaTerakhir(u),
    pegawai: draf.pegawai, penilai: draf.pejabatPenilai.nama, tahun: draf.tahun, periodeEvaluasi: draf.periodeEvaluasi,
    jumlah: `${draf.rhk.filter((x) => x.jenis === "Utama").length} Utama, ${draf.rhk.filter((x) => x.jenis === "Tambahan").length} Tambahan`,
    hitunganDokumen: draf.hitungan,
    kodeHilang: kodeAsli.filter((k) => !kodeImpor.includes(k)),
    kodeLebih: kodeImpor.filter((k) => !kodeAsli.includes(k)),
    titleBeda: draf.rhk.filter((x) => { const a = db.rhkList.find((y) => y.code === x.code); return a && a.title.replace(/\s+/g, " ").trim() !== x.title.replace(/\s+/g, " ").trim(); }).map((x) => x.code),
    shortTitle: draf.rhk.map((x) => `${x.code}: ${x.shortTitle} [${x.defaultSatuan}]`),
    peringatan: draf.peringatan,
    dokumenLain: draf.dokumenLain,
  };
  console.log("IMPOR", JSON.stringify({ ...hasil.impor, shortTitle: undefined, peringatan: draf.peringatan.length }, null, 1));

  r = await panggil(u, "/api/impor/simpan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(draf) });
  if (r.status !== 200) throw new Error("simpan gagal: " + JSON.stringify(r.json));

  // 2. Masukkan log TW3 asli (dipetakan lewat kode RHK).
  const { data: rhkBaru } = await u.sb.from("rhk").select("id, code");
  const idPerKode = Object.fromEntries(rhkBaru.map((x) => [x.code, x.id]));
  const kodePerIdLama = Object.fromEntries(db.rhkList.map((x) => [x.id, x.code]));
  const daftarBukti = (v) => Array.isArray(v) ? v : String(v || "").split(/[;,]\s*/).filter(Boolean);
  const logTw3 = db.logs.filter((l) => l.tanggal >= "2026-07-01" && l.tanggal <= "2026-09-30");
  const baris = logTw3.map((l) => ({
    user_id: u.user.id,
    rhk_id: l.isHoliday ? null : idPerKode[kodePerIdLama[l.rhkId]] ?? null,
    tanggal: l.tanggal, nama_aktivitas: l.namaAktivitas || "Libur",
    deskripsi: (l.deskripsi && l.deskripsi.length >= 10) ? l.deskripsi : (l.namaAktivitas || "Hari libur nasional"),
    kuantitas: l.isHoliday ? null : l.kuantitas, satuan: l.isHoliday ? null : l.satuan,
    dokumen_pendukung: daftarBukti(l.dokumenPendukung), is_holiday: !!l.isHoliday,
  })).filter((b) => b.is_holiday || b.rhk_id);
  const { error: eIns } = await u.sb.from("logs").insert(baris);
  if (eIns) throw eIns;
  hasil.logDimasukkan = `${baris.length} dari ${logTw3.length} log TW3`;
  console.log("LOG", hasil.logDimasukkan);

  // 3. Catat dari chat
  hasil.catat = [];
  for (const pesan of process.env.UJI_TANPA_CATAT ? [] : [
    "tadi pagi mengajar Statistika kelas B, presensi sudah diisi di sistem akademik, terus siang rapat tim akreditasi bahas LED kriteria 4",
    "kemarin diminta Kaprodi jadi reviewer proposal PKM mahasiswa",
  ]) {
    r = await panggil(u, "/api/catat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pesan }) });
    const item = { pesan, status: r.status, detik: r.detik, biaya: r.status === 200 ? await biayaTerakhir(u) : null, draf: r.json?.draf ?? r.json };
    hasil.catat.push(item);
    console.log("CATAT", r.status, r.detik + "s", JSON.stringify(item.biaya), "\n ", JSON.stringify(item.draf, null, 1).slice(0, 2500));
  }

  // 4. Realisasi TW3 dipanggil per RHK (maksimal 3 bersamaan, setiap permintaan di bawah batas Vercel 300 detik)
  const putaranId = crypto.randomUUID();
  const pilihanRhk = process.env.UJI_RHK?.split(",").map((k) => k.trim()).filter(Boolean);
  const semuaRhk = pilihanRhk ? draf.rhk.filter((x) => pilihanRhk.includes(x.code)) : draf.rhk;
  const itemHasil = [];
  const gagalRhk = [];
  const antreanRhk = [...semuaRhk];
  let detikMaks = 0;

  async function workerRealisasi() {
    while (antreanRhk.length > 0) {
      const rhk = antreanRhk.shift();
      if (!rhk) break;
      const resRhk = await panggil(u, "/api/realisasi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ periode: "TW3", rhkCode: rhk.code, putaranId }),
      });
      detikMaks = Math.max(detikMaks, resRhk.detik);
      // Satu RHK gagal tidak menghentikan uji; semua hasil tetap ditulis ke file.
      if (resRhk.status !== 200 || resRhk.detik >= 300) {
        const alasan = resRhk.detik >= 300 ? `melebihi 300 detik (${resRhk.detik}s)` : `${resRhk.status} ${JSON.stringify(resRhk.json)}`;
        gagalRhk.push(`${rhk.code}: ${alasan}`);
        console.log(`  ${rhk.code} GAGAL ${alasan}`);
        continue;
      }
      console.log(`  ${rhk.code} ${resRhk.detik}s`);
      itemHasil.push(resRhk.json.item);
    }
  }

  const t0Realisasi = Date.now();
  await Promise.all(Array.from({ length: Math.min(3, antreanRhk.length) }, () => workerRealisasi()));
  const totalDetikRealisasi = Math.round((Date.now() - t0Realisasi) / 1000);

  // Urutkan item sesuai urutan RHK dokumen
  itemHasil.sort((a, b) => {
    const idxA = semuaRhk.findIndex((r) => r.code === a.rhkCode);
    const idxB = semuaRhk.findIndex((r) => r.code === b.rhkCode);
    return idxA - idxB;
  });

  const kekuranganGabungan = itemHasil.flatMap((it) => it.kekurangan ?? []);
  hasil.realisasi = {
    totalDetik: totalDetikRealisasi,
    detikMaksPerRhk: detikMaks,
    gagal: gagalRhk,
    biaya: await biayaTerakhir(u),
    draf: { item: itemHasil, kekurangan: kekuranganGabungan },
  };
  hasil.realisasiAsliTW3 = Object.fromEntries(
    Object.entries(db.realisasiCustom.TW3).map(([id, v]) => [kodePerIdLama[id], v.text]),
  );

  console.log(`REALISASI ${itemHasil.length} RHK selesai total ${totalDetikRealisasi}s (maks per RHK: ${detikMaks}s)`);
  for (const it of itemHasil) {
    console.log(
      `\n[${it.rhkCode}] ${it.kondisi} | ${it.jejak}\n  BARU: ${it.narasi}\n  ASLI: ${hasil.realisasiAsliTW3[it.rhkCode] ?? "-"}\n  ⚠ ${it.peringatan.join(" | ")}`,
    );
  }
  console.log("\nKEKURANGAN", JSON.stringify(kekuranganGabungan, null, 1));

  fs.writeFileSync(OUT, JSON.stringify(hasil, null, 2));
  console.log("\nHasil lengkap:", OUT);
  if (gagalRhk.length) {
    console.log("\nRHK GAGAL:", gagalRhk.join(" | "));
    process.exitCode = 1;
  }
})().catch((e) => { console.error("Galat:", e); process.exit(1); });
