-- REAUDIT-22: Tolak p_lama = p_baru dan reset indikator_teks saat memindahkan/melepas RHK.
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

  -- 3. Realisasi: pindah ke RHK baru berkode sama, kecuali periode itu sudah punya realisasi di versi baru.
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
      select 1 from public.realisasi y where y.rhk_id = peta.ke and y.periode = x.periode and y.tahun = x.tahun
    );
  get diagnostics n_realisasi = row_count;

  return jsonb_build_object('log', n_log, 'menunggu', n_menunggu, 'realisasi', n_realisasi);
end;
$$;

revoke all on function public.pindahkan_ke_versi_baru(uuid, uuid) from public, anon;
grant execute on function public.pindahkan_ke_versi_baru(uuid, uuid) to authenticated;

-- REAUDIT-21: Ringkasan tahun dan jumlah log pengguna tanpa terpotong batas 1000 baris PostgREST.
create or replace function public.ringkasan_tahun_log_saya()
returns table (tahun int, jumlah bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    extract(year from tanggal)::int as tahun,
    count(*)::bigint as jumlah
  from public.logs
  where user_id = (select auth.uid())
  group by 1
  order by 1 desc;
$$;

revoke all on function public.ringkasan_tahun_log_saya() from public, anon;
grant execute on function public.ringkasan_tahun_log_saya() to authenticated;
