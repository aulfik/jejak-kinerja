import { asalPublik } from "@/lib/asal";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const origin = asalPublik(request);

  const isi = `# Jejak Kinerja — Dokumentasi Integrasi AI & MCP

Jejak Kinerja adalah asisten dokumentasi kinerja harian dan realisasi SKP (PermenPANRB 6/2022) untuk ASN dan pegawai di Indonesia.

## Server MCP (Model Context Protocol)
- Endpoint Remote (Streamable HTTP): ${origin}/api/mcp
- Metode Autentikasi:
  1. **OAuth 2.1 + PKCE + Dynamic Client Registration (RFC 9728 / RFC 8414 / RFC 7591):**
     - Protected Resource Metadata: ${origin}/.well-known/oauth-protected-resource
     - Authorization Server Metadata: ${origin}/.well-known/oauth-authorization-server
     - Scope: \`baca\` (hanya baca) atau \`tulis\` (baca, susun draf, simpan terverifikasi)
  2. **Bearer Token Statis:** Buat token \`jk_mcp_...\` di ${origin}/integrasi dan kirim header \`Authorization: Bearer <token>\`.
  3. **Stdio Wrapper Lokal:** \`scripts/mcp-server.cjs\` dengan env \`JEJAK_MCP_TOKEN\` dan \`JEJAK_MCP_URL=${origin}/api/mcp\`.

## Resources MCP
- \`jejak://soul\`: Prinsip kerja, batas persetujuan manusia, dan aturan anti-fabrikasi.
- \`jejak://skill/{nama}\`: Prosedur SKILL.md (\`log-harian\`, \`realisasi-periode\`, \`impor-rencana-skp\`, \`petakan-log\`, \`revisi-log\`, \`revisi-realisasi\`, \`revisi-rencana\`, \`impor-log\`).
- \`jejak://rencana/{tahun}\`: Daftar RHK aktif dan target indikator pengguna pada tahun tersebut.
- \`jejak://ingatan\`: Butir ingatan dan kebiasaan kerja pengguna yang aktif.

## Tools MCP
### Baca & Ekspor (Tanpa memotong kredit)
- \`ambil_rencana_skp\`: Membaca Rencana SKP aktif beserta RHK dan statistik log.
- \`cari_log\`: Menyaring log kegiatan berdasarkan tahun, periode TW, RHK, kata kunci, atau status menunggu RHK.
- \`ambil_realisasi\`: Membaca narasi realisasi tersimpan per tahun, periode, dan RHK.
- \`cek_hari_kosong\`: Memeriksa tanggal hari kerja pada suatu bulan yang belum memiliki log.
- \`cek_saldo_kredit\`: Memeriksa saldo kredit tersedia, ditahan, dan status BYOK.
- \`daftar_ingatan\`: Membaca daftar ingatan pengguna.
- \`ekspor_csv\`: Menghasilkan isi CSV log kegiatan format e-SKP.

### AI Server (Wajib scope \`tulis\`, memotong kredit jika tidak memakai BYOK)
- \`susun_draf_log\`: Menyusun draf log dari cerita kegiatan (tidak langsung disimpan ke tabel \`logs\`).
- \`susun_realisasi_ai\`: Menyusun draf narasi realisasi satu RHK pada suatu periode.
- \`usulkan_pemetaan_rhk\`: Mengusulkan RHK untuk log berstatus menunggu RHK.

### Mutasi Terverifikasi (Wajib scope \`tulis\` + persetujuan manusia)
- \`simpan_ingatan\`: Menyimpan fakta berulang ke ingatan pengguna.
- \`simpan_log_terverifikasi\`: Menyimpan log ke database (wajib \`konfirmasiPengguna: true\`, mendukung \`idempotencyKey\`).
- \`ubah_log_terverifikasi\`: Memperbarui log tersimpan milik pengguna (wajib \`konfirmasiPengguna: true\`).
- \`simpan_realisasi_terverifikasi\`: Menyimpan narasi realisasi (wajib \`konfirmasiPengguna: true\`).

## Prompts MCP
- \`catat-kegiatan-harian\`
- \`evaluasi-triwulan\`
- \`ubah-commit-riset-ke-log\`

## Aturan Keselamatan & Batas Laju
- Prinsip \`SOUL.md\`: AI menyusun draf, manusia memeriksa dan menyetujui. Jangan memanggil tool \`*_terverifikasi\` tanpa konfirmasi langsung pengguna.
- Batas laju MCP: 60 permintaan per 60 detik per token (maksimal 5 bersamaan); fitur AI dibatasi 20 permintaan per 60 detik per pengguna.
- Endpoint kesehatan layanan: ${origin}/api/health
`;

  return new Response(isi, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      Vary: "Host, X-Forwarded-Host, X-Forwarded-Proto",
    },
  });
}
