#!/usr/bin/env node
// Catat pembayaran paket kredit: menambah kredit dan memberi nomor kuitansi (fungsi admin_catat_pembayaran).
//
//   npm run admin:bayar -- --email dosen@kampus.ac.id --paket dasar [--metode transfer] [--ref BRI-123]
//   npm run admin:bayar -- --email ... --paket "Paket Khusus" --kredit 1000 --nominal 25000
//   Cloud: tambahkan --db "postgresql://postgres:...@db.xxx.supabase.co:5432/postgres" (butuh psql terpasang).
//
// Paket dan harga dibaca dari src/lib/kredit.ts (PAKET_KREDIT) supaya sama dengan yang dilihat pengguna.
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const REPO = path.resolve(__dirname, "..");
const arg = (nama) => {
  const i = process.argv.indexOf(`--${nama}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const kutip = (s) => `'${String(s).replace(/'/g, "''")}'`;

(async () => {
  const { createJiti } = require("jiti");
  const { PAKET_KREDIT } = await createJiti(__filename, { alias: { "@": path.join(REPO, "src") } }).import(
    path.join(REPO, "src/lib/kredit.ts"),
  );
  const email = arg("email");
  const namaPaket = arg("paket");
  if (!email || !namaPaket) {
    console.error("Pakai: --email <email> --paket <dasar|hemat|nama> [--metode transfer|qris|ewallet|tunai|lainnya] [--ref <nomor>]");
    console.error("Paket:", PAKET_KREDIT.map((p) => `${p.nama} = ${p.kredit} kredit / Rp ${p.harga}`).join("; "));
    process.exit(1);
  }
  const paket = PAKET_KREDIT.find((p) => p.nama.toLowerCase().includes(namaPaket.toLowerCase()));
  const kredit = Number(arg("kredit") ?? paket?.kredit);
  const nominal = Number(arg("nominal") ?? paket?.harga);
  if (!kredit || !Number.isFinite(nominal)) {
    console.error(`Paket "${namaPaket}" tidak dikenal; isi --kredit dan --nominal.`);
    process.exit(1);
  }
  const sql = `select public.admin_catat_pembayaran(${kutip(email)}, ${kutip(paket?.nama ?? namaPaket)}, ${kredit}, ${nominal}, ${kutip(arg("metode") ?? "transfer")}, ${arg("ref") ? kutip(arg("ref")) : "null"});`;
  const db = arg("db");
  const keluar = db
    ? execFileSync("psql", [db, "-tA", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" })
    : execFileSync("docker", ["exec", "supabase_db_jejak-kinerja", "psql", "-U", "postgres", "-d", "postgres", "-tA", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" });
  const hasil = JSON.parse(keluar.trim());
  console.log(`Tercatat ${hasil.nomor}: ${email} +${kredit} kredit (Rp ${nominal.toLocaleString("id-ID")}). Saldo kini ${hasil.saldo}.`);
})().catch((e) => {
  console.error(e.stderr?.toString() || e.message);
  process.exit(1);
});
