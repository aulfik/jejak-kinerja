#!/usr/bin/env node
// Pemantau keluaran AI untuk uji manual: `npm run pantau`, lalu buka http://127.0.0.1:3100.
// Membaca rekaman dari jejak-ai/ (ditulis aplikasi bila AI_JEJAK=1) dan menyimpan catatan penguji.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const data = require("./data.cjs");

const PORT = Number(process.env.PANTAU_PORT || 3100);
const HALAMAN = path.join(__dirname, "halaman.html");

function labelRekaman(r) {
  const m = r.masukan || "";
  if (r.fitur.startsWith("revisi_")) {
    const p = m.match(/<permintaan>\n?([\s\S]*?)\n?<\/permintaan>/);
    return (p ? p[1] : "").trim().slice(0, 120);
  }
  if (r.fitur === "log") {
    const cerita = m.match(/<cerita_baru>\n?([\s\S]*?)\n?<\/cerita_baru>/);
    return (cerita ? cerita[1] : m).trim().slice(0, 120);
  }
  if (r.fitur === "realisasi") {
    const kode = r.hasil?.rhkCode || (m.match(/<rhk code="([^"]+)"/) || [])[1] || "?";
    return `${kode} · ${r.periode || "?"}`;
  }
  if (r.fitur === "impor") {
    return r.hasil?.rhk ? `${r.hasil.rhk.length} RHK · ${r.hasil.pegawai?.nama || "tanpa nama"}` : "Rencana SKP";
  }
  return "";
}

// Perbandingan memanggil database; disimpan sebentar supaya polling halaman tidak membebani Docker.
let simpanan = { waktu: 0, jumlah: -1, hasil: null };
function perbandingan(rekaman) {
  const sekarang = Date.now();
  if (simpanan.hasil && sekarang - simpanan.waktu < 4000 && simpanan.jumlah === rekaman.length) {
    return simpanan.hasil;
  }
  const hasil = data.lengkapiPerbandingan(rekaman);
  simpanan = { waktu: sekarang, jumlah: rekaman.length, hasil };
  return hasil;
}

function daftar() {
  const rekaman = data.bacaRekaman();
  const catatan = data.bacaCatatan();
  const { galatDb, banding } = perbandingan(rekaman);
  const jumlahUlang = {};
  for (const r of rekaman) if (r.ulangDari) jumlahUlang[r.ulangDari] = (jumlahUlang[r.ulangDari] || 0) + 1;
  return {
    galatDb,
    tag: data.LABEL_TAG,
    promptTerbaru: promptTerbaru(rekaman),
    rekaman: rekaman.map((r) => ({
      id: r.id,
      waktu: r.waktu,
      sumber: r.sumber,
      ulangDari: r.ulangDari,
      fitur: r.fitur,
      model: r.model,
      effort: r.effort,
      durasiMs: r.durasiMs,
      token: r.token,
      promptHash: r.promptHash,
      skill: r.skill ?? null,
      label: labelRekaman(r),
      masalah: data.masalahTeknis(r),
      banding: data.ringkasBanding(banding[r.id]),
      catatan: catatan[r.id] || null,
      jumlahUlang: jumlahUlang[r.id] || 0,
    })),
  };
}

/** Versi prompt terakhir yang dipakai per fitur, untuk menandai rekaman dengan prompt lama. */
function promptTerbaru(rekaman) {
  const p = {};
  for (const r of rekaman) if (!p[r.fitur]) p[r.fitur] = r.promptHash;
  return p;
}

function detail(id) {
  const rekaman = data.bacaRekaman();
  const r = rekaman.find((x) => x.id === id);
  if (!r) return null;
  const { galatDb, banding } = perbandingan(rekaman);
  const catatan = data.bacaCatatan();
  return {
    rekaman: { ...r, masalah: data.masalahTeknis(r), label: labelRekaman(r) },
    banding: banding[r.id] || null,
    galatDb,
    catatan: catatan[r.id] || null,
    asal: r.ulangDari ? rekaman.find((x) => x.id === r.ulangDari) || null : null,
    ulangan: rekaman
      .filter((x) => x.ulangDari === r.id)
      .map((x) => ({ ...x, masalah: data.masalahTeknis(x) })),
    tag: data.LABEL_TAG,
  };
}

function kirimJson(res, status, isi) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(isi));
}

function bacaBody(req) {
  return new Promise((ok, gagal) => {
    let isi = "";
    req.on("data", (d) => {
      isi += d;
      if (isi.length > 1e6) req.destroy();
    });
    req.on("end", () => {
      try {
        ok(JSON.parse(isi || "{}"));
      } catch (e) {
        gagal(e);
      }
    });
  });
}

const server = http.createServer(async (req, res) => {
  const hostHeader = String(req.headers.host || "").trim().toLowerCase();
  if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(hostHeader)) {
    return kirimJson(res, 403, { galat: "Host tidak diizinkan." });
  }
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  try {
    if (req.method === "GET" && url.pathname === "/") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
      return res.end(fs.readFileSync(HALAMAN));
    }
    if (req.method === "GET" && url.pathname === "/api/daftar") return kirimJson(res, 200, daftar());
    if (req.method === "GET" && url.pathname.startsWith("/api/rekaman/")) {
      const d = detail(decodeURIComponent(url.pathname.slice("/api/rekaman/".length)));
      return d ? kirimJson(res, 200, d) : kirimJson(res, 404, { galat: "Rekaman tidak ditemukan." });
    }
    if (req.method === "GET" && url.pathname.startsWith("/api/prompt/")) {
      const teks = data.bacaPrompt(url.pathname.slice("/api/prompt/".length));
      return teks === null ? kirimJson(res, 404, { galat: "Prompt tidak ditemukan." }) : kirimJson(res, 200, { teks });
    }
    if (req.method === "POST" && url.pathname === "/api/catatan") {
      // Tolak permintaan dari situs lain yang dibuka di browser yang sama.
      const asal = req.headers.origin;
      if (asal && !/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(asal)) {
        return kirimJson(res, 403, { galat: "Asal permintaan ditolak." });
      }
      const body = await bacaBody(req);
      if (!body.id) return kirimJson(res, 400, { galat: "id wajib." });
      return kirimJson(res, 200, data.simpanCatatan(body));
    }
    kirimJson(res, 404, { galat: "Tidak ditemukan." });
  } catch (e) {
    console.error(e);
    kirimJson(res, 500, { galat: e.message });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Pemantau AI berjalan di http://127.0.0.1:${PORT}`);
  console.log(`Membaca rekaman dari ${data.DIR}`);
  if (!fs.existsSync(path.join(data.DIR, "panggilan"))) {
    console.log("Belum ada rekaman. Pastikan AI_JEJAK=1 di .env.local, lalu jalankan ulang npm run dev.");
  }
});
