#!/usr/bin/env node
// Kelola daftar email admin (public.admin_users) untuk panel /admin.
//
//   npm run admin:tambah -- --email admin@kampus.ac.id [--catatan "Pengelola"]
//   npm run admin:tambah -- --hapus --email admin@kampus.ac.id
//   npm run admin:tambah -- --daftar
//   Cloud: tambahkan --db "postgresql://postgres:...@db.xxx.supabase.co:5432/postgres"
const { execFileSync } = require("node:child_process");

const arg = (nama) => {
  const i = process.argv.indexOf(`--${nama}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const punyaFlag = (nama) => process.argv.includes(`--${nama}`);
const kutip = (s) => `'${String(s).replace(/'/g, "''")}'`;

function jalankanSql(sql, db) {
  return db
    ? execFileSync("psql", [db, "-tA", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" })
    : execFileSync(
        "docker",
        ["exec", "supabase_db_jejak-kinerja", "psql", "-U", "postgres", "-d", "postgres", "-tA", "-v", "ON_ERROR_STOP=1", "-c", sql],
        { encoding: "utf8" },
      );
}

try {
  const db = arg("db");
  if (punyaFlag("daftar")) {
    const keluar = jalankanSql(
      "select email || coalesce(' (' || catatan || ')', '') from public.admin_users order by created_at;",
      db,
    ).trim();
    console.log(keluar || "(belum ada admin terdaftar)");
    process.exit(0);
  }

  const emailRaw = arg("email");
  const email = emailRaw ? emailRaw.trim().toLowerCase() : "";
  if (!email || !email.includes("@")) {
    console.error("Pakai: npm run admin:tambah -- --email <email> [--catatan \"...\"] | --hapus --email <email> | --daftar");
    process.exit(1);
  }

  if (punyaFlag("hapus")) {
    jalankanSql(`delete from public.admin_users where email = ${kutip(email)};`, db);
    console.log(`Admin ${email} dicabut.`);
  } else {
    const catatan = arg("catatan");
    jalankanSql(
      `insert into public.admin_users (email, catatan) values (${kutip(email)}, ${catatan ? kutip(catatan) : "null"}) on conflict (email) do update set catatan = coalesce(excluded.catatan, public.admin_users.catatan);`,
      db,
    );
    console.log(`Admin ${email} aktif.`);
  }
} catch (e) {
  console.error(e.stderr?.toString() || e.message);
  process.exit(1);
}
