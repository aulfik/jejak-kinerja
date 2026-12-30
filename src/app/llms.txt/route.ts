import { asalPublik } from "@/lib/asal";
import { daftarArtikel } from "@/lib/bantuan";
import { FITUR } from "@/lib/fitur";
import { bacaEmailKontak, daftarLabelKanalAktif } from "@/lib/kontak";
import { ambilKontakAdmin } from "@/lib/kontak-server";
import { KREDIT_AWAL, PAKET_KREDIT, rupiah, tautanBayarPaket } from "@/lib/kredit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const origin = asalPublik(request);
  const emailKontak = bacaEmailKontak();
  const { telegram, wa } = await ambilKontakAdmin();
  const kanalKontak = daftarLabelKanalAktif({ telegram, wa, email: emailKontak });
  const teksKontak = kanalKontak.length > 0 ? `${kanalKontak.join(", ")}, ` : "";
  const daftarPaket = PAKET_KREDIT.map((p) => {
    const link = tautanBayarPaket(p.nama);
    const dasar = `${p.nama}: ${rupiah(p.harga)} untuk ${p.kredit.toLocaleString("id-ID")} kredit`;
    return link ? `${dasar} (${link})` : dasar;
  }).join("; ");
  const daftarHalamanFitur = FITUR.map(
    (f) => `- [${f.nama}](${origin}/fitur/${f.slug}): ${f.ringkasan}`,
  ).join("\n");
  const daftarPanduan = daftarArtikel()
    .map((a) => `- [${a.judul}](${origin}/bantuan/${a.slug}): ${a.ringkasan}`)
    .join("\n");

  const isi = `# Jejak Kinerja: Asisten Log SKP, Realisasi, dan Integrasi MCP

Jejak Kinerja adalah asisten dokumentasi kinerja harian dan realisasi SKP (PermenPANRB No. 6/2022) untuk ASN (PNS, PPPK, pelaksana, pejabat fungsional, tenaga kependidikan, dan dosen) di Indonesia. Proyek ini bersifat sumber terbuka (AGPL-3.0), independen, serta tidak berafiliasi dengan BKN, KemenPANRB, Kemdiktisaintek, atau instansi mana pun.

## Harga & Akses
- Akun baru mendapat ${KREDIT_AWAL} kredit gratis sekali pakai tanpa kartu kredit.
- Paket kredit layanan cloud terkelola (kredit tidak hangus, tanpa langganan berulang): ${daftarPaket}. Pembelian paket kredit (Paket Dasar maupun Paket Hemat) otomatis mengaktifkan akses ekstensi Chrome pengisi portal e-Kinerja.
- Melihat, mengubah, dan mengekspor log ke CSV selalu gratis tanpa kredit.
- Mendukung pemasangan mandiri (self-hosted) dan kunci API pribadi (BYOK: Anthropic, OpenAI, atau endpoint kompatibel OpenAI termasuk River AI).

## Halaman Publik
- [Beranda](${origin}/): Ringkasan produk, video demo 5 tahap, contoh ASN Pejabat Fungsional/Pelaksana dan Dosen ASN, harga kredit, dan FAQ.
- [Demo Interaktif](${origin}/demo): Jelajahi isi aplikasi dengan data fiktif ASN dan Dosen serta tur interaktif 10 langkah tanpa login.
- [Ringkasan Fitur](${origin}/fitur): Alur lengkap catat kegiatan, susun realisasi, dan pengisian portal.
${daftarHalamanFitur}
- [Pusat Bantuan](${origin}/bantuan): Panduan langkah demi langkah dan pencarian artikel.
- [Daftar Istilah Kinerja](${origin}/bantuan/istilah): Glosarium istilah RHK, IKI, Triwulan, Satuan, Bukti Dukung, dan Bahasa Hasil.
- [Tentang](${origin}/tentang): Prinsip produk, lisensi AGPL-3.0, pengelola perorangan, dan tautan repositori GitHub.
- [Kontak](${origin}/kontak): Kanal dukungan (${teksKontak}GitHub Issues, dan formulir laporan masalah).
- [Kebijakan Privasi](${origin}/privasi): Isolasi basis data RLS, redaksi NIP 18 digit otomatis, dan kebijakan Google Drive (drive.file).
- [Syarat Layanan](${origin}/syarat): Ketentuan layanan cloud, paket kredit, dan tanggung jawab verifikasi pengguna.
- [Peta Situs XML](${origin}/sitemap.xml): Daftar kanonis seluruh halaman publik yang dapat diindeks.

## Panduan & Artikel Bantuan
${daftarPanduan}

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
- \`ambil_rencana_aksi\`: Membaca butir Rencana Aksi tersimpan per tahun, periode, dan RHK (termasuk kolom Progress Harian bila aktif).
- \`cek_hari_kosong\`: Memeriksa tanggal hari kerja pada suatu bulan yang belum memiliki log.
- \`cek_saldo_kredit\`: Memeriksa saldo kredit tersedia, ditahan, dan status BYOK.
- \`daftar_ingatan\`: Membaca daftar ingatan pengguna.
- \`ekspor_csv\`: Menghasilkan isi CSV log kegiatan format e-SKP.

### AI Server (Wajib scope \`tulis\`, memotong kredit jika tidak memakai BYOK)
- \`susun_draf_log\`: Menyusun draf log dari cerita kegiatan (tidak langsung disimpan ke tabel \`logs\`).
- \`susun_realisasi_ai\`: Menyusun draf narasi realisasi satu RHK pada suatu periode.
- \`susun_draf_rencana_aksi\`: Menyusun draf butir Rencana Aksi satu RHK pada suatu periode.
- \`usulkan_pemetaan_rhk\`: Mengusulkan RHK untuk log berstatus menunggu RHK.

### Mutasi Terverifikasi (Wajib scope \`tulis\` + persetujuan manusia)
- \`simpan_ingatan\`: Menyimpan fakta berulang ke ingatan pengguna.
- \`simpan_log_terverifikasi\`: Menyimpan log ke database (wajib \`konfirmasiPengguna: true\`, mendukung \`idempotencyKey\`).
- \`ubah_log_terverifikasi\`: Memperbarui log tersimpan milik pengguna (wajib \`konfirmasiPengguna: true\`).
- \`simpan_realisasi_terverifikasi\`: Menyimpan narasi realisasi (wajib \`konfirmasiPengguna: true\`).
- \`simpan_rencana_aksi_terverifikasi\`: Menyimpan butir Rencana Aksi (wajib \`konfirmasiPengguna: true\`).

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
