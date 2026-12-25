-- REAUDIT-11: Jejak aktor admin/webhook dan idempotency_key untuk pembayaran serta koreksi kredit.

alter table public.kredit_mutasi
  add column if not exists dibuat_oleh text,
  add column if not exists idempotency_key text;

create unique index if not exists idx_kredit_mutasi_idempotency
  on public.kredit_mutasi (idempotency_key)
  where idempotency_key is not null;

alter table public.pembayaran
  add column if not exists idempotency_key text;

create unique index if not exists idx_pembayaran_idempotency
  on public.pembayaran (idempotency_key)
  where idempotency_key is not null;

-- Hapus overload lama agar pemanggilan SQL dan PostgREST tidak ambigu.
drop function if exists public.panel_admin_catat_pembayaran(text, text, int, int, text, text);
drop function if exists public.admin_catat_pembayaran(text, text, int, int, text, text);
drop function if exists public.panel_admin_koreksi_kredit(text, int, text);
drop function if exists public.admin_tambah_kredit(text, int, int, text, text);

create or replace function public.admin_catat_pembayaran(
  p_email text,
  p_paket text,
  p_kredit int,
  p_nominal int,
  p_metode text default 'transfer',
  p_referensi text default null,
  p_dibuat_oleh text default null,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
  v_tahun int := extract(year from (now() at time zone 'Asia/Jakarta'))::int;
  v_urut int;
  v_nomor text;
  v_mutasi uuid;
  v_id uuid;
  v_idem text := nullif(trim(p_idempotency_key), '');
  v_aktor text := coalesce(
    nullif(trim(p_dibuat_oleh), ''),
    nullif(lower(trim(coalesce(auth.jwt()->>'email', ''))), ''),
    current_user
  );
  v_lama_id uuid;
  v_lama_nomor text;
  v_lama_user uuid;
begin
  select id into v_user from auth.users where lower(email) = lower(trim(p_email));
  if v_user is null then
    raise exception 'Pengguna % tidak ditemukan', p_email;
  end if;

  if v_idem is not null then
    perform pg_advisory_xact_lock(hashtext('idem_bayar:' || v_idem));
    select id, nomor, user_id
      into v_lama_id, v_lama_nomor, v_lama_user
    from public.pembayaran
    where idempotency_key = v_idem
    limit 1;

    if v_lama_id is not null then
      return jsonb_build_object('id', v_lama_id, 'nomor', v_lama_nomor, 'duplikat', true)
        || public.ringkas_kredit(coalesce(v_lama_user, v_user));
    end if;
  end if;

  perform pg_advisory_xact_lock(hashtext('nomor_kuitansi'));
  insert into public.pembayaran_counter (tahun, urut)
  values (v_tahun, 1)
  on conflict (tahun) do update set urut = public.pembayaran_counter.urut + 1
  returning urut into v_urut;

  v_nomor := 'JK/' || v_tahun || '/' || lpad(v_urut::text, 4, '0');

  insert into public.kredit_mutasi (user_id, jumlah, jenis, nominal, keterangan, dibuat_oleh, idempotency_key)
  values (
    v_user,
    p_kredit,
    'beli',
    p_nominal,
    p_paket || ' (' || v_nomor || ')',
    v_aktor,
    case when v_idem is not null then 'bayar:' || v_idem else null end
  )
  returning id into v_mutasi;

  insert into public.pembayaran (nomor, user_id, paket, kredit, nominal, metode, referensi, mutasi_id, dibuat_oleh, idempotency_key)
  values (v_nomor, v_user, p_paket, p_kredit, p_nominal, p_metode, nullif(trim(p_referensi), ''), v_mutasi, v_aktor, v_idem)
  returning id into v_id;

  return jsonb_build_object('id', v_id, 'nomor', v_nomor) || public.ringkas_kredit(v_user);
end;
$$;

revoke all on function public.admin_catat_pembayaran(text, text, int, int, text, text, text, text) from public, anon, authenticated;
grant execute on function public.admin_catat_pembayaran(text, text, int, int, text, text, text, text) to service_role;

create or replace function public.panel_admin_catat_pembayaran(
  p_email text,
  p_paket text,
  p_kredit int,
  p_nominal int,
  p_metode text default 'transfer',
  p_referensi text default null,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_aktor text := nullif(lower(trim(coalesce(auth.jwt()->>'email', ''))), '');
begin
  perform public.wajib_admin();
  if p_kredit is null or p_kredit <= 0 then
    raise exception 'Jumlah kredit harus positif';
  end if;
  if p_nominal is null or p_nominal < 0 then
    raise exception 'Nominal tidak valid';
  end if;
  return public.admin_catat_pembayaran(
    p_email,
    p_paket,
    p_kredit,
    p_nominal,
    p_metode,
    p_referensi,
    v_aktor,
    p_idempotency_key
  );
end;
$$;

revoke all on function public.panel_admin_catat_pembayaran(text, text, int, int, text, text, text) from public, anon;
grant execute on function public.panel_admin_catat_pembayaran(text, text, int, int, text, text, text) to authenticated;

create or replace function public.admin_tambah_kredit(
  p_email text,
  p_jumlah int,
  p_nominal int default null,
  p_keterangan text default null,
  p_jenis text default 'beli',
  p_dibuat_oleh text default null,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
  v_idem text := nullif(trim(p_idempotency_key), '');
  v_aktor text := coalesce(
    nullif(trim(p_dibuat_oleh), ''),
    nullif(lower(trim(coalesce(auth.jwt()->>'email', ''))), ''),
    current_user
  );
  v_lama_id uuid;
  v_lama_user uuid;
begin
  if p_jenis not in ('beli', 'koreksi') then
    raise exception 'Jenis harus beli atau koreksi';
  end if;
  select id into v_user from auth.users where lower(email) = lower(trim(p_email));
  if v_user is null then
    raise exception 'Pengguna % tidak ditemukan', p_email;
  end if;

  if v_idem is not null then
    perform pg_advisory_xact_lock(hashtext('idem_kredit:' || v_idem));
    select id, user_id
      into v_lama_id, v_lama_user
    from public.kredit_mutasi
    where idempotency_key = v_idem
    limit 1;

    if v_lama_id is not null then
      return jsonb_build_object('mutasiId', v_lama_id, 'duplikat', true)
        || public.ringkas_kredit(coalesce(v_lama_user, v_user));
    end if;
  end if;

  insert into public.kredit_mutasi (user_id, jumlah, jenis, nominal, keterangan, dibuat_oleh, idempotency_key)
  values (v_user, p_jumlah, p_jenis, p_nominal, p_keterangan, v_aktor, v_idem);

  return public.ringkas_kredit(v_user);
end;
$$;

revoke all on function public.admin_tambah_kredit(text, int, int, text, text, text, text) from public, anon, authenticated;
grant execute on function public.admin_tambah_kredit(text, int, int, text, text, text, text) to service_role;

create or replace function public.panel_admin_koreksi_kredit(
  p_email text,
  p_jumlah int,
  p_keterangan text,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_aktor text := nullif(lower(trim(coalesce(auth.jwt()->>'email', ''))), '');
begin
  perform public.wajib_admin();
  if p_jumlah is null or p_jumlah = 0 then
    raise exception 'Jumlah koreksi tidak boleh nol';
  end if;
  if char_length(trim(coalesce(p_keterangan, ''))) < 3 then
    raise exception 'Keterangan koreksi minimal 3 karakter';
  end if;
  return public.admin_tambah_kredit(
    p_email,
    p_jumlah,
    null,
    trim(p_keterangan),
    'koreksi',
    v_aktor,
    p_idempotency_key
  );
end;
$$;

revoke all on function public.panel_admin_koreksi_kredit(text, int, text, text) from public, anon;
grant execute on function public.panel_admin_koreksi_kredit(text, int, text, text) to authenticated;

-- Pastikan webhook pembayaran otomatis mencatat dibuat_oleh = 'webhook:<penyedia>'.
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
    case when v_email = '' then 'Email pembeli kosong' else 'Akun dengan email ini belum terdaftar' end,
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
