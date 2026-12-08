-- Pondasi pembayaran otomatis Mayar (webhook idempoten + antrean klaim pembayaran tertunda).

do $$
declare
  v_con text;
begin
  for v_con in
    select conname
    from pg_constraint
    where conrelid = 'public.pembayaran'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%metode%'
  loop
    execute format('alter table public.pembayaran drop constraint %I', v_con);
  end loop;
end;
$$;

alter table public.pembayaran
  add constraint pembayaran_metode_check
  check (metode in ('transfer', 'qris', 'ewallet', 'tunai', 'mayar', 'lainnya'));

create unique index if not exists pembayaran_referensi_unik
  on public.pembayaran (referensi)
  where referensi is not null;

create table if not exists public.pembayaran_tertunda (
  id uuid primary key default gen_random_uuid(),
  penyedia text not null default 'mayar',
  referensi text not null unique,
  email text not null,
  nama_pembeli text,
  paket text not null,
  kredit int not null check (kredit > 0),
  nominal int not null check (nominal >= 0),
  status text not null default 'menunggu_akun'
    check (status in ('menunggu_akun', 'diklaim', 'batal')),
  alasan text,
  payload jsonb not null default '{}'::jsonb,
  pembayaran_id uuid references public.pembayaran (id) on delete set null,
  diklaim_pada timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists pembayaran_tertunda_email_status_idx
  on public.pembayaran_tertunda (status, lower(email));

alter table public.pembayaran_tertunda enable row level security;

-- Proses webhook pembayaran otomatis (hanya dipanggil server via service_role).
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
      v_ref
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

-- Klaim otomatis pembayaran tertunda yang email-nya cocok dengan akun pengguna masuk.
create or replace function public.klaim_pembayaran_tertunda_saya()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_row record;
  v_bayar_id uuid;
  v_hasil jsonb;
  v_diklaim int := 0;
  v_total_kredit int := 0;
begin
  if v_uid is null then
    return jsonb_build_object('diklaim', 0, 'totalKredit', 0);
  end if;

  select email into v_email
  from auth.users
  where id = v_uid
    and email is not null
    and email_confirmed_at is not null;

  if v_email is null or trim(v_email) = '' then
    return jsonb_build_object('diklaim', 0, 'totalKredit', 0);
  end if;

  for v_row in
    select *
    from public.pembayaran_tertunda
    where status = 'menunggu_akun'
      and lower(email) = lower(trim(v_email))
    order by created_at asc
    for update skip locked
  loop
    perform pg_advisory_xact_lock(hashtext('bayar_otomatis:' || v_row.referensi));

    select id into v_bayar_id
    from public.pembayaran
    where referensi = v_row.referensi
    limit 1;

    if v_bayar_id is not null then
      update public.pembayaran_tertunda
      set status = 'diklaim',
          pembayaran_id = v_bayar_id,
          diklaim_pada = now()
      where id = v_row.id;
    else
      v_hasil := public.admin_catat_pembayaran(
        v_email,
        v_row.paket,
        v_row.kredit,
        v_row.nominal,
        v_row.penyedia,
        v_row.referensi
      );

      update public.pembayaran_tertunda
      set status = 'diklaim',
          pembayaran_id = (v_hasil->>'id')::uuid,
          diklaim_pada = now()
      where id = v_row.id;

      v_diklaim := v_diklaim + 1;
      v_total_kredit := v_total_kredit + v_row.kredit;
    end if;
  end loop;

  return jsonb_build_object('diklaim', v_diklaim, 'totalKredit', v_total_kredit);
end;
$$;

revoke all on function public.klaim_pembayaran_tertunda_saya() from public, anon;
grant execute on function public.klaim_pembayaran_tertunda_saya() to authenticated;

-- Daftar pembayaran tertunda untuk panel admin.
create or replace function public.panel_admin_pembayaran_tertunda(p_batas int default 50)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_batas int := least(greatest(coalesce(p_batas, 50), 1), 200);
begin
  perform public.wajib_admin();
  return coalesce(
    (
      select jsonb_agg(
        jsonb_build_object(
          'id', t.id,
          'penyedia', t.penyedia,
          'referensi', t.referensi,
          'email', t.email,
          'namaPembeli', t.nama_pembeli,
          'paket', t.paket,
          'kredit', t.kredit,
          'nominal', t.nominal,
          'status', t.status,
          'alasan', t.alasan,
          'createdAt', t.created_at
        )
        order by t.created_at desc
      )
      from (
        select *
        from public.pembayaran_tertunda
        where status = 'menunggu_akun'
        order by created_at desc
        limit v_batas
      ) t
    ),
    '[]'::jsonb
  );
end;
$$;

revoke all on function public.panel_admin_pembayaran_tertunda(int) from public, anon;
grant execute on function public.panel_admin_pembayaran_tertunda(int) to authenticated;

-- Klaim manual pembayaran tertunda ke email akun tertentu oleh admin (mis. salah ketik email saat bayar).
create or replace function public.panel_admin_klaim_tertunda(p_id uuid, p_email_tujuan text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.pembayaran_tertunda%rowtype;
  v_bayar_id uuid;
  v_bayar_nomor text;
  v_hasil jsonb;
begin
  perform public.wajib_admin();

  select * into v_row
  from public.pembayaran_tertunda
  where id = p_id
  for update;

  if not found then
    raise exception 'Pembayaran tertunda tidak ditemukan';
  end if;
  if v_row.status <> 'menunggu_akun' then
    raise exception 'Pembayaran tertunda sudah diproses';
  end if;

  perform pg_advisory_xact_lock(hashtext('bayar_otomatis:' || v_row.referensi));

  select id, nomor into v_bayar_id, v_bayar_nomor
  from public.pembayaran
  where referensi = v_row.referensi
  limit 1;

  if v_bayar_id is not null then
    update public.pembayaran_tertunda
    set status = 'diklaim',
        pembayaran_id = v_bayar_id,
        diklaim_pada = now()
    where id = v_row.id;
    return jsonb_build_object('status', 'duplikat', 'id', v_bayar_id, 'nomor', v_bayar_nomor);
  end if;

  v_hasil := public.admin_catat_pembayaran(
    trim(p_email_tujuan),
    v_row.paket,
    v_row.kredit,
    v_row.nominal,
    v_row.penyedia,
    v_row.referensi
  );

  update public.pembayaran_tertunda
  set status = 'diklaim',
      email = lower(trim(p_email_tujuan)),
      pembayaran_id = (v_hasil->>'id')::uuid,
      diklaim_pada = now()
  where id = v_row.id;

  return jsonb_build_object('status', 'diklaim') || v_hasil;
end;
$$;

revoke all on function public.panel_admin_klaim_tertunda(uuid, text) from public, anon;
grant execute on function public.panel_admin_klaim_tertunda(uuid, text) to authenticated;
