-- Revisi Rencana SKP (versi baru di tahun yang sama) membuat RHK baru. Log dan realisasi yang tertaut ke RHK
-- versi lama dipindahkan ke RHK versi baru berkode sama. Log yang RHK-nya tidak ada lagi di versi baru
-- ditandai "menunggu RHK" supaya pengguna memilih ulang, bukan diam-diam hilang dari hitungan.
-- Hanya dalam satu tahun: Rencana SKP tahun berikutnya selalu mulai dengan RHK baru.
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
  select * into lama from public.rencana_skp where id = p_lama;
  select * into baru from public.rencana_skp where id = p_baru;
  if lama.id is null or baru.id is null then
    raise exception 'Rencana SKP tidak ditemukan.';
  end if;
  if lama.user_id <> baru.user_id or lama.tahun <> baru.tahun then
    raise exception 'Log hanya dipindahkan antarversi Rencana SKP pengguna dan tahun yang sama.';
  end if;

  -- 1. Log: RHK lama → RHK baru berkode sama.
  with peta as (
    select k_lama.id as dari, k_baru.id as ke
    from public.rhk k_lama
    join public.rhk k_baru
      on k_baru.rencana_id = p_baru and upper(trim(k_baru.code)) = upper(trim(k_lama.code))
    where k_lama.rencana_id = p_lama
  )
  update public.logs l set rhk_id = peta.ke
  from peta where l.rhk_id = peta.dari;
  get diagnostics n_log = row_count;

  -- 2. Log yang RHK-nya dihapus di versi baru → menunggu RHK.
  update public.logs l set rhk_id = null, menunggu_rhk = true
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

grant execute on function public.pindahkan_ke_versi_baru(uuid, uuid) to authenticated;

-- Perbaiki data yang sudah terlanjur: versi arsip terbaru dulu, supaya realisasi versi terbaru yang menang.
do $$
declare
  r record;
begin
  for r in
    select arsip.id as lama, aktif.id as baru
    from public.rencana_skp arsip
    join public.rencana_skp aktif
      on aktif.user_id = arsip.user_id and aktif.tahun = arsip.tahun and aktif.status = 'aktif'
    where arsip.status = 'arsip'
    order by arsip.user_id, arsip.tahun, arsip.versi desc
  loop
    perform public.pindahkan_ke_versi_baru(r.lama, r.baru);
  end loop;
end;
$$;
