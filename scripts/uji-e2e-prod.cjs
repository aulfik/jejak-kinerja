// Jalankan e2e Playwright terhadap build produksi (next build + next start), bukan dev server.
// Dev server mengompilasi rute saat diminta (bisa 20–150 dtk) dan kadang restart karena memori, sehingga
// banyak tes gagal karena waktu habis. Build produksi cepat dan perilakunya sama dengan cloud.
//
// Pakai:  npm run uji:e2e:prod                       → bangun, jalankan semua tes
//         npm run uji:e2e:prod -- e2e/09 --project=ponsel
//         npm run uji:e2e:prod -- --tanpa-bangun e2e/22   → pakai build terakhir di .next-uji
// Butuh Supabase lokal (`npm run db:start`). Port 3002 harus kosong.
const { execFileSync, spawn, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const REPO = path.resolve(__dirname, "..");
const PORT = process.env.PORT_UJI || "3002";
const APP_URL = `http://localhost:${PORT}`;
const argumen = process.argv.slice(2);
const tanpaBangun = argumen.includes("--tanpa-bangun");
const argPlaywright = argumen.filter((a) => a !== "--tanpa-bangun");

function ambilServiceRoleLokal() {
  if (process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return process.env.SUPABASE_SERVICE_ROLE_KEY.trim();
  const envLokal = path.join(REPO, ".env.local");
  if (fs.existsSync(envLokal)) {
    for (const baris of fs.readFileSync(envLokal, "utf8").split("\n")) {
      if (baris.startsWith("SUPABASE_SERVICE_ROLE_KEY=") && baris.slice("SUPABASE_SERVICE_ROLE_KEY=".length).trim()) {
        return baris.slice("SUPABASE_SERVICE_ROLE_KEY=".length).trim();
      }
    }
  }
  try {
    const out = execFileSync("npx", ["supabase", "status", "-o", "json"], {
      cwd: REPO,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    const m = out.match(/"SERVICE_ROLE_KEY"\s*:\s*"([^"]+)"/);
    return m ? m[1] : "";
  } catch {
    return "";
  }
}

const serviceRoleLokal = ambilServiceRoleLokal();

// APP_URL dibaca saat build (metadataBase, URL og:image), jadi harus sama dengan port uji.
// Kosongkan ADMIN_EMAILS di server uji supaya akun admin uji E2E tidak terblokir allowlist lokal.
const env = {
  ...process.env,
  NEXT_DIST_DIR: ".next-uji",
  APP_URL,
  AI_PROVIDER: "palsu",
  ADMIN_EMAILS: "",
  BYOK_ALLOW_DEV_FALLBACK: "1",
  ...(serviceRoleLokal ? { SUPABASE_SERVICE_ROLE_KEY: serviceRoleLokal } : {}),
};

async function hidup(url) {
  try {
    const r = await fetch(url, { redirect: "manual" });
    return r.status > 0;
  } catch {
    return false;
  }
}

async function utama() {
  if (await hidup(`${APP_URL}/masuk`)) {
    console.error(`Port ${PORT} sudah dipakai. Hentikan server di port itu dulu (mis. npm run dev -- -p ${PORT}).`);
    process.exit(1);
  }
  if (!(await hidup("http://127.0.0.1:54321/auth/v1/health"))) {
    console.error("Supabase lokal tidak berjalan. Jalankan `npm run db:start` (cek juga OrbStack/Docker).");
    process.exit(1);
  }

  if (!tanpaBangun) {
    // next build menulis ulang tsconfig.json (menambah .next-uji/types); kembalikan sesudahnya.
    const tsconfig = fs.readFileSync(path.join(REPO, "tsconfig.json"), "utf8");
    console.log("Membangun aplikasi ke .next-uji …");
    const b = spawnSync("npx", ["next", "build"], { cwd: REPO, env, stdio: "inherit" });
    fs.writeFileSync(path.join(REPO, "tsconfig.json"), tsconfig);
    if (b.status !== 0) process.exit(b.status ?? 1);
  } else if (!fs.existsSync(path.join(REPO, ".next-uji", "BUILD_ID"))) {
    console.error("Belum ada build di .next-uji. Jalankan tanpa --tanpa-bangun.");
    process.exit(1);
  }

  const server = spawn("npx", ["next", "start", "-p", PORT], { cwd: REPO, env, stdio: ["ignore", "pipe", "pipe"] });
  const logServer = fs.createWriteStream(path.join(REPO, ".next-uji", "server.log"));
  server.stdout.pipe(logServer);
  server.stderr.pipe(logServer);
  const hentikan = () => {
    if (!server.killed) server.kill("SIGTERM");
  };
  process.on("SIGINT", () => {
    hentikan();
    process.exit(130);
  });

  for (let i = 0; i < 60 && !(await hidup(`${APP_URL}/masuk`)); i++) await new Promise((r) => setTimeout(r, 500));
  if (!(await hidup(`${APP_URL}/masuk`))) {
    hentikan();
    console.error("Server produksi tidak menyala. Lihat .next-uji/server.log.");
    process.exit(1);
  }

  console.log(`Server produksi siap di ${APP_URL}. Menjalankan Playwright …`);
  const t = spawnSync("npx", ["playwright", "test", ...argPlaywright], {
    cwd: REPO,
    env: {
      ...process.env,
      APP_URL,
      ...(serviceRoleLokal ? { SUPABASE_SERVICE_ROLE_KEY: serviceRoleLokal } : {}),
    },
    stdio: "inherit",
  });
  hentikan();
  process.exit(t.status ?? 1);
}

utama();
