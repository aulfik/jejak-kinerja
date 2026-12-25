#!/usr/bin/env node
/**
 * Skrip Analitik Biaya Pemakaian AI per Dosen (Jejak Kinerja)
 *
 * Membaca data riil pemakaian token dari tabel `public.ai_usage` di Postgres lokal (Docker)
 * tanpa memerlukan kunci API. Menghitung rata-rata token per fitur/permintaan,
 * memproyeksikan biaya tahunan per dosen berdasarkan tarif model River AI, dan membandingkannya
 * dengan harga langganan P15 (Rp 149.000 promo / Rp 199.000 normal).
 *
 * Penggunaan:
 *   node scripts/biaya.cjs [opsi]
 *   npm run biaya
 *
 * Contoh dengan tarif River AI (misal tarif Gemini Flash / DeepSeek Flash):
 *   HARGA_INPUT_PER_JUTA=0.15 HARGA_OUTPUT_PER_JUTA=0.60 HARGA_CACHE_PER_JUTA=0.0375 npm run biaya
 *   node scripts/biaya.cjs --input 0.15 --output 0.60 --cache 0.0375 --chat 480 --rhk 19
 */

const { execSync } = require("node:child_process");

// 1. Parsing Argumen CLI
const args = process.argv.slice(2);
function ambilArg(nama, defaultValue) {
  const idx = args.indexOf(nama);
  if (idx !== -1 && idx + 1 < args.length) {
    const val = Number.parseFloat(args[idx + 1]);
    return Number.isFinite(val) ? val : defaultValue;
  }
  return defaultValue;
}

if (args.includes("--help") || args.includes("-h")) {
  console.log(`
Penggunaan: node scripts/biaya.cjs [opsi]

Opsi Tarif (USD per 1.000.000 token):
  --input <angka>     Tarif token input (atau env HARGA_INPUT_PER_JUTA)
  --output <angka>    Tarif token output (atau env HARGA_OUTPUT_PER_JUTA)
  --cache <angka>     Tarif token cache read (atau env HARGA_CACHE_PER_JUTA)
  --kurs <angka>      Kurs USD ke IDR (bawaan: 16500 atau env KURS)

Opsi Asumsi Frekuensi Tahunan per Dosen:
  --chat <angka>      Jumlah entri log via chat per tahun (bawaan: 480 = 2 catatan/hari × 240 hari kerja)
  --periode <angka>   Jumlah periode evaluasi per tahun (bawaan: 5 = TW1..TW4 + Akhir Tahun)
  --rhk <angka>       Rata-rata jumlah RHK per dosen (bawaan: 19)
  --susun <angka>     Frekuensi penyusunan/revisi per RHK per periode (bawaan: 2)
  --impor <angka>     Jumlah impor berkas Rencana SKP per tahun (bawaan: 2)
  --help, -h          Tampilkan panduan ini
`);
  process.exit(0);
}

// 2. Konfigurasi Tarif & Parameter
const hargaInputPerJuta = ambilArg("--input", Number.parseFloat(process.env.HARGA_INPUT_PER_JUTA || "0"));
const hargaOutputPerJuta = ambilArg("--output", Number.parseFloat(process.env.HARGA_OUTPUT_PER_JUTA || "0"));
const hargaCachePerJuta = ambilArg("--cache", Number.parseFloat(process.env.HARGA_CACHE_PER_JUTA || "0"));
const kurs = ambilArg("--kurs", Number.parseFloat(process.env.KURS || "16500"));

const asumsi = {
  chatTahunan: ambilArg("--chat", 480),
  periodeTahunan: ambilArg("--periode", 5),
  rhkPerDosen: ambilArg("--rhk", 19),
  susunPerRhk: ambilArg("--susun", 2),
  imporTahunan: ambilArg("--impor", 2),
};

// Hitung total eksekusi RHK per tahun
const totalRhkRealisasiTahunan = asumsi.periodeTahunan * asumsi.rhkPerDosen * asumsi.susunPerRhk;

// 3. Baca Data dari Postgres Lokal via Docker
// Baris bermodel 'reservasi' hanya penanda kuota (0 token), bukan panggilan model, jadi dikeluarkan;
// baris 'uji' dan 'palsu' berasal dari uji otomatis dan hanya dipakai bila belum ada data sungguhan.
// Jangan menaruh komentar di dalam SQL: kueri digabung menjadi satu baris sebelum dikirim ke psql.
const querySql = `
WITH sumber AS (
  SELECT * FROM ai_usage
  WHERE model != 'reservasi'
    AND (
      (model NOT IN ('uji', 'palsu') AND model NOT LIKE 'palsu-byok-%')
      OR NOT EXISTS (
        SELECT 1 FROM ai_usage
        WHERE model NOT IN ('uji', 'palsu', 'reservasi') AND model NOT LIKE 'palsu-byok-%'
      )
    )
),
per_req AS (
  SELECT fitur, permintaan_id,
         sum(input_tokens) as in_tok,
         sum(output_tokens) as out_tok,
         sum(cache_read_tokens) as cache_tok,
         count(*) as baris
  FROM sumber
  GROUP BY fitur, permintaan_id
),
fitur_stats AS (
  SELECT fitur,
         count(*) as jumlah_permintaan,
         round(avg(in_tok))::int as avg_input,
         round(avg(out_tok))::int as avg_output,
         round(avg(cache_tok))::int as avg_cache,
         round(avg(baris), 1) as avg_baris
  FROM per_req
  GROUP BY fitur
),
realisasi_rhk AS (
  SELECT round(avg(input_tokens))::int as avg_input_rhk,
         round(avg(output_tokens))::int as avg_output_rhk,
         round(avg(cache_read_tokens))::int as avg_cache_rhk,
         count(*) as jumlah_rhk_diproses
  FROM sumber
  WHERE fitur = 'realisasi'
),
model_ringkas AS (
  SELECT string_agg(distinct model, ', ') as model_digunakan, count(*) as total_baris FROM sumber
)
SELECT json_build_object(
  'model_info', (SELECT row_to_json(model_ringkas) FROM model_ringkas),
  'fitur', (SELECT json_object_agg(fitur, row_to_json(fitur_stats)) FROM fitur_stats),
  'realisasi_rhk', (SELECT row_to_json(realisasi_rhk) FROM realisasi_rhk)
)::text;
`;

let hasilDb = null;
try {
  const outputRaw = execSync(
    `docker exec supabase_db_jejak-kinerja psql -U postgres -Atc "${querySql.replace(/\n/g, " ")}"`,
    { encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] }
  );
  hasilDb = JSON.parse(outputRaw.trim());
} catch (e) {
  console.error("Gagal membaca tabel ai_usage dari container Postgres lokal:", e.message);
  console.error("Pastikan database Supabase lokal berjalan (npm run db:start).");
  process.exit(1);
}

const statsFitur = hasilDb?.fitur || {};
const statsRhk = hasilDb?.realisasi_rhk || {};
const modelInfo = hasilDb?.model_info || {};

// Nilai token fallback jika belum ada data riil
const tokenLog = statsFitur.log || { avg_input: 8000, avg_output: 750, avg_cache: 5800, jumlah_permintaan: 0 };
const tokenImpor = statsFitur.impor || { avg_input: 13000, avg_output: 29000, avg_cache: 13000, jumlah_permintaan: 0 };
const tokenRealisasiPutaran = statsFitur.realisasi || { avg_input: 100000, avg_output: 70000, avg_cache: 65000, jumlah_permintaan: 0, avg_baris: 11 };
const tokenRhk = {
  avg_input: statsRhk.avg_input_rhk || Math.round((tokenRealisasiPutaran.avg_input || 100000) / (tokenRealisasiPutaran.avg_baris || 11)),
  avg_output: statsRhk.avg_output_rhk || Math.round((tokenRealisasiPutaran.avg_output || 70000) / (tokenRealisasiPutaran.avg_baris || 11)),
  avg_cache: statsRhk.avg_cache_rhk || Math.round((tokenRealisasiPutaran.avg_cache || 65000) / (tokenRealisasiPutaran.avg_baris || 11)),
  jumlah_rhk: statsRhk.jumlah_rhk_diproses || 0,
};

// 4. Perhitungan Biaya
const adaTarif = hargaInputPerJuta > 0 || hargaOutputPerJuta > 0;

function hitungBiayaUsd(inTok, outTok, cacheTok) {
  const bInput = (inTok / 1_000_000) * hargaInputPerJuta;
  const bOutput = (outTok / 1_000_000) * hargaOutputPerJuta;
  const bCache = (cacheTok / 1_000_000) * hargaCachePerJuta;
  return bInput + bOutput + bCache;
}

function formatIdr(angka) {
  return "Rp " + Math.round(angka).toLocaleString("id-ID");
}

function formatUsd(angka, desimal = 4) {
  return "$" + angka.toFixed(desimal);
}

function formatTok(angka) {
  return Number(angka || 0).toLocaleString("id-ID");
}

// 5. Tampilan Output Terminal
console.log("================================================================================");
console.log("            LAPORAN BIAYA PEMAKAIAN AI PER DOSEN — JEJAK KINERJA               ");
console.log("================================================================================");
console.log(`Sumber Data Lokal  : Postgres tabel 'public.ai_usage'`);
console.log(`Model AI Digunakan : ${modelInfo.model_digunakan || "Tidak diketahui"}`);
console.log(`Total Baris Riwayat: ${modelInfo.total_baris || 0} panggilan`);
console.log("--------------------------------------------------------------------------------");

console.log("\n[1] RATA-RATA PEMAKAIAN TOKEN PER PERMINTAAN (DARI DATA LOKAL)");
console.log("--------------------------------------------------------------------------------");
console.log("Fitur / Aksi               | Input Tok | Output Tok | Cache Tok  | Sampel Data");
console.log("---------------------------+-----------+------------+------------+--------------");
console.log(`Catat Log (1 chat pesan)   | ${formatTok(tokenLog.avg_input).padStart(9)} | ${formatTok(tokenLog.avg_output).padStart(10)} | ${formatTok(tokenLog.avg_cache).padStart(10)} | ${String(tokenLog.jumlah_permintaan).padStart(4)} pesan`);
console.log(`Impor SKP (1 dokumen)      | ${formatTok(tokenImpor.avg_input).padStart(9)} | ${formatTok(tokenImpor.avg_output).padStart(10)} | ${formatTok(tokenImpor.avg_cache).padStart(10)} | ${String(tokenImpor.jumlah_permintaan).padStart(4)} impor`);
console.log(`Realisasi per 1 RHK        | ${formatTok(tokenRhk.avg_input).padStart(9)} | ${formatTok(tokenRhk.avg_output).padStart(10)} | ${formatTok(tokenRhk.avg_cache).padStart(10)} | ${String(tokenRhk.jumlah_rhk).padStart(4)} RHK`);
console.log(`Realisasi 1 Putaran Penuh  | ${formatTok(tokenRealisasiPutaran.avg_input).padStart(9)} | ${formatTok(tokenRealisasiPutaran.avg_output).padStart(10)} | ${formatTok(tokenRealisasiPutaran.avg_cache).padStart(10)} | ${String(tokenRealisasiPutaran.jumlah_permintaan).padStart(4)} putaran (~${tokenRealisasiPutaran.avg_baris} RHK)`);
console.log("--------------------------------------------------------------------------------");

console.log("\n[2] ASUMSI BEBAN AKTIVITAS TAHUNAN PER DOSEN BERBAYAR");
console.log("--------------------------------------------------------------------------------");
console.log(`- Catatan Log Harian     : ${asumsi.chatTahunan} kali per tahun (asumsi 2 catatan/hari × 240 hari kerja)`);
console.log(`- Impor Rencana SKP      : ${asumsi.imporTahunan} kali per tahun (awal tahun & revisi)`);
console.log(`- Penyusunan Realisasi   : ${asumsi.periodeTahunan} periode × ${asumsi.rhkPerDosen} RHK × ${asumsi.susunPerRhk} kali susun = ${totalRhkRealisasiTahunan} pemrosesan RHK`);
console.log("--------------------------------------------------------------------------------");

if (!adaTarif) {
  console.log("\n[3] STATUS TARIF RIVER AI");
  console.log("--------------------------------------------------------------------------------");
  console.log(">> TARIF RIVER BELUM DIISI <<");
  console.log("Untuk menghitung proyeksi biaya rupiah dan margin paket, jalankan skrip ini");
  console.log("dengan menyertakan tarif model yang digunakan. Contoh:");
  console.log("");
  console.log("  HARGA_INPUT_PER_JUTA=0.15 HARGA_OUTPUT_PER_JUTA=0.60 HARGA_CACHE_PER_JUTA=0.0375 npm run biaya");
  console.log("  atau:");
  console.log("  node scripts/biaya.cjs --input 0.15 --output 0.60 --cache 0.0375");
  console.log("--------------------------------------------------------------------------------\n");
} else {
  // Hitung biaya per transaksi
  const biayaLogUsd = hitungBiayaUsd(tokenLog.avg_input, tokenLog.avg_output, tokenLog.avg_cache);
  const biayaImporUsd = hitungBiayaUsd(tokenImpor.avg_input, tokenImpor.avg_output, tokenImpor.avg_cache);
  const biayaRhkUsd = hitungBiayaUsd(tokenRhk.avg_input, tokenRhk.avg_output, tokenRhk.avg_cache);

  const biayaLogIdr = biayaLogUsd * kurs;
  const biayaImporIdr = biayaImporUsd * kurs;
  const biayaRhkIdr = biayaRhkUsd * kurs;

  // Hitung total biaya tahunan per dosen
  const totalLogTahunanIdr = asumsi.chatTahunan * biayaLogIdr;
  const totalImporTahunanIdr = asumsi.imporTahunan * biayaImporIdr;
  const totalRealisasiTahunanIdr = totalRhkRealisasiTahunan * biayaRhkIdr;

  const totalBiayaTahunanUsd = (asumsi.chatTahunan * biayaLogUsd) + (asumsi.imporTahunan * biayaImporUsd) + (totalRhkRealisasiTahunan * biayaRhkUsd);
  const totalBiayaTahunanIdr = totalLogTahunanIdr + totalImporTahunanIdr + totalRealisasiTahunanIdr;

  // Pembanding Harga Paket P15
  const HARGA_PROMO = 149000;  // 100 pembeli pertama
  const HARGA_NORMAL = 199000; // Harga normal tahunan

  const rasioPromo = (totalBiayaTahunanIdr / HARGA_PROMO) * 100;
  const marginPromo = HARGA_PROMO - totalBiayaTahunanIdr;

  const rasioNormal = (totalBiayaTahunanIdr / HARGA_NORMAL) * 100;
  const marginNormal = HARGA_NORMAL - totalBiayaTahunanIdr;

  console.log("\n[3] TARIF RIVER AI & BIAYA SATUAN");
  console.log("--------------------------------------------------------------------------------");
  console.log(`- Tarif Input  : $${hargaInputPerJuta.toFixed(4)} / 1M token`);
  console.log(`- Tarif Output : $${hargaOutputPerJuta.toFixed(4)} / 1M token`);
  console.log(`- Tarif Cache  : $${hargaCachePerJuta.toFixed(4)} / 1M token`);
  console.log(`- Patokan Kurs : Rp ${kurs.toLocaleString("id-ID")} / USD`);
  console.log("--------------------------------------------------------------------------------");
  console.log("Aktivitas              | Biaya USD     | Biaya IDR");
  console.log("-----------------------+---------------+----------------------------------------");
  console.log(`Catat 1 Pesan Log      | ${formatUsd(biayaLogUsd, 6)}  | ${formatIdr(biayaLogIdr)} / pesan`);
  console.log(`Impor 1 Berkas SKP     | ${formatUsd(biayaImporUsd, 6)}  | ${formatIdr(biayaImporIdr)} / dokumen`);
  console.log(`Susun Realisasi 1 RHK  | ${formatUsd(biayaRhkUsd, 6)}  | ${formatIdr(biayaRhkIdr)} / RHK`);
  console.log("--------------------------------------------------------------------------------");

  console.log("\n[4] PROYEKSI BIAYA AI PER DOSEN PER TAHUN");
  console.log("--------------------------------------------------------------------------------");
  console.log(`- Chat Log (${asumsi.chatTahunan}x)         : ${formatIdr(totalLogTahunanIdr)} (${formatUsd(asumsi.chatTahunan * biayaLogUsd)})`);
  console.log(`- Impor SKP (${asumsi.imporTahunan}x)        : ${formatIdr(totalImporTahunanIdr)} (${formatUsd(asumsi.imporTahunan * biayaImporUsd)})`);
  console.log(`- Realisasi (${totalRhkRealisasiTahunan}x RHK)   : ${formatIdr(totalRealisasiTahunanIdr)} (${formatUsd(totalRhkRealisasiTahunan * biayaRhkUsd)})`);
  console.log("--------------------------------------------------------------------------------");
  console.log(`TOTAL BIAYA AI / DOSEN / TAHUN : ${formatIdr(totalBiayaTahunanIdr)} (${formatUsd(totalBiayaTahunanUsd)})`);
  console.log("================================================================================");

  console.log("\n[5] ANALISIS MARGIN KEUNTUNGAN KOTOR (TERHADAP HARGA P15)");
  console.log("--------------------------------------------------------------------------------");
  console.log("Paket Langganan          | Harga Jual | Beban AI   | Margin Kotor | Rasio Beban");
  console.log("-------------------------+------------+------------+--------------+--------------");
  console.log(`Promo (100 Pertama)      | ${formatIdr(HARGA_PROMO).padEnd(10)} | ${formatIdr(totalBiayaTahunanIdr).padEnd(10)} | ${formatIdr(marginPromo).padEnd(12)} | ${rasioPromo.toFixed(1)}%`);
  console.log(`Normal Tahunan           | ${formatIdr(HARGA_NORMAL).padEnd(10)} | ${formatIdr(totalBiayaTahunanIdr).padEnd(10)} | ${formatIdr(marginNormal).padEnd(12)} | ${rasioNormal.toFixed(1)}%`);
  console.log("--------------------------------------------------------------------------------");
  if (rasioPromo < 30) {
    console.log(`Kesimpulan: Sehat dan sangat aman. Beban AI hanya ${rasioPromo.toFixed(1)}% dari harga paket promo.`);
  } else if (rasioPromo < 60) {
    console.log(`Kesimpulan: Cukup sehat. Beban AI ${rasioPromo.toFixed(1)}% dari harga paket promo.`);
  } else {
    console.log(`Peringatan: Beban AI relatif tinggi (${rasioPromo.toFixed(1)}% dari paket promo). Pertimbangkan menaikkan harga atau optimasi prompt.`);
  }
  console.log("================================================================================\n");
}
