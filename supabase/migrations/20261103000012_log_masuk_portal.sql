-- Fase 4 langkah 4: tanda log sudah dipindahkan pengguna ke portal SKP (diisi lewat ekstensi
-- setelah pengguna sendiri menekan Simpan di portal). Null = belum.
alter table public.logs add column diinput_portal_at timestamptz;
