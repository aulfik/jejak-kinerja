-- Perbaikan AMAN-04: Cabut izin eksekusi fungsi security definer dari role anon.
-- hapus_akun_saya: role anon seharusnya tidak bisa mengeksekusi sama sekali.
-- buat_profil_baru: fungsi trigger internal, tidak perlu dieksekusi dari luar.
revoke execute on function public.hapus_akun_saya() from anon;
revoke execute on function public.buat_profil_baru() from public, anon, authenticated;

-- Perbaikan AMAN-02: Pencegahan race condition (TOCTOU) kuota via atomic advisory lock & reservation.
create or replace function public.reservasi_kuota(
  p_fitur text,
  p_hari_ini text,
  p_permintaan_id uuid,
  p_periode text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_berbayar_sampai date;
  v_berbayar boolean := false;
  v_batas int;
  v_terpakai int := 0;
  v_awal_bulan timestamptz;
  v_pertama_id uuid;
  v_pertama_created timestamptz;
  v_pertama_periode text;
begin
  if v_user_id is null then
    raise exception 'Tidak terotentikasi';
  end if;

  -- Advisory lock per user untuk menjamin atomic serialization kuota
  perform pg_advisory_xact_lock(hashtext(v_user_id::text));

  -- 1. Cek status langganan
  select berbayar_sampai into v_berbayar_sampai
  from public.langganan
  where user_id = v_user_id;

  if v_berbayar_sampai is not null and v_berbayar_sampai >= (p_hari_ini::date) then
    v_berbayar := true;
  end if;

  -- Tentukan batas
  if v_berbayar then
    if p_fitur = 'impor' then
      v_batas := 20;
    else
      v_batas := 2147483647; -- Infinity (log & realisasi)
    end if;
  else
    if p_fitur = 'log' then
      v_batas := 60;
    elsif p_fitur = 'impor' then
      v_batas := 5;
    elsif p_fitur = 'realisasi' then
      v_batas := 1;
    end if;
  end if;

  -- 2. Hitung pemakaian berjalan
  if p_fitur in ('log', 'impor') then
    v_awal_bulan := (substring(p_hari_ini from 1 for 7) || '-01 00:00:00+07')::timestamptz;
    select count(distinct coalesce(permintaan_id, id)) into v_terpakai
    from public.ai_usage
    where user_id = v_user_id and fitur = p_fitur and created_at >= v_awal_bulan;
  elsif p_fitur = 'realisasi' then
    select count(distinct coalesce(permintaan_id, id)) into v_terpakai
    from public.ai_usage
    where user_id = v_user_id and fitur = p_fitur;

    -- Cek lanjutan putaran sah jika gratis
    if not v_berbayar and v_terpakai >= 1 then
      select permintaan_id, created_at, periode
      into v_pertama_id, v_pertama_created, v_pertama_periode
      from public.ai_usage
      where user_id = v_user_id and fitur = 'realisasi'
      order by created_at asc
      limit 1;

      if v_pertama_id = p_permintaan_id and v_pertama_periode = p_periode and
         extract(epoch from (now() - v_pertama_created)) / 60 <= 30 then
        -- Lanjutan putaran sah
        return jsonb_build_object('ok', true, 'berbayar', false, 'terpakai', v_terpakai, 'batas', v_batas);
      end if;
    end if;
  end if;

  -- 3. Cek batas
  if v_terpakai >= v_batas then
    return jsonb_build_object('ok', false, 'habis', true, 'berbayar', v_berbayar, 'terpakai', v_terpakai, 'batas', v_batas);
  end if;

  -- 4. Reservasi kuota dengan menyisipkan baris placeholder
  insert into public.ai_usage (user_id, fitur, model, input_tokens, output_tokens, cache_read_tokens, permintaan_id, periode)
  values (v_user_id, p_fitur, 'reservasi', 0, 0, 0, p_permintaan_id, p_periode);

  return jsonb_build_object('ok', true, 'berbayar', v_berbayar, 'terpakai', v_terpakai + 1, 'batas', v_batas);
end;
$$;

create or replace function public.selesaikan_reservasi(
  p_permintaan_id uuid,
  p_model text,
  p_input_tokens int,
  p_output_tokens int,
  p_cache_read_tokens int
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Tidak terotentikasi';
  end if;

  update public.ai_usage
  set model = p_model,
      input_tokens = p_input_tokens,
      output_tokens = p_output_tokens,
      cache_read_tokens = p_cache_read_tokens
  where user_id = v_user_id and permintaan_id = p_permintaan_id and model = 'reservasi';
end;
$$;

create or replace function public.batalkan_reservasi(
  p_permintaan_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Tidak terotentikasi';
  end if;

  delete from public.ai_usage
  where user_id = v_user_id and permintaan_id = p_permintaan_id and model = 'reservasi';
end;
$$;

revoke all on function public.reservasi_kuota from public, anon;
grant execute on function public.reservasi_kuota to authenticated;

revoke all on function public.selesaikan_reservasi from public, anon;
grant execute on function public.selesaikan_reservasi to authenticated;

revoke all on function public.batalkan_reservasi from public, anon;
grant execute on function public.batalkan_reservasi to authenticated;
