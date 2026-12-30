-- Tahap 1 multi-portal: tabel rencana_aksi, bukti_dukung, dan pembaruan RPC pindahkan_ke_versi_baru.

-- 1. Tabel rencana_aksi (satu-ke-banyak per RHK/indikator dan periode).
create table if not exists public.rencana_aksi (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  rhk_id uuid not null references public.rhk (id) on delete cascade,
  indikator_kunci text not null default '',
  periode text not null check (
    periode in (
      'TW1', 'TW2', 'TW3', 'TW4', 'Tahunan', 'Final',
      'B01', 'B02', 'B03', 'B04', 'B05', 'B06',
      'B07', 'B08', 'B09', 'B10', 'B11', 'B12'
    )
  ),
  tahun int not null check (tahun between 2020 and 2100),
  urutan int not null default 1,
  deskripsi text not null check (char_length(deskripsi) between 1 and 255),
  target text not null default '' check (char_length(target) <= 255),
  -- Kolom opsional untuk Tahap 4 (is_kinerja_harian == "1").
  is_trajectory boolean,
  target_angka numeric,
  target_satuan text check (target_satuan is null or char_length(target_satuan) <= 25),
  eksternal_id text check (eksternal_id is null or char_length(eksternal_id) <= 64),
  diinput_portal_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (rhk_id, indikator_kunci, periode, tahun, urutan)
);

create index if not exists rencana_aksi_lookup_idx
  on public.rencana_aksi (user_id, rhk_id, tahun, periode, urutan);

create index if not exists rencana_aksi_diinput_portal
  on public.rencana_aksi (user_id)
  where diinput_portal_at is not null;

create unique index if not exists rencana_aksi_eksternal_unik
  on public.rencana_aksi (user_id, eksternal_id)
  where eksternal_id is not null;

alter table public.rencana_aksi enable row level security;
revoke all on public.rencana_aksi from anon;

create policy "rencana aksi milik sendiri" on public.rencana_aksi
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create trigger rencana_aksi_sentuh_updated_at
  before update on public.rencana_aksi
  for each row execute function public.sentuh_updated_at();

-- 2. Tabel bukti_dukung (satu-ke-banyak tautan + nama per indikator dan periode).
create table if not exists public.bukti_dukung (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  rhk_id uuid not null references public.rhk (id) on delete cascade,
  indikator_kunci text not null default '',
  periode text not null check (
    periode in (
      'TW1', 'TW2', 'TW3', 'TW4', 'Tahunan', 'Final',
      'B01', 'B02', 'B03', 'B04', 'B05', 'B06',
      'B07', 'B08', 'B09', 'B10', 'B11', 'B12'
    )
  ),
  tahun int not null check (tahun between 2020 and 2100),
  nama text not null check (char_length(nama) between 1 and 255),
  url text not null check (char_length(url) between 1 and 600 and url ~* '^https?://'),
  log_id uuid references public.logs (id) on delete set null,
  eksternal_id text check (eksternal_id is null or char_length(eksternal_id) <= 64),
  diinput_portal_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists bukti_dukung_lookup_idx
  on public.bukti_dukung (user_id, rhk_id, tahun, periode);

create index if not exists bukti_dukung_log_idx
  on public.bukti_dukung (log_id)
  where log_id is not null;

create index if not exists bukti_dukung_diinput_portal
  on public.bukti_dukung (user_id)
  where diinput_portal_at is not null;

create unique index if not exists bukti_dukung_eksternal_unik
  on public.bukti_dukung (user_id, eksternal_id)
  where eksternal_id is not null;

alter table public.bukti_dukung enable row level security;
revoke all on public.bukti_dukung from anon;

create policy "bukti dukung milik sendiri" on public.bukti_dukung
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create trigger bukti_dukung_sentuh_updated_at
  before update on public.bukti_dukung
  for each row execute function public.sentuh_updated_at();

-- 3. Perbarui RPC pindahkan_ke_versi_baru agar mempertimbangkan indikator_kunci
-- serta memindahkan rencana_aksi dan bukti_dukung tanpa menimpa konflik.
create or replace function public.pindahkan_ke_versi_baru(p_lama uuid, p_baru uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  lama public.rencana_skp;
  baru public.rencana_skp;
  n_log int;
  n_menunggu int;
  n_realisasi int;
  n_rencana_aksi int;
  n_bukti_dukung int;
begin
  if p_lama = p_baru then
    raise exception 'Rencana lama dan baru tidak boleh sama.';
  end if;

  select * into lama from public.rencana_skp where id = p_lama;
  select * into baru from public.rencana_skp where id = p_baru;
  if lama.id is null or baru.id is null then
    raise exception 'Rencana SKP tidak ditemukan.';
  end if;
  if lama.user_id <> baru.user_id or lama.tahun <> baru.tahun then
    raise exception 'Log hanya dipindahkan antarversi Rencana SKP pengguna dan tahun yang sama.';
  end if;

  -- 1. Log: RHK lama ke RHK baru berkode sama, reset indikator_teks agar tidak basi.
  with peta as (
    select k_lama.id as dari, k_baru.id as ke
    from public.rhk k_lama
    join public.rhk k_baru
      on k_baru.rencana_id = p_baru and upper(trim(k_baru.code)) = upper(trim(k_lama.code))
    where k_lama.rencana_id = p_lama
  )
  update public.logs l set rhk_id = peta.ke, indikator_teks = null
  from peta where l.rhk_id = peta.dari;
  get diagnostics n_log = row_count;

  -- 2. Log yang RHK-nya dihapus di versi baru: menunggu RHK dan reset indikator_teks.
  update public.logs l set rhk_id = null, menunggu_rhk = true, indikator_teks = null
  where not l.is_holiday
    and l.rhk_id in (select id from public.rhk where rencana_id = p_lama);
  get diagnostics n_menunggu = row_count;

  -- 3. Realisasi: pindah ke RHK baru berkode sama, kecuali (indikator_kunci, periode, tahun) sudah ada.
  with peta as (
    select k_lama.id as dari, k_baru.id as ke
    from public.rhk k_lama
    join public.rhk k_baru
      on k_baru.rencana_id = p_baru and upper(trim(k_baru.code)) = upper(trim(k_lama.code))
    where k_lama.rencana_id = p_lama
  )
  update public.realisasi x set rhk_id = peta.ke
  from peta
  where x.rhk_id = peta.dari
    and not exists (
      select 1 from public.realisasi y
      where y.rhk_id = peta.ke
        and y.indikator_kunci = x.indikator_kunci
        and y.periode = x.periode
        and y.tahun = x.tahun
    );
  get diagnostics n_realisasi = row_count;

  -- 4. Rencana aksi: pindah ke RHK baru berkode sama tanpa menimpa konflik urutan atau eksternal_id.
  with peta as (
    select k_lama.id as dari, k_baru.id as ke
    from public.rhk k_lama
    join public.rhk k_baru
      on k_baru.rencana_id = p_baru and upper(trim(k_baru.code)) = upper(trim(k_lama.code))
    where k_lama.rencana_id = p_lama
  )
  update public.rencana_aksi x set rhk_id = peta.ke
  from peta
  where x.rhk_id = peta.dari
    and not exists (
      select 1 from public.rencana_aksi y
      where y.rhk_id = peta.ke
        and y.indikator_kunci = x.indikator_kunci
        and y.periode = x.periode
        and y.tahun = x.tahun
        and y.urutan = x.urutan
    )
    and (
      x.eksternal_id is null
      or not exists (
        select 1 from public.rencana_aksi y
        where y.user_id = x.user_id
          and y.eksternal_id = x.eksternal_id
          and y.id <> x.id
      )
    );
  get diagnostics n_rencana_aksi = row_count;

  -- 5. Bukti dukung: pindah ke RHK baru berkode sama tanpa menimpa konflik eksternal_id.
  with peta as (
    select k_lama.id as dari, k_baru.id as ke
    from public.rhk k_lama
    join public.rhk k_baru
      on k_baru.rencana_id = p_baru and upper(trim(k_baru.code)) = upper(trim(k_lama.code))
    where k_lama.rencana_id = p_lama
  )
  update public.bukti_dukung x set rhk_id = peta.ke
  from peta
  where x.rhk_id = peta.dari
    and (
      x.eksternal_id is null
      or not exists (
        select 1 from public.bukti_dukung y
        where y.user_id = x.user_id
          and y.eksternal_id = x.eksternal_id
          and y.id <> x.id
      )
    );
  get diagnostics n_bukti_dukung = row_count;

  return jsonb_build_object(
    'log', n_log,
    'menunggu', n_menunggu,
    'realisasi', n_realisasi,
    'rencana_aksi', n_rencana_aksi,
    'bukti_dukung', n_bukti_dukung
  );
end;
$$;

revoke all on function public.pindahkan_ke_versi_baru(uuid, uuid) from public, anon;
grant execute on function public.pindahkan_ke_versi_baru(uuid, uuid) to authenticated;
