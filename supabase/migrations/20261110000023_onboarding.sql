-- Status onboarding per pengguna (tur aplikasi, kiat per halaman, daftar periksa). Disimpan di profil, bukan di
-- browser, supaya ikut lintas perangkat. Isi: { "<kunci>": true }. Ditulis lewat /api/pengguna/onboarding.
alter table public.profiles add column onboarding jsonb not null default '{}'::jsonb;
