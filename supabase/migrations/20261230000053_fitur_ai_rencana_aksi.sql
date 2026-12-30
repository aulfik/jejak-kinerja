-- Tahap 2 multi-portal: registrasi fitur AI 'rencana_aksi' pada ai_usage, perkiraan_kredit, tahan_kredit, dan telegram_tahan_kredit.
alter table public.ai_usage drop constraint ai_usage_fitur_check;
alter table public.ai_usage add constraint ai_usage_fitur_check
  check (fitur in ('impor', 'log', 'realisasi', 'revisi_rencana', 'revisi_log', 'revisi_realisasi', 'petakan_log', 'impor_log', 'rencana_aksi'));

create or replace function public.perkiraan_kredit(p_fitur text)
returns int
language sql
immutable
set search_path = ''
as $$
  select case p_fitur
    when 'log' then 3
    when 'impor' then 25
    when 'realisasi' then 10
    when 'revisi_rencana' then 10
    when 'revisi_log' then 5
    when 'revisi_realisasi' then 8
    when 'petakan_log' then 10
    when 'impor_log' then 30
    when 'rencana_aksi' then 10
    else 10
  end;
$$;

create or replace function public.tahan_kredit(p_fitur text, p_permintaan_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_ringkas jsonb;
  v_tersedia int;
  v_perkiraan int := public.perkiraan_kredit(p_fitur);
begin
  if v_user is null then
    raise exception 'Tidak terotentikasi';
  end if;
  if p_fitur not in ('impor', 'log', 'realisasi', 'revisi_rencana', 'revisi_log', 'revisi_realisasi', 'petakan_log', 'impor_log', 'rencana_aksi') then
    raise exception 'Fitur tidak dikenal';
  end if;

  perform pg_advisory_xact_lock(hashtext('kredit:' || v_user::text));
  delete from public.kredit_tahan where user_id = v_user and created_at <= now() - interval '10 minutes';

  v_ringkas := public.ringkas_kredit(v_user);
  v_tersedia := (v_ringkas->>'saldo')::int - (v_ringkas->>'ditahan')::int;
  if v_tersedia < v_perkiraan then
    return v_ringkas || jsonb_build_object('ok', false, 'tersedia', v_tersedia, 'perkiraan', v_perkiraan);
  end if;

  insert into public.kredit_tahan (user_id, permintaan_id, fitur, jumlah)
  values (v_user, p_permintaan_id, p_fitur, v_perkiraan);
  return v_ringkas || jsonb_build_object('ok', true, 'tersedia', v_tersedia - v_perkiraan, 'perkiraan', v_perkiraan);
end;
$$;

create or replace function public.telegram_tahan_kredit(
  p_user uuid,
  p_fitur text,
  p_permintaan_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ringkas jsonb;
  v_tersedia int;
  v_perkiraan int := public.perkiraan_kredit(p_fitur);
begin
  if p_user is null then
    raise exception 'Pengguna wajib diisi';
  end if;
  if p_fitur not in ('impor', 'log', 'realisasi', 'revisi_rencana', 'revisi_log', 'revisi_realisasi', 'petakan_log', 'impor_log', 'rencana_aksi') then
    raise exception 'Fitur tidak dikenal';
  end if;

  perform pg_advisory_xact_lock(hashtext('kredit:' || p_user::text));
  delete from public.kredit_tahan where user_id = p_user and created_at <= now() - interval '10 minutes';

  v_ringkas := public.ringkas_kredit(p_user);
  v_tersedia := (v_ringkas->>'saldo')::int - (v_ringkas->>'ditahan')::int;
  if v_tersedia < v_perkiraan then
    return v_ringkas || jsonb_build_object('ok', false, 'tersedia', v_tersedia, 'perkiraan', v_perkiraan);
  end if;

  insert into public.kredit_tahan (user_id, permintaan_id, fitur, jumlah)
  values (p_user, p_permintaan_id, p_fitur, v_perkiraan);
  return v_ringkas || jsonb_build_object('ok', true, 'tersedia', v_tersedia - v_perkiraan, 'perkiraan', v_perkiraan);
end;
$$;

revoke all on function public.telegram_tahan_kredit(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.telegram_tahan_kredit(uuid, text, uuid) to service_role;
