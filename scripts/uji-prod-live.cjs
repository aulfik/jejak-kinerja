#!/usr/bin/env node
// Verifikasi live HTTP produksi (read-only + validasi penolakan auth/keamanan).
// Pakai:
//   node scripts/uji-prod-live.cjs
//   node scripts/uji-prod-live.cjs --dengan-jalur-a --dengan-jalur-b
//   TARGET_URL=http://127.0.0.1:3000 node scripts/uji-prod-live.cjs

const TARGET = (process.env.TARGET_URL || "https://jejakkinerja.id").replace(/\/+$/, "");
const ORIGIN = new URL(TARGET).origin;
const CEK_SEMUA = process.argv.includes("--semua");
const CEK_JALUR_A = CEK_SEMUA || process.argv.includes("--dengan-jalur-a");
const CEK_JALUR_B = CEK_SEMUA || process.argv.includes("--dengan-jalur-b");
const CEK_JALUR_C = CEK_SEMUA || process.argv.includes("--dengan-jalur-c");
const CEK_JALUR_D = CEK_SEMUA || process.argv.includes("--dengan-jalur-d");

const hasil = [];

async function cek(nama, fn) {
  const mulai = Date.now();
  try {
    await fn();
    const ms = Date.now() - mulai;
    hasil.push({ nama, ok: true, ms });
    console.log(`✓ ${nama} (${ms} ms)`);
  } catch (e) {
    const ms = Date.now() - mulai;
    const pesan = e instanceof Error ? e.message : String(e);
    hasil.push({ nama, ok: false, ms, pesan });
    console.error(`✗ ${nama} (${ms} ms): ${pesan}`);
  }
}

function wajib(kondisi, pesan) {
  if (!kondisi) throw new Error(pesan);
}

async function utama() {
  console.log(`Menguji endpoint produksi: ${TARGET}\n`);

  await cek("GET /api/health -> 200 & header keamanan", async () => {
    const res = await fetch(`${TARGET}/api/health`);
    wajib(res.status === 200, `Status ${res.status}`);
    const json = await res.json();
    wajib(json.ok === true && json.db === "ok", `Payload tidak sehat: ${JSON.stringify(json)}`);
    wajib(res.headers.get("x-frame-options") === "DENY", "Header x-frame-options bukan DENY");
    wajib(res.headers.get("x-content-type-options") === "nosniff", "Header nosniff tidak ada");
    wajib(Boolean(res.headers.get("content-security-policy")), "Header CSP tidak ada");
  });

  await cek("GET /selamat-datang & /masuk -> 200", async () => {
    const [r1, r2] = await Promise.all([fetch(`${TARGET}/selamat-datang`), fetch(`${TARGET}/masuk`)]);
    const teksSelamatDatang = await r1.text();
    wajib(r1.status === 200, `/selamat-datang status ${r1.status}`);
    wajib(r2.status === 200, `/masuk status ${r2.status}`);
    if (CEK_JALUR_D) {
      wajib(teksSelamatDatang.includes("ASN Fungsional"), "/selamat-datang belum memuat contoh ASN Fungsional");
    }
  });

  await cek("GET /robots.txt & /sitemap.xml -> 200", async () => {
    const [rRobots, rSitemap] = await Promise.all([
      fetch(`${TARGET}/robots.txt`),
      fetch(`${TARGET}/sitemap.xml`),
    ]);
    wajib(rRobots.status === 200, `/robots.txt status ${rRobots.status}`);
    wajib(rSitemap.status === 200, `/sitemap.xml status ${rSitemap.status}`);
    const teksRobots = await rRobots.text();
    const teksSitemap = await rSitemap.text();
    wajib(teksRobots.includes("Sitemap:"), "/robots.txt tidak memuat Sitemap:");
    wajib(teksRobots.includes("Disallow: /admin"), "/robots.txt tidak memuat Disallow: /admin");
    wajib(teksSitemap.includes("<urlset"), "/sitemap.xml bukan XML urlset");
    wajib(teksSitemap.includes("/bantuan/istilah"), "/sitemap.xml belum memuat /bantuan/istilah");
    wajib(!teksSitemap.includes("/selamat-datang"), "/sitemap.xml tidak boleh memuat /selamat-datang");
  });

  if (CEK_JALUR_D) {
    await cek("GET /fitur, /fitur/catat, /bantuan, /tentang, /privasi, /syarat -> 200", async () => {
      const daftar = await Promise.all(
        ["/fitur", "/fitur/catat", "/bantuan", "/tentang", "/privasi", "/syarat"].map((p) => fetch(`${TARGET}${p}`)),
      );
      for (const r of daftar) {
        wajib(r.status === 200, `Halaman publik ${r.url} status ${r.status}`);
      }
    });
  }

  await cek("GET /llms.txt -> 200 Markdown dokumentasi MCP", async () => {
    const res = await fetch(`${TARGET}/llms.txt`);
    wajib(res.status === 200, `Status ${res.status}`);
    const teks = await res.text();
    wajib(teks.includes("/api/mcp"), "Tidak memuat /api/mcp");
    wajib(teks.includes("OAuth 2.1"), "Tidak memuat OAuth 2.1");
    wajib(teks.includes("ambil_realisasi"), "Tidak memuat tool ambil_realisasi");
    wajib(teks.includes("ubah_log_terverifikasi"), "Tidak memuat tool ubah_log_terverifikasi");
    wajib(teks.includes("ambil_rencana_aksi"), "Tidak memuat tool ambil_rencana_aksi");
    wajib(teks.includes("susun_draf_rencana_aksi"), "Tidak memuat tool susun_draf_rencana_aksi");
    wajib(teks.includes("simpan_rencana_aksi_terverifikasi"), "Tidak memuat tool simpan_rencana_aksi_terverifikasi");
  });

  await cek("GET /.well-known/oauth-protected-resource (RFC 9728) -> 200", async () => {
    const [r1, r2] = await Promise.all([
      fetch(`${TARGET}/.well-known/oauth-protected-resource`),
      fetch(`${TARGET}/.well-known/oauth-protected-resource/api/mcp`),
    ]);
    wajib(r1.status === 200, `Root PRM status ${r1.status}`);
    wajib(r2.status === 200, `Scoped PRM status ${r2.status}`);
    const j1 = await r1.json();
    wajib(String(j1.resource).endsWith("/api/mcp"), `Resource salah: ${j1.resource}`);
    wajib(Array.isArray(j1.authorization_servers) && j1.authorization_servers.length > 0, "authorization_servers kosong");
  });

  await cek("GET /.well-known/oauth-authorization-server (RFC 8414) -> 200", async () => {
    const res = await fetch(`${TARGET}/.well-known/oauth-authorization-server`);
    wajib(res.status === 200, `Status ${res.status}`);
    const json = await res.json();
    wajib(String(json.authorization_endpoint).endsWith("/mcp/oauth/authorize"), "authorization_endpoint salah");
    wajib(String(json.token_endpoint).endsWith("/api/mcp/oauth/token"), "token_endpoint salah");
    wajib(String(json.registration_endpoint).endsWith("/api/mcp/oauth/register"), "registration_endpoint salah");
    wajib(
      Array.isArray(json.code_challenge_methods_supported) && json.code_challenge_methods_supported.includes("S256"),
      "PKCE S256 tidak didukung",
    );
  });

  await cek("OPTIONS /api/mcp Origin resmi -> 204 CORS spesifik", async () => {
    const originResmi = new URL(TARGET).origin;
    const res = await fetch(`${TARGET}/api/mcp`, {
      method: "OPTIONS",
      headers: { Origin: originResmi },
    });
    wajib(res.status === 204, `Status ${res.status}`);
    wajib(
      res.headers.get("access-control-allow-origin") === originResmi,
      `CORS origin tidak cocok: ${res.headers.get("access-control-allow-origin")}`,
    );
  });

  await cek("OPTIONS /api/mcp Origin asing -> 403", async () => {
    const res = await fetch(`${TARGET}/api/mcp`, {
      method: "OPTIONS",
      headers: { Origin: "https://evil.example" },
    });
    wajib(res.status === 403, `Seharusnya 403, dapat ${res.status}`);
  });

  await cek("POST /api/mcp tanpa token -> 401 JSON-RPC -32001 & WWW-Authenticate", async () => {
    const res = await fetch(`${TARGET}/api/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    wajib(res.status === 401, `Status ${res.status}`);
    const www = res.headers.get("www-authenticate") || "";
    wajib(www.includes("resource_metadata="), `WWW-Authenticate tidak lengkap: ${www}`);
    const json = await res.json();
    wajib(json?.error?.code === -32001, `Error code salah: ${JSON.stringify(json)}`);
  });

  await cek("POST /api/mcp payload > 512 KB -> 413 JSON-RPC -32013", async () => {
    const besar = JSON.stringify({ data: "x".repeat(550 * 1024) });
    const res = await fetch(`${TARGET}/api/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: besar,
    });
    wajib(res.status === 413, `Seharusnya 413, dapat ${res.status}`);
    const json = await res.json();
    wajib(json?.error?.code === -32013, `Error code salah: ${JSON.stringify(json)}`);
  });

  await cek("GET /mcp/oauth/authorize tanpa sesi -> 307 ke /masuk?next=...", async () => {
    const res = await fetch(`${TARGET}/mcp/oauth/authorize?client_id=uji`, { redirect: "manual" });
    wajib(res.status === 307 || res.status === 308, `Status ${res.status}`);
    const loc = res.headers.get("location") || "";
    wajib(loc.includes("/masuk") && loc.includes("next="), `Location redirect tidak valid: ${loc}`);
  });

  await cek("POST /api/mcp/oauth/register redirect_uri tidak aman -> 400", async () => {
    const res = await fetch(`${TARGET}/api/mcp/oauth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ client_name: "Uji", redirect_uris: ["http://evil.example/cb"] }),
    });
    wajib(res.status === 400, `Seharusnya 400, dapat ${res.status}`);
    const json = await res.json();
    wajib(json.error === "invalid_client_metadata", `Error salah: ${JSON.stringify(json)}`);
  });

  await cek("Guard autentikasi API privat tanpa sesi -> 401", async () => {
    const cekEndpoint = async (jalur, method = "GET", body) => {
      const r = await fetch(`${TARGET}${jalur}`, {
        method,
        headers: { Origin: ORIGIN, ...(body ? { "Content-Type": "application/json" } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      wajib(r.status === 401, `${jalur} mengembalikan ${r.status}, seharusnya 401`);
    };

    await cekEndpoint("/api/integrasi/mcp", "GET");
    await cekEndpoint("/api/pengguna/kunci-ai/uji", "POST", { penyedia: "openai" });
    await cekEndpoint("/api/catat", "POST", { pesan: "uji tanpa sesi" });
    await cekEndpoint("/api/admin/token", "GET");

    if (CEK_JALUR_A) {
      await cekEndpoint("/api/catat/transkrip", "POST");
      await cekEndpoint("/api/ekstensi/catat", "POST", { pesan: "uji cepat" });
      await cekEndpoint("/api/ekstensi/catat/setujui", "POST", {
        pesanId: "00000000-0000-0000-0000-000000000000",
        indeks: 0,
      });
    }

    if (CEK_JALUR_B) {
      await cekEndpoint("/api/integrasi/webhook", "GET");
      await cekEndpoint("/api/integrasi/webhook/uji", "POST", {
        id: "00000000-0000-0000-0000-000000000000",
      });
      await cekEndpoint("/api/admin/cron", "GET");
      await cekEndpoint("/api/cron/pemeliharaan", "POST");
    }

    if (CEK_JALUR_C) {
      await cekEndpoint("/api/realisasi", "POST", { periode: "TW1", rhkCode: "U-1" });
      await cekEndpoint("/api/impor", "POST");
      await cekEndpoint("/api/log/impor/pdf", "POST");
    }
  });

  const gagal = hasil.filter((h) => !h.ok);
  console.log(`\nRingkasan: ${hasil.length - gagal.length}/${hasil.length} pemeriksaan lulus.`);
  if (gagal.length > 0) process.exit(1);
}

utama();
