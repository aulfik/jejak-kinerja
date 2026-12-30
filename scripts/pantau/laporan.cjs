#!/usr/bin/env node
// Laporan uji manual AI untuk memperbaiki prompt: `npm run pantau:laporan [-- --sejak 2026-11-09] [--fitur log]`.
// Menulis jejak-ai/laporan/laporan-<waktu>.md berisi statistik dan kasus yang perlu ditelaah.
const fs = require("node:fs");
const path = require("node:path");
const data = require("./data.cjs");

const args = process.argv.slice(2);
const arg = (nama) => {
  const i = args.indexOf(nama);
  return i >= 0 ? args[i + 1] : undefined;
};
const sejak = arg("--sejak");
const fitur = arg("--fitur");
const BATAS_MASUKAN = Number(arg("--batas") || 4000);

const semua = data.bacaRekaman();
const rekaman = semua.filter(
  (r) => r.sumber === "aplikasi" && (!sejak || r.waktu >= sejak) && (!fitur || r.fitur === fitur),
);
if (!rekaman.length) {
  console.log("Belum ada rekaman yang cocok. Pastikan AI_JEJAK=1 di .env.local dan fitur AI sudah dipakai.");
  process.exit(0);
}
const catatan = data.bacaCatatan();
const { galatDb, banding } = data.lengkapiPerbandingan(semua);

const potong = (s, n) => {
  const t = String(s ?? "");
  return t.length > n ? `${t.slice(0, n)}\n… (${t.length - n} karakter lagi, lihat rekaman lengkap)` : t;
};
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
};
const p90 = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * 0.9))] : 0;
};
const blok = (isi, bahasa = "") => "```" + bahasa + "\n" + String(isi ?? "").replace(/```/g, "ˋˋˋ") + "\n```";

const L = [];
const waktuAwal = rekaman[rekaman.length - 1].waktu;
const waktuAkhir = rekaman[0].waktu;
L.push(`# Laporan uji manual AI`);
L.push("");
const lokasi = path.relative(data.REPO, data.DIR);
L.push(`Dibuat ${new Date().toISOString()} dari \`${lokasi.startsWith("..") ? data.DIR : lokasi}/\`.`);
L.push(`Rentang rekaman: ${waktuAwal} s.d. ${waktuAkhir}. Model: ${[...new Set(rekaman.map((r) => r.model))].join(", ")}.`);
if (galatDb) L.push(`\n> ${galatDb} Perbandingan dengan hasil simpanan pengguna tidak tersedia.`);
L.push("");

// ---------- Statistik per fitur ----------
L.push(`## Statistik per fitur`);
L.push("");
L.push(`| Fitur | Panggilan | Galat | Keluar skema | Terpotong | Tidak lengkap | Durasi median / p90 | Token keluar median | Versi prompt |`);
L.push(`|---|---|---|---|---|---|---|---|---|`);
for (const f of ["log", "realisasi", "impor", "revisi_rencana", "revisi_log", "revisi_realisasi", "petakan_log", "impor_log", "rencana_aksi"]) {
  const r = rekaman.filter((x) => x.fitur === f);
  if (!r.length) continue;
  const hitung = (fn) => r.filter(fn).length;
  const dur = r.map((x) => x.durasiMs / 1000);
  L.push(
    `| ${f} | ${r.length} | ${hitung((x) => x.galat && !x.galatSkema && x.finishReason !== "length")} | ${hitung((x) => x.galatSkema)} | ${hitung((x) => x.finishReason === "length")} | ${hitung((x) => x.masalahPeriksa)} | ${median(dur).toFixed(1)} / ${p90(dur).toFixed(1)} dtk | ${median(r.map((x) => x.token.output))} | ${[...new Set(r.map((x) => (x.skill ? `${x.skill} ` : "") + x.promptHash))].join(", ")} |`,
  );
}
L.push("");

// ---------- Perubahan pengguna ----------
const logBanding = rekaman.filter((r) => r.fitur === "log" && banding[r.id]?.entri).flatMap((r) => banding[r.id].entri);
if (logBanding.length) {
  const field = {};
  for (const e of logBanding) for (const p of e.perubahan) field[p.field] = (field[p.field] || 0) + 1;
  L.push(`## Perubahan pengguna pada draf log`);
  L.push("");
  L.push(
    `${logBanding.length} entri draf: ${logBanding.filter((e) => e.status === "sama").length} disimpan apa adanya, ${logBanding.filter((e) => e.status === "diubah").length} diubah, ${logBanding.filter((e) => e.status === "tidak disimpan").length} tidak disimpan.`,
  );
  if (Object.keys(field).length) {
    L.push("");
    L.push(`Field yang paling sering diubah: ${Object.entries(field).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} (${v})`).join(", ")}.`);
  }
  L.push("");
}
const realBanding = rekaman.filter((r) => r.fitur === "realisasi" && banding[r.id]).map((r) => banding[r.id]);
if (realBanding.length) {
  const diubah = realBanding.filter((b) => b.status === "diubah");
  L.push(`## Perubahan pengguna pada narasi realisasi`);
  L.push("");
  L.push(
    `${realBanding.filter((b) => b.status === "sama").length} disimpan apa adanya, ${diubah.length} diubah${diubah.length ? ` (kemiripan rata-rata ${Math.round(diubah.reduce((a, b) => a + b.kemiripan, 0) / diubah.length)}%)` : ""}, ${realBanding.filter((b) => b.status === "tidak disimpan").length} tidak disimpan.`,
  );
  L.push("");
}

// ---------- Penilaian penguji ----------
const dinilai = rekaman.filter((r) => catatan[r.id]?.nilai || catatan[r.id]?.komentar);
if (dinilai.length) {
  const tag = {};
  for (const r of dinilai) for (const t of catatan[r.id].tag || []) tag[t] = (tag[t] || 0) + 1;
  L.push(`## Penilaian penguji`);
  L.push("");
  L.push(
    `${dinilai.length} dari ${rekaman.length} panggilan dinilai: ${["bagus", "kurang", "salah"].map((n) => `${dinilai.filter((r) => catatan[r.id].nilai === n).length} ${n}`).join(", ")}.`,
  );
  if (Object.keys(tag).length) {
    L.push("");
    L.push(`Tag: ${Object.entries(tag).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} (${v})`).join(", ")}.`);
  }
  L.push("");
}

// ---------- Kasus untuk ditelaah ----------
function skor(r) {
  const c = catatan[r.id];
  let s = 0;
  if (c?.nilai === "salah") s += 100;
  if (c?.nilai === "kurang") s += 60;
  if (c?.komentar || c?.harapan) s += 20;
  if (r.galat) s += 50;
  if (r.masalahPeriksa) s += 30;
  const b = data.ringkasBanding(banding[r.id]);
  if (b && /diubah|tidak disimpan/.test(b)) s += 25;
  if (c?.nilai === "bagus" && !r.galat) s = 0;
  return s;
}
const kasus = rekaman.filter((r) => skor(r) > 0).sort((a, b) => skor(b) - skor(a));

L.push(`## Kasus untuk ditelaah (${kasus.length})`);
L.push("");
L.push(`Diurutkan dari yang paling penting: dinilai salah/kurang, galat, lalu draf yang diubah pengguna.`);
L.push(`Rekaman lengkap: cari \`id\` di \`jejak-ai/panggilan/*.jsonl\`; system prompt di \`jejak-ai/prompt/<hash>.txt\`.`);
L.push("");

kasus.forEach((r, n) => {
  const c = catatan[r.id];
  const b = banding[r.id];
  L.push(`### ${n + 1}. ${r.fitur} · ${r.waktu}`);
  L.push("");
  L.push(`- id: \`${r.id}\` · prompt \`${r.promptHash}\`${r.skill ? ` (${r.skill})` : ""} · ${r.model} · ${(r.durasiMs / 1000).toFixed(1)} dtk · token ${r.token.input}/${r.token.output}`);
  const m = data.masalahTeknis(r);
  if (m.length) L.push(`- Masalah teknis: ${m.join(", ")}`);
  if (r.galat) L.push(`- Galat: ${r.galat}`);
  if (r.masalahPeriksa) L.push(`- Pemeriksaan kelengkapan: ${r.masalahPeriksa}`);
  if (r.galatSkema) L.push(`- Pelanggaran skema: ${r.galatSkema.slice(0, 5).map((i) => `${(i.path || []).join(".")}: ${i.message}`).join("; ")}`);
  if (c?.nilai) L.push(`- Nilai penguji: **${c.nilai}**${c.tag?.length ? ` (${c.tag.join(", ")})` : ""}`);
  if (c?.komentar) L.push(`- Komentar penguji: ${c.komentar.replace(/\n/g, " ")}`);
  L.push("");
  if (c?.harapan) {
    L.push(`Harapan penguji:`);
    L.push(blok(c.harapan));
    L.push("");
  }

  L.push(`Masukan:`);
  if (r.fitur.startsWith("revisi_")) {
    const p = (r.masukan || "").match(/<permintaan>\n?([\s\S]*?)\n?<\/permintaan>/);
    L.push(blok(p ? p[1] : potong(r.masukan, BATAS_MASUKAN)));
    L.push(`<details><summary>Konteks lengkap</summary>\n\n${blok(potong(r.masukan, BATAS_MASUKAN))}\n</details>`);
  } else if (r.fitur === "log") {
    const cerita = (r.masukan || "").match(/<cerita_baru>\n?([\s\S]*?)\n?<\/cerita_baru>/);
    L.push(blok(cerita ? cerita[1] : potong(r.masukan, BATAS_MASUKAN)));
    L.push(`<details><summary>Konteks lengkap</summary>\n\n${blok(potong(r.masukan, BATAS_MASUKAN))}\n</details>`);
  } else {
    L.push(blok(potong(r.masukan, BATAS_MASUKAN)));
  }
  L.push("");

  if (r.hasil) {
    L.push(`Keluaran:`);
    L.push(blok(potong(JSON.stringify(r.hasil, null, 2), 6000), "json"));
    L.push("");
  } else if (r.keluaranMentah) {
    L.push(`Keluaran mentah:`);
    L.push(blok(potong(r.keluaranMentah, 3000)));
    L.push("");
  }

  if (b) {
    const ubah = [];
    if (b.entri) {
      for (const e of b.entri) {
        if (e.status === "tidak disimpan") ubah.push(`- Entri ${e.indeks + 1}: tidak disimpan pengguna`);
        for (const p of e.perubahan) ubah.push(`- Entri ${e.indeks + 1} \`${p.field}\`: "${p.draf}" → "${p.simpan}"`);
      }
    } else if (b.rhk) {
      for (const x of b.rhk) {
        if (x.status === "ditambah pengguna" || x.status === "dihapus pengguna") ubah.push(`- ${x.code}: ${x.status}`);
        for (const p of x.perubahan) ubah.push(`- ${x.code} \`${p.field}\`: "${potong(p.draf, 400)}" → "${potong(p.simpan, 400)}"`);
      }
    } else if (b.status === "diubah") {
      ubah.push(`- Narasi diubah (kemiripan ${b.kemiripan}%)`);
      ubah.push("");
      ubah.push(`Draf AI:`);
      ubah.push(blok(b.draf));
      ubah.push(`Disimpan pengguna:`);
      ubah.push(blok(b.simpan));
    }
    if (ubah.length) {
      L.push(`Perubahan pengguna:`);
      L.push("");
      L.push(...ubah);
      L.push("");
    }
  }

  if (r.penalaran) {
    L.push(`<details><summary>Penalaran model (${r.penalaran.length} karakter)</summary>\n\n${blok(potong(r.penalaran, 3000))}\n</details>`);
    L.push("");
  }
});

L.push(`---`);
L.push("");
L.push(`Langkah berikutnya: minta Claude "telaah laporan ini dan perbaiki prompt", lalu jalankan`);
L.push(`\`npm run pantau:ulang -- --bertanda\` untuk menguji ulang kasus di atas dengan prompt baru.`);

const dirLaporan = path.join(data.DIR, "laporan");
fs.mkdirSync(dirLaporan, { recursive: true });
const berkas = path.join(dirLaporan, `laporan-${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}.md`);
fs.writeFileSync(berkas, L.join("\n"));
console.log(`${rekaman.length} panggilan, ${kasus.length} kasus untuk ditelaah.`);
console.log(`Laporan: ${berkas}`);
