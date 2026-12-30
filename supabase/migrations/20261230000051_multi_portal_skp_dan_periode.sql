-- Tahap 1 multi-portal: identitas portal pada profiles/rencana_skp/rhk,
-- dukungan multi-SKP per tahun untuk BKN, serta granularitas indikator, sumber_data,
-- diinput_portal_at, dan periode bulanan/Final pada realisasi.

-- 1. Preferensi portal bawaan pada profil pengguna (nullable tanpa default).
alter table public.profiles
  add column if not exists portal_bawaan text
  check (portal_bawaan is null or portal_bawaan in ('osdm', 'bkn'));

-- 2. Identitas portal dan rentang periode pada rencana_skp.
alter table public.rencana_skp
  add column if not exists portal text not null default 'osdm'
    check (portal in ('osdm', 'bkn')),
  add column if not exists eksternal_id text
    check (eksternal_id is null or char_length(eksternal_id) <= 64),
  add column if not exists periode_mulai date,
  add column if not exists periode_akhir date,
  add column if not exists label_periode text
    check (label_periode is null or char_length(label_periode) <= 120),
  add column if not exists status_portal text
    check (status_portal is null or char_length(status_portal) <= 40);

-- Ganti indeks unik tunggal agar SKP BKN dapat berjumlah lebih dari satu per tahun.
drop index if exists public.rencana_skp_satu_aktif;

create unique index if not exists rencana_skp_osdm_satu_aktif
  on public.rencana_skp (user_id, tahun)
  where status = 'aktif' and portal = 'osdm';

create unique index if not exists rencana_skp_eksternal_unik
  on public.rencana_skp (user_id, portal, eksternal_id)
  where status = 'aktif' and eksternal_id is not null;

-- 3. Identitas eksternal dan RHK pimpinan pada tabel rhk.
alter table public.rhk
  add column if not exists eksternal_id text
    check (eksternal_id is null or char_length(eksternal_id) <= 64),
  add column if not exists rhk_pimpinan text
    check (rhk_pimpinan is null or char_length(rhk_pimpinan) <= 1000);

create index if not exists rhk_rencana_eksternal_idx
  on public.rhk (rencana_id, eksternal_id)
  where eksternal_id is not null;

-- 4. Perluasan granularitas indikator, sumber_data, diinput_portal_at, dan periode pada realisasi.
alter table public.realisasi
  add column if not exists indikator_kunci text not null default '',
  add column if not exists sumber_data text
    check (sumber_data is null or char_length(sumber_data) <= 255),
  add column if not exists diinput_portal_at timestamptz;

-- Ikuti pola indeks parsial logs_diinput_portal pada migrasi 20261127000025.
create index if not exists realisasi_diinput_portal
  on public.realisasi (user_id)
  where diinput_portal_at is not null;

-- Hapus constraint lama berdasarkan definisi aktual di pg_constraint.
do $$
declare
  v_nama text;
begin
  for v_nama in
    select conname from pg_constraint
    where conrelid = 'public.realisasi'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%periode%'
  loop
    execute format('alter table public.realisasi drop constraint if exists %I', v_nama);
  end loop;

  for v_nama in
    select conname from pg_constraint
    where conrelid = 'public.realisasi'::regclass
      and contype = 'u'
      and (
        pg_get_constraintdef(oid) like '%(rhk_id, periode, tahun)%'
        or pg_get_constraintdef(oid) like '%(rhk_id, indikator_kunci, periode, tahun)%'
      )
  loop
    execute format('alter table public.realisasi drop constraint if exists %I', v_nama);
  end loop;
end;
$$;

alter table public.realisasi
  add constraint realisasi_periode_check check (
    periode in (
      'TW1', 'TW2', 'TW3', 'TW4', 'Tahunan', 'Final',
      'B01', 'B02', 'B03', 'B04', 'B05', 'B06',
      'B07', 'B08', 'B09', 'B10', 'B11', 'B12'
    )
  );

alter table public.realisasi
  add constraint realisasi_rhk_indikator_periode_tahun_key
    unique (rhk_id, indikator_kunci, periode, tahun);
