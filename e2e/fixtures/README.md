# Salinan halaman portal untuk uji ekstensi

Rekonstruksi bersih dari struktur formulir portal SKP (ID kolom, modal, dan pola dropdown indikator)
untuk uji E2E ekstensi (skenario 17). Tidak memuat data pribadi, token, atau skrip asli portal.
Playwright menyajikannya di alamat portal lewat `context.route`, sehingga content script ekstensi aktif
tanpa menyentuh portal sungguhan.

Bila portal mengubah formulirnya, perbarui berkas ini mengikuti ID kolom yang baru, lalu jalankan
`npx playwright test e2e/17-ekstensi.e2e.ts --project=desktop`.
