-- REAUDIT-27: Hardening minor database dan RPC kode tautan Telegram.

-- 1. panel_admin_pembayaran memakai LEFT JOIN auth.users agar kuitansi akun terhapus tetap tampil.
create or replace function public.panel_admin_pembayaran(p_batas int default 50)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_batas int := least(greatest(coalesce(p_batas, 50), 1), 100);
  v_hasil jsonb;
begin
  perform public.wajib_admin();

  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
  into v_hasil
  from (
    select
      b.id,
      b.nomor,
      coalesce(u.email, 'Akun dihapus') as email,
      p.nama,
      b.paket,
      b.kredit,
      b.nominal,
      b.metode,
      b.referensi,
      b.dibuat_oleh as "dibuatOleh",
      b.created_at as "createdAt"
    from public.pembayaran b
    left join auth.users u on u.id = b.user_id
    left join public.profiles p on p.id = b.user_id
    order by b.created_at desc
    limit v_batas
  ) t;

  return v_hasil;
end;
$$;

revoke all on function public.panel_admin_pembayaran(int) from public, anon;
grant execute on function public.panel_admin_pembayaran(int) to authenticated;

-- 2. proses_pembayaran_otomatis wajib memeriksa email_confirmed_at is not null
-- (pertahankan dibuat_oleh = 'webhook:<penyedia>' dan idempotency_key dari migrasi 000046).
create or replace function public.proses_pembayaran_otomatis(
  p_penyedia text,
  p_referensi text,
  p_email text,
  p_nama_pembeli text default null,
  p_paket text default '',
  p_kredit int default 0,
  p_nominal int default 0,
  p_payload jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ref text := nullif(trim(p_referensi), '');
  v_penyedia text := coalesce(nullif(lower(trim(p_penyedia)), ''), 'mayar');
  v_email text := lower(trim(coalesce(p_email, '')));
  v_user_email text;
  v_bayar_id uuid;
  v_bayar_nomor text;
  v_hasil jsonb;
begin
  if v_ref is null then
    raise exception 'Referensi transaksi wajib diisi';
  end if;
  if p_kredit is null or p_kredit <= 0 then
    raise exception 'Jumlah kredit harus positif';
  end if;
  if p_nominal is null or p_nominal < 0 then
    raise exception 'Nominal tidak valid';
  end if;

  perform pg_advisory_xact_lock(hashtext('bayar_otomatis:' || v_ref));

  select id, nomor
    into v_bayar_id, v_bayar_nomor
  from public.pembayaran
  where referensi = v_ref
  limit 1;

  if v_bayar_id is not null then
    return jsonb_build_object(
      'status', 'duplikat',
      'id', v_bayar_id,
      'nomor', v_bayar_nomor,
      'referensi', v_ref
    );
  end if;

  if v_email <> '' then
    select email
      into v_user_email
    from auth.users
    where lower(email) = v_email
      and email_confirmed_at is not null
    limit 1;
  end if;

  if v_user_email is not null then
    v_hasil := public.admin_catat_pembayaran(
      v_user_email,
      trim(p_paket),
      p_kredit,
      p_nominal,
      v_penyedia,
      v_ref,
      'webhook:' || v_penyedia,
      'webhook:' || v_penyedia || ':' || v_ref
    );

    update public.pembayaran_tertunda
    set status = 'diklaim',
        pembayaran_id = (v_hasil->>'id')::uuid,
        diklaim_pada = now()
    where referensi = v_ref
      and status = 'menunggu_akun';

    return jsonb_build_object('status', 'tercatat', 'referensi', v_ref) || v_hasil;
  end if;

  insert into public.pembayaran_tertunda (
    penyedia,
    referensi,
    email,
    nama_pembeli,
    paket,
    kredit,
    nominal,
    status,
    alasan,
    payload
  )
  values (
    v_penyedia,
    v_ref,
    coalesce(nullif(v_email, ''), 'tidak-diketahui'),
    nullif(trim(p_nama_pembeli), ''),
    trim(p_paket),
    p_kredit,
    p_nominal,
    'menunggu_akun',
    case when v_email = '' then 'Email pembeli kosong' else 'Akun dengan email ini belum terdaftar atau belum terkonfirmasi' end,
    coalesce(p_payload, '{}'::jsonb)
  )
  on conflict (referensi) do nothing;

  return jsonb_build_object(
    'status', 'tertunda',
    'referensi', v_ref,
    'email', coalesce(nullif(v_email, ''), null)
  );
end;
$$;

revoke all on function public.proses_pembayaran_otomatis(text, text, text, text, text, int, int, jsonb)
  from public, anon, authenticated;
grant execute on function public.proses_pembayaran_otomatis(text, text, text, text, text, int, int, jsonb)
  to service_role;

-- Hak akses eksplisit pembayaran_tertunda hanya untuk service_role.
revoke all on table public.pembayaran_tertunda from public, anon, authenticated;
grant all on table public.pembayaran_tertunda to service_role;

-- 3. telegram_tahan_kredit mendukung fitur 'impor_log'.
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
  if p_fitur not in ('impor', 'log', 'realisasi', 'revisi_rencana', 'revisi_log', 'revisi_realisasi', 'petakan_log', 'impor_log') then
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

-- 4. telegram_kode_tautan: cabut INSERT/UPDATE langsung oleh authenticated dan arahkan lewat RPC.
drop policy if exists "telegram kode ditambah sendiri" on public.telegram_kode_tautan;
revoke insert, update on public.telegram_kode_tautan from public, anon, authenticated;
grant select, delete on public.telegram_kode_tautan to authenticated;
grant all on public.telegram_kode_tautan to service_role;

create or replace function public.buat_kode_tautan_telegram(
  p_kode text,
  p_berlaku_menit int default 15
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_kode text := upper(trim(coalesce(p_kode, '')));
  v_menit int := least(greatest(coalesce(p_berlaku_menit, 15), 1), 60);
  v_berlaku_sampai timestamptz := now() + make_interval(mins => v_menit);
begin
  if v_uid is null then
    raise exception 'Silakan masuk dulu';
  end if;
  if char_length(v_kode) < 6 or char_length(v_kode) > 24 then
    raise exception 'Panjang kode tautan tidak valid';
  end if;

  delete from public.telegram_kode_tautan
  where user_id = v_uid
    and dipakai_at is null;

  insert into public.telegram_kode_tautan (kode, user_id, berlaku_sampai)
  values (v_kode, v_uid, v_berlaku_sampai);

  return jsonb_build_object('kode', v_kode, 'berlakuSampai', v_berlaku_sampai);
end;
$$;

revoke all on function public.buat_kode_tautan_telegram(text, int) from public, anon;
grant execute on function public.buat_kode_tautan_telegram(text, int) to authenticated;
