# Panduan Operasional Admin Jejak Kinerja

Panduan ini ditujukan bagi pengelola sistem untuk mengelola kredit pengguna, memeriksa kesehatan aplikasi, dan memantau biaya pemakaian AI tanpa menyematkan `service_role key` pada kode sumber Next.js/Vercel.

Anda dapat menggunakan **Panel Admin Web (`/admin`)** (memakai session login + verifikasi tabel `public.admin_users` & fungsi RPC PostgreSQL ber-RLS/authorization gate) atau perintah langsung melalui **SQL Editor Supabase** / CLI lokal.

## 0. Mendaftarkan Email Admin (`/admin`)

Hanya akun yang terdaftar di tabel `public.admin_users` (dan cocok dengan `ADMIN_EMAILS` jika variabel env server tersebut diisi) yang dapat membuka `/admin`. Pengguna biasa otomatis mendapat `404` pada `/admin` dan `403` pada `/api/admin/*`.

Dari terminal lokal (atau `--db` untuk cloud):
```bash
npm run admin:tambah -- --email admin@kampus.ac.id --catatan "Pengelola utama"
npm run admin:tambah -- --daftar
npm run admin:tambah -- --hapus --email admin@kampus.ac.id
```

Atau langsung lewat SQL Editor Supabase:
```sql
insert into public.admin_users (email, catatan)
values ('admin@kampus.ac.id', 'Pengelola utama')
on conflict (email) do nothing;
```

Halaman yang tersedia di `/admin`:
- `/admin`: ringkasan metrik pengguna, pendapatan, pemakaian token AI per fitur/model, serta 5 pembayaran terbaru.
- `/admin/pengguna`: pencarian akun pengguna dan formulir **Koreksi Kredit** (+/- dengan keterangan wajib).
- `/admin/pembayaran`: pencatatan pembayaran paket kredit (`PAKET_KREDIT` atau kustom) sekaligus penerbitan nomor kuitansi `JK/YYYY/XXXX`.
- `/admin/pengaturan`: pengeditan global `persona_bawaan` asisten AI dan status konfigurasi server.

---

## 1. Pengelolaan Kredit Pengguna

Sejak 10 November 2026 Jejak Kinerja memakai **kredit** (migrasi 0020), bukan langganan bermasa:
- Akun baru menerima 100 kredit gratis satu kali (per email; hapus akun lalu daftar ulang tidak memberi bonus lagi).
- Setiap panggilan AI memotong kredit sesuai tokennya (trigger `ai_usage_tagih`, rumus `kredit_dari_token`).
- Kredit tidak hangus. Paket dan harganya ada di `src/lib/kredit.ts` (`PAKET_KREDIT`).
- Ekstensi portal terbuka untuk akun yang **pernah membeli** paket (ada mutasi berjenis `beli`).
- Tabel `langganan` tidak dipakai lagi.

Pembayaran dilakukan di luar sistem (transfer bank atau WhatsApp admin). Setelah bukti pembayaran diverifikasi,
admin menambah kredit lewat SQL Editor (fungsi ini tidak bisa dipanggil pengguna).

### 1.1. Mencatat Pembayaran Paket
Pembayaran menambah kredit **dan** membuat nomor kuitansi berurutan per tahun (`JK/2026/0001`). Pengguna melihat
pembayarannya dan mengunduh kuitansi PDF di halaman **Kredit & Paket** (`/langganan`).

Dari terminal (paket dan harga dibaca dari `src/lib/kredit.ts`):
```bash
npm run admin:bayar -- --email dosen@kampus.ac.id --paket dasar --ref BRI-20261110-01
npm run admin:bayar -- --email dosen@kampus.ac.id --paket hemat --metode qris
# Cloud: tambahkan --db "postgresql://postgres:<sandi>@db.<ref>.supabase.co:5432/postgres" (butuh psql)
```

Atau di SQL Editor:
```sql
-- email, nama paket, kredit, nominal rupiah, metode (transfer|qris|ewallet|tunai|lainnya), nomor referensi
select public.admin_catat_pembayaran('dosen@kampus.ac.id', 'Paket Dasar', 2000, 49000, 'transfer', 'BRI-20261110-01');
```

`admin_tambah_kredit(..., 'beli')` tetap ada untuk kasus khusus tanpa kuitansi, tetapi pembayaran sungguhan
sebaiknya selalu lewat `admin_catat_pembayaran` supaya pengguna mendapat kuitansi.

### 1.2. Koreksi Saldo
Untuk mengembalikan kredit (mis. AI gagal tetapi tetap tertagih) atau menarik kredit yang salah dicatat:
```sql
select public.admin_tambah_kredit('dosen@kampus.ac.id', 25, null, 'Pengembalian impor gagal', 'koreksi');
select public.admin_tambah_kredit('dosen@kampus.ac.id', -2000, null, 'Pembatalan pembelian ganda', 'koreksi');
```

### 1.3. Saldo dan Riwayat Satu Pengguna
```sql
select m.created_at, m.jenis, m.fitur, m.jumlah, m.nominal, m.keterangan
from public.kredit_mutasi m join auth.users u on u.id = m.user_id
where u.email = 'dosen@kampus.ac.id'
order by m.created_at desc;

select coalesce(sum(m.jumlah), 0) as saldo
from public.kredit_mutasi m join auth.users u on u.id = m.user_id
where u.email = 'dosen@kampus.ac.id';
```

### 1.4. Pembayaran dan Pendapatan
```sql
select b.nomor, b.created_at, u.email, p.nama, b.paket, b.kredit, b.nominal, b.metode, b.referensi
from public.pembayaran b
join auth.users u on u.id = b.user_id
left join public.profiles p on p.id = b.user_id
order by b.created_at desc;

select date_trunc('month', created_at) as bulan, count(*) as transaksi, sum(nominal) as rupiah
from public.pembayaran group by 1 order by 1 desc;
```

### 1.5. Mengubah Rumus atau Perkiraan
Rumus kredit ada di dua tempat yang harus sama: fungsi SQL `public.kredit_dari_token` dan `kreditDariToken` di
`src/lib/kredit.ts`. Perkiraan yang ditahan sebelum panggilan AI: `public.perkiraan_kredit` dan
`PERKIRAAN_KREDIT`. Ubah lewat migrasi baru, bukan di SQL Editor, supaya lokal dan cloud tetap sama.

---

## 2. Pemantauan Pemakaian AI per Pengguna

Aplikasi mencatat pemakaian token model bahasa pada tabel `public.ai_usage`: satu baris per panggilan model, ditambah satu baris penanda kuota bermodel `reservasi` (0 token) per permintaan. Hitung permintaan dengan `count(distinct permintaan_id)` dan panggilan model dengan baris selain `reservasi`. Kueri berikut berguna untuk memantau aktivitas dan pola penggunaan per pengguna.

### 2.1. Pemakaian Token Bulan Berjalan per Pengguna
```sql
select
  u.email,
  p.nama,
  count(distinct u_ai.permintaan_id) as total_interaksi,
  sum(u_ai.input_tokens) as total_token_masuk,
  sum(u_ai.output_tokens) as total_token_keluar,
  sum(u_ai.cache_read_tokens) as total_token_cache,
  count(distinct case when u_ai.fitur = 'log' then u_ai.permintaan_id end) as jumlah_catat_log,
  count(distinct case when u_ai.fitur = 'realisasi' then u_ai.permintaan_id end) as jumlah_putaran_realisasi,
  count(distinct case when u_ai.fitur = 'impor' then u_ai.permintaan_id end) as jumlah_impor_skp
from public.ai_usage u_ai
join auth.users u on u.id = u_ai.user_id
left join public.profiles p on p.id = u_ai.user_id
where u_ai.created_at >= date_trunc('month', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta'
group by u.email, p.nama
order by total_token_keluar desc;
```

### 2.2. Rekapitulasi Pemakaian AI Berdasarkan Fitur
```sql
select
  fitur,
  model,
  count(*) as jumlah_panggilan,
  count(distinct permintaan_id) as total_permintaan_unik,
  round(avg(input_tokens)) as rerata_input,
  round(avg(output_tokens)) as rerata_output,
  round(avg(cache_read_tokens)) as rerata_cache,
  sum(input_tokens) as total_input,
  sum(output_tokens) as total_output,
  sum(cache_read_tokens) as total_cache
from public.ai_usage
where model <> 'reservasi'
group by fitur, model
order by fitur;
```

---

## 3. Laporan Estimasi Biaya AI (`scripts/biaya.cjs`)

Tersedia skrip analitik biaya `scripts/biaya.cjs` yang dapat dijalankan secara lokal menggunakan perintah:

```bash
npm run biaya
```

Skrip ini membaca data riil dari tabel `public.ai_usage` (melalui container Docker Supabase lokal tanpa membutuhkan API key), mengelompokkan token per `permintaan_id`, dan memproyeksikan estimasi biaya tahunan per dosen berdasarkan tarif input, output, dan cache per juta token dibandingkan terhadap harga paket langganan P15 (Rp 149.000 promo / Rp 199.000 normal).

### Menjalankan dengan Tarif River AI

Bila tarif token River AI sudah dirilis, masukkan nilai tarif (dalam USD per 1 juta token) melalui variabel lingkungan atau argumen CLI:

```bash
# Melalui variabel lingkungan:
HARGA_INPUT_PER_JUTA=0.15 HARGA_OUTPUT_PER_JUTA=0.60 HARGA_CACHE_PER_JUTA=0.0375 npm run biaya

# Atau melalui argumen baris perintah:
node scripts/biaya.cjs --input 0.15 --output 0.60 --cache 0.0375
```

### Mengubah Asumsi Beban Aktivitas Dosen

Asumsi bawaan skrip adalah:
- 480 catatan chat per tahun (2 entri/hari kerja × 240 hari).
- 5 periode evaluasi (TW1 s.d. TW4 + Akhir Tahun) × 19 RHK × 2 kali susun = 190 pemrosesan RHK.
- 2 kali impor berkas Rencana SKP per tahun.
- Kurs bawaan: Rp 16.500 per USD.

Anda dapat menyesuaikan asumsi di atas secara dinamis, misalnya untuk dosen dengan 25 RHK dan 600 catatan log:

```bash
node scripts/biaya.cjs --input 0.15 --output 0.60 --cache 0.0375 --chat 600 --rhk 25 --kurs 16500
```

## Persona bawaan asisten AI

Gaya bicara asisten chat untuk semua pengguna disimpan di `pengaturan_aplikasi` (kunci `persona_bawaan`).
Pengguna yang mengisi persona sendiri di halaman Pengaturan menimpa field yang sama; instruksi admin dan
instruksi pengguna keduanya tetap berlaku. Persona hanya mengubah gaya balasan chat, tidak isi log atau
narasi realisasi.

```sql
update public.pengaturan_aplikasi
set nilai = '{
  "namaAsisten": "Jejak",
  "sapaan": "bapak_ibu",
  "nada": "santai",
  "panjang": "ringkas",
  "bahasa": "indonesia",
  "instruksi": "Sebut layanan bantuan lewat tombol Tanya admin bila pengguna kebingungan."
}'::jsonb
where kunci = 'persona_bawaan';
```

Nilai yang sah: `sapaan` = `anda` | `bapak_ibu` | `nama` (isi juga `namaSapaan`); `nada` = `formal` |
`santai` | `lugas`; `panjang` = `ringkas` | `rinci`; `bahasa` = `indonesia` | `campur`; `instruksi`
maksimal 500 karakter; `namaAsisten` maksimal 30 karakter. Nilai yang tidak sah diabaikan (dipakai bawaan
aplikasi). Kembalikan ke bawaan aplikasi dengan `set nilai = '{}'::jsonb`.

## Merawat skill AI

Prompt setiap alur ada di `prompts/skills/<skill>/SKILL.md`; identitas dan urutan prioritas bersama di
`prompts/SOUL.md`. Siklus perbaikan (lokal, dengan `AI_JEJAK=1`):

1. Uji manual, nilai hasilnya di `npm run pantau` (bagus/kurang/salah + komentar/harapan).
2. `npm run skill:usul -- <skill>` → usulan di `jejak-ai/usulan-skill/<skill>-<waktu>/` (SKILL.md + usulan.md berisi diff).
3. Bila setuju, salin perubahan ke `prompts/skills/<skill>/SKILL.md` dan naikkan `versi`.
4. `npm run skill:uji -- <skill>` → semua kasus yang dinilai dijalankan ulang dan dinilai juri AI.
5. Commit dan deploy. Rekaman berikutnya mencatat `skill@versi` sehingga laporan bisa dibandingkan per versi.
