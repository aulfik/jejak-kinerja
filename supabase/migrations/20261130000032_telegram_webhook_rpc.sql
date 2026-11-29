-- RPC khusus server webhook Telegram (hanya boleh dieksekusi oleh service_role).

-- 1. Menautkan /start KODE dari bot Telegram ke user_id pemilik kode aktif.
create or replace function public.telegram_tautkan_kode(
  p_kode text,
  p_chat_id bigint,
  p_username text default null,
  p_nama text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kode text := upper(trim(coalesce(p_kode, '')));
  v_user uuid;
begin
  if v_kode = '' or p_chat_id is null then
    return jsonb_build_object('ok', false, 'galat', 'Kode tautan tidak valid.');
  end if;

  select user_id into v_user
  from public.telegram_kode_tautan
  where kode = v_kode
    and dipakai_at is null
    and berlaku_sampai > now()
  limit 1
  for update;

  if v_user is null then
    return jsonb_build_object('ok', false, 'galat', 'Kode tautan tidak ditemukan atau sudah kedaluwarsa. Buat kode baru di halaman Integrasi.');
  end if;

  update public.telegram_kode_tautan
  set dipakai_at = now()
  where kode = v_kode;

  -- Satu chat_id hanya menaut ke satu akun terbaru.
  delete from public.telegram_tautan
  where chat_id = p_chat_id and user_id <> v_user;

  insert into public.telegram_tautan (user_id, chat_id, username, nama_tampilan, aktif)
  values (v_user, p_chat_id, nullif(trim(coalesce(p_username, '')), ''), nullif(trim(coalesce(p_nama, '')), ''), true)
  on conflict (user_id) do update set
    chat_id = excluded.chat_id,
    username = excluded.username,
    nama_tampilan = excluded.nama_tampilan,
    aktif = true;

  return jsonb_build_object('ok', true, 'user_id', v_user);
end;
$$;

revoke all on function public.telegram_tautkan_kode(text, bigint, text, text) from public, anon, authenticated;
grant execute on function public.telegram_tautkan_kode(text, bigint, text, text) to service_role;

-- 2. Ringkas kredit & tahan kredit khusus webhook Telegram atas nama p_user yang sudah terverifikasi.
create or replace function public.telegram_ringkas_kredit(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select public.ringkas_kredit(p_user);
$$;

revoke all on function public.telegram_ringkas_kredit(uuid) from public, anon, authenticated;
grant execute on function public.telegram_ringkas_kredit(uuid) to service_role;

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
  if p_fitur not in ('impor', 'log', 'realisasi', 'revisi_rencana', 'revisi_log', 'revisi_realisasi', 'petakan_log') then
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

-- 3. Simpan entri draf chat dari tombol Setujui inline di Telegram (atomik dan idempoten).
create or replace function public.telegram_simpan_log(
  p_user uuid,
  p_pesan_id uuid,
  p_indeks int
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_draf jsonb;
  v_entri jsonb;
  v_sudah text;
  v_tanggal date;
  v_tahun int;
  v_holiday boolean;
  v_kode text;
  v_rhk_id uuid;
  v_menunggu boolean := false;
  v_ada_rencana boolean := false;
  v_dok text[];
  v_log_id uuid;
  v_nama text;
begin
  if p_user is null or p_pesan_id is null or p_indeks < 0 then
    return jsonb_build_object('ok', false, 'galat', 'Permintaan persetujuan tidak valid.');
  end if;

  select draf into v_draf
  from public.chat_messages
  where id = p_pesan_id and user_id = p_user
  for update;

  if v_draf is null then
    return jsonb_build_object('ok', false, 'galat', 'Draf tidak ditemukan.');
  end if;

  v_sudah := v_draf->'tersimpan'->>(p_indeks::text);
  if v_sudah is not null then
    return jsonb_build_object('ok', true, 'sudah', true, 'log_id', v_sudah);
  end if;

  v_entri := v_draf->'entri'->p_indeks;
  if v_entri is null then
    return jsonb_build_object('ok', false, 'galat', 'Entri draf tidak ditemukan.');
  end if;

  v_tanggal := (v_entri->>'tanggal')::date;
  v_tahun := extract(year from v_tanggal)::int;
  v_holiday := coalesce((v_entri->>'isHoliday')::boolean, false);
  v_kode := nullif(trim(coalesce(v_entri->>'rhkCode', '')), '');
  v_nama := coalesce(nullif(trim(coalesce(v_entri->>'namaAktivitas', '')), ''), 'Kegiatan');

  select exists (
    select 1 from public.rencana_skp
    where user_id = p_user and status = 'aktif' and tahun = v_tahun
  ) into v_ada_rencana;

  if not v_holiday then
    if v_kode is not null and v_ada_rencana then
      select r.id into v_rhk_id
      from public.rhk r
      join public.rencana_skp s on s.id = r.rencana_skp_id
      where s.user_id = p_user and s.status = 'aktif' and s.tahun = v_tahun and r.code = v_kode
      limit 1;
    end if;

    if v_rhk_id is null then
      if v_ada_rencana then
        return jsonb_build_object('ok', false, 'galat', 'RHK pada draf ini perlu dipilih manual di web (halaman Catat).');
      end if;
      v_menunggu := true;
    end if;
  end if;

  select coalesce(array_agg(val), '{}')
  into v_dok
  from jsonb_array_elements_text(coalesce(v_entri->'dokumenPendukung', '[]'::jsonb)) as t(val);

  insert into public.logs (
    user_id, rhk_id, menunggu_rhk, tanggal, nama_aktivitas, deskripsi,
    kuantitas, satuan, dokumen_pendukung, is_holiday, sumber_chat_id
  ) values (
    p_user,
    v_rhk_id,
    v_menunggu,
    v_tanggal,
    v_nama,
    coalesce(v_entri->>'deskripsi', v_nama),
    case when v_holiday then null else (v_entri->>'kuantitas')::numeric end,
    case when v_holiday then null else nullif(trim(coalesce(v_entri->>'satuan', '')), '') end,
    v_dok,
    v_holiday,
    p_pesan_id
  )
  returning id into v_log_id;

  update public.chat_messages
  set draf = jsonb_set(
    coalesce(v_draf, '{}'::jsonb),
    array['tersimpan'],
    coalesce(v_draf->'tersimpan', '{}'::jsonb) || jsonb_build_object(p_indeks::text, v_log_id::text),
    true
  )
  where id = p_pesan_id and user_id = p_user;

  return jsonb_build_object(
    'ok', true,
    'sudah', false,
    'log_id', v_log_id,
    'nama', v_nama,
    'tanggal', to_char(v_tanggal, 'YYYY-MM-DD'),
    'kode', coalesce(v_kode, case when v_holiday then 'LIBUR' else 'MENUNGGU RHK' end)
  );
end;
$$;

revoke all on function public.telegram_simpan_log(uuid, uuid, int) from public, anon, authenticated;
grant execute on function public.telegram_simpan_log(uuid, uuid, int) to service_role;

-- 4. Cari log lama milik p_user khusus webhook Telegram (isolasi eksplisit user_id = p_user).
create or replace function public.telegram_cari_log_mirip(
  p_user uuid,
  p_kata text[],
  p_sebelum date,
  p_batas int default 8
)
returns table (
  id uuid,
  tanggal date,
  rhk_id uuid,
  nama_aktivitas text,
  kuantitas numeric,
  satuan text,
  dokumen_pendukung text[],
  skor real
)
language sql
stable
security definer
set search_path = ''
as $$
  with q as (
    select to_tsquery('simple', string_agg(quote_literal(k) || ':*', ' | ')) as tsq
    from unnest(p_kata) as k
    where k ~ '^[[:alnum:]-]{3,40}$'
  )
  select l.id, l.tanggal, l.rhk_id, l.nama_aktivitas, l.kuantitas, l.satuan, l.dokumen_pendukung,
         ts_rank(to_tsvector('simple', l.nama_aktivitas || ' ' || l.deskripsi), q.tsq) as skor
  from public.logs l, q
  where l.user_id = p_user
    and q.tsq is not null
    and l.tanggal < p_sebelum
    and not l.is_holiday
    and to_tsvector('simple', l.nama_aktivitas || ' ' || l.deskripsi) @@ q.tsq
  order by skor desc, l.tanggal desc
  limit least(greatest(p_batas, 1), 20);
$$;

revoke all on function public.telegram_cari_log_mirip(uuid, text[], date, int) from public, anon, authenticated;
grant execute on function public.telegram_cari_log_mirip(uuid, text[], date, int) to service_role;
