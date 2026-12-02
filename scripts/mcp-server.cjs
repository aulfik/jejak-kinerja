#!/usr/bin/env node
// Wrapper stdio lokal untuk menghubungkan AI harness (Claude Code, Cursor, Antigravity, dll.)
// ke server MCP Jejak Kinerja (remote /api/mcp atau lokal http://localhost:3000/api/mcp).
//
// Variabel lingkungan:
//   JEJAK_MCP_TOKEN  (wajib) Token MCP berawalan jk_mcp_... dari halaman /integrasi
//   JEJAK_MCP_URL    (opsional) Default: https://jejakkinerja.id/api/mcp

const readline = require("node:readline");

const token = (process.env.JEJAK_MCP_TOKEN || "").trim();
const endpoint = (process.env.JEJAK_MCP_URL || "https://jejakkinerja.id/api/mcp").trim().replace(/\/+$/, "");

if (!token) {
  process.stderr.write("Galat: JEJAK_MCP_TOKEN belum diatur. Buat token di halaman /integrasi.\n");
  process.exit(1);
}

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

function tulisBalasan(obj) {
  process.stdout.write(`${JSON.stringify(obj)}\n`);
}

async function teruskan(baris) {
  let msg;
  try {
    msg = JSON.parse(baris);
  } catch {
    return;
  }

  const punyaId = msg && Object.prototype.hasOwnProperty.call(msg, "id") && msg.id !== null && msg.id !== undefined;

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify(msg),
    });

    if (res.status === 202 || res.status === 204) return;

    const ct = res.headers.get("content-type") || "";
    const teks = await res.text();
    if (!teks.trim()) return;

    if (ct.includes("text/event-stream")) {
      for (const potongan of teks.split(/\r?\n\r?\n/)) {
        const dataBaris = potongan
          .split(/\r?\n/)
          .filter((l) => l.startsWith("data:"))
          .map((l) => l.slice(5).trim())
          .join("");
        if (!dataBaris) continue;
        try {
          tulisBalasan(JSON.parse(dataBaris));
        } catch {
          // Lewati frame SSE yang bukan JSON-RPC.
        }
      }
      return;
    }

    const json = JSON.parse(teks);
    if (punyaId || (json && json.error)) {
      tulisBalasan(json);
    }
  } catch (err) {
    if (punyaId) {
      tulisBalasan({
        jsonrpc: "2.0",
        id: msg.id,
        error: {
          code: -32000,
          message: err instanceof Error ? err.message : "Gagal menghubungi server MCP Jejak Kinerja.",
        },
      });
    }
  }
}

let antrean = Promise.resolve();
rl.on("line", (baris) => {
  const bersih = baris.trim();
  if (!bersih) return;
  antrean = antrean.then(() => teruskan(bersih));
});
