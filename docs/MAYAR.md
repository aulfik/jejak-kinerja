# Panduan Aktivasi Pembayaran Otomatis Mayar

Panduan ini menjelaskan langkah aktivasi webhook `payment.received` dan checkout API Mayar setelah akun Mayar terverifikasi. Saat diaktifkan, pembelian paket kredit otomatis menambah saldo kredit, membuka akses ekstensi Chrome, dan menerbitkan kuitansi PDF di `/langganan`.

<!-- prettier-ignore -->
> [!NOTE]
> Jika Anda belum memiliki kunci API atau belum mengaktifkan webhook di server, kedua tautan Mayar statis di halaman harga dan `/langganan` tetap berfungsi sebagai jalur bayar manual yang dicatat admin melalui `/admin/pembayaran`.

## Prasyarat

Sebelum mengaktifkan integrasi otomatis di produksi, siapkan hal berikut:

1. Akun Mayar berstatus **terverifikasi** (atau akun Sandbox di `https://web.mayar.io` untuk uji coba).
2. Migrasi basis data `supabase/migrations/20261208000042_pembayaran_mayar.sql` sudah diterapkan di Supabase produksi.
3. Variabel `SUPABASE_SERVICE_ROLE_KEY` sudah terisi di `.env.local` server.

## 1. Terapkan migrasi basis data

Terapkan migrasi terbaru ke proyek Supabase produksi:

```bash
npx supabase db push
```

Migrasi tersebut menambahkan metode `'mayar'`, indeks unik `pembayaran_referensi_unik` untuk idempotensi transaksi, tabel `pembayaran_tertunda`, serta fungsi `proses_pembayaran_otomatis`, `klaim_pembayaran_tertunda_saya`, `panel_admin_pembayaran_tertunda`, dan `panel_admin_klaim_tertunda`.

## 2. Siapkan token webhook dan variabel lingkungan

Buat token acak yang panjang untuk memvalidasi permintaan webhook ke `/api/pembayaran/webhook/mayar`:

```bash
openssl rand -hex 32
```

Tambahkan variabel berikut ke `.env.local` di VPS:

```dotenv
# Wajib untuk menerima webhook payment.received
MAYAR_WEBHOOK_TOKEN=<token-acak-hasil-openssl>

# Opsional namun disarankan: pembuatan tagihan pre-filled dari /langganan
MAYAR_API_KEY=<api-key-dari-dashboard-mayar>
MAYAR_SANDBOX=0

# Opsional: ketatkan pencocokan paket berdasarkan Product ID Link Pembayaran
MAYAR_PRODUCT_ID_DASAR=
MAYAR_PRODUCT_ID_HEMAT=
```

Setelah `.env.local` diubah, bangun ulang dan mulai ulang layanan Next.js (`npm run build && sudo systemctl restart jejak-kinerja`).

## 3. Atur webhook di dashboard Mayar

1. Masuk ke dashboard Mayar, lalu buka **Integration > Webhook**.
2. Isi kolom **URL Webhook** dengan token pada parameter query:

   ```text
   https://jejakkinerja.id/api/pembayaran/webhook/mayar?token=<token-acak-hasil-openssl>
   ```

3. Pastikan event `payment.received` aktif, lalu simpan dan kirim permintaan uji (*test URL*).

## 4. Uji webhook secara lokal atau via curl

Kirim simulasi payload lunas untuk memastikan endpoint menolak token salah (`401`) dan mencatat transaksi sah (`200`):

```bash
# Harus mengembalikan HTTP 401
curl -s -o /dev/null -w "%{http_code}\n" -X POST \
  "https://jejakkinerja.id/api/pembayaran/webhook/mayar?token=salah" \
  -H "Content-Type: application/json" \
  -d '{"event":"payment.received","data":{"id":"uji-01","status":true,"amount":49000,"customerEmail":"pengguna@contoh.id"}}'
```

## 5. Pantau transaksi tertunda di panel admin

Jika pembeli membayar memakai email yang belum terdaftar di Jejak Kinerja, webhook tidak gagal melainkan menyimpan transaksi ke antrean **Pembayaran Tertunda** pada halaman `/admin/pembayaran`:

- Ketika pembeli tersebut kemudian masuk memakai email yang sama ke `/langganan`, fungsi `klaim_pembayaran_tertunda_saya` otomatis menambahkan saldo kredit dan kuitansi PDF-nya.
- Jika pembeli salah mengetik email saat membayar, buka `/admin/pembayaran`, masukkan email akun Jejak Kinerja yang benar pada baris terkait, lalu klik **Klaim ke Akun**.
