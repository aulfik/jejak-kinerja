-- Panel Admin (/admin): daftar email admin dan fungsi RPC otorisasi berbasis session pengguna (tanpa service_role di Next.js).

create table if not exists public.admin_users (
  email text primary key check (email = lower(trim(email))),
  catatan text,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;
revoke all on public.admin_users from public, anon, authenticated;

create or replace function public.adalah_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null
    and coalesce(trim(auth.jwt()->>'email'), '') <> ''
    and exists (
      select 1 from public.admin_users
      where email = lower(trim(auth.jwt()->>'email'))
    );
$$;

revoke all on function public.adalah_admin() from public, anon;
grant execute on function public.adalah_admin() to authenticated;

create or replace function public.wajib_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.adalah_admin() then
    raise exception 'Akses ditolak' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.wajib_admin() from public, anon, authenticated;

-- Ringkasan operasional: pengguna, pembayaran, kredit beredar, dan statistik token AI bulan berjalan.
create or replace function public.panel_admin_ringkasan()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_awal_bulan timestamptz := date_trunc('month', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta';
  v_total_pengguna bigint;
  v_aktif_30h bigint;
  v_total_bayar bigint;
  v_pendapatan bigint;
  v_kredit_beredar bigint;
  v_interaksi bigint;
  v_token_masuk bigint;
  v_token_keluar bigint;
  v_per_fitur jsonb;
begin
  perform public.wajib_admin();

  select count(*), count(*) filter (where last_sign_in_at >= now() - interval '30 days')
  into v_total_pengguna, v_aktif_30h
  from auth.users;

  select count(*), coalesce(sum(nominal), 0)
  into v_total_bayar, v_pendapatan
  from public.pembayaran;

  select coalesce(sum(jumlah), 0)
  into v_kredit_beredar
  from public.kredit_mutasi;

  select
    count(distinct permintaan_id),
    coalesce(sum(input_tokens), 0),
    coalesce(sum(output_tokens), 0)
  into v_interaksi, v_token_masuk, v_token_keluar
  from public.ai_usage
  where created_at >= v_awal_bulan;

  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
  into v_per_fitur
  from (
    select
      fitur,
      model,
      count(*)::int as panggilan,
      count(distinct permintaan_id)::int as permintaan,
      coalesce(sum(input_tokens), 0)::bigint as "tokenMasuk",
      coalesce(sum(output_tokens), 0)::bigint as "tokenKeluar",
      coalesce(sum(cache_read_tokens), 0)::bigint as "tokenCache"
    from public.ai_usage
    where model <> 'reservasi'
    group by fitur, model
    order by "tokenKeluar" desc, panggilan desc
  ) t;

  return jsonb_build_object(
    'totalPengguna', coalesce(v_total_pengguna, 0),
    'penggunaAktif30Hari', coalesce(v_aktif_30h, 0),
    'totalPembayaran', coalesce(v_total_bayar, 0),
    'totalPendapatan', coalesce(v_pendapatan, 0),
    'kreditBeredar', coalesce(v_kredit_beredar, 0),
    'interaksiBulanIni', coalesce(v_interaksi, 0),
    'tokenMasukBulanIni', coalesce(v_token_masuk, 0),
    'tokenKeluarBulanIni', coalesce(v_token_keluar, 0),
    'pemakaianPerFitur', v_per_fitur
  );
end;
$$;

revoke all on function public.panel_admin_ringkasan() from public, anon;
grant execute on function public.panel_admin_ringkasan() to authenticated;

-- Daftar pengguna untuk manajemen akun & koreksi kredit (tanpa mengekspos isi log/chat/ingatan pribadi).
create or replace function public.panel_admin_pengguna(
  p_cari text default null,
  p_batas int default 50,
  p_geser int default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_cari text := nullif(trim(coalesce(p_cari, '')), '');
  v_batas int := least(greatest(coalesce(p_batas, 50), 1), 100);
  v_geser int := greatest(coalesce(p_geser, 0), 0);
  v_hasil jsonb;
begin
  perform public.wajib_admin();

  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
  into v_hasil
  from (
    select
      u.id,
      u.email,
      p.nama,
      p.unit_kerja as "unitKerja",
      p.instansi,
      coalesce((select sum(m.jumlah) from public.kredit_mutasi m where m.user_id = u.id), 0)::bigint as saldo,
      exists (select 1 from public.kredit_mutasi m where m.user_id = u.id and m.jenis = 'beli') as "pernahBeli",
      coalesce((select sum(b.nominal) from public.pembayaran b where b.user_id = u.id), 0)::bigint as "totalBayar",
      coalesce((select count(*) from public.logs l where l.user_id = u.id), 0)::int as "jumlahLog",
      u.created_at as "createdAt",
      u.last_sign_in_at as "lastSignInAt"
    from auth.users u
    left join public.profiles p on p.id = u.id
    where v_cari is null
      or u.email ilike '%' || v_cari || '%'
      or coalesce(p.nama, '') ilike '%' || v_cari || '%'
      or coalesce(p.unit_kerja, '') ilike '%' || v_cari || '%'
      or coalesce(p.instansi, '') ilike '%' || v_cari || '%'
    order by u.created_at desc
    limit v_batas offset v_geser
  ) t;

  return v_hasil;
end;
$$;

revoke all on function public.panel_admin_pengguna(text, int, int) from public, anon;
grant execute on function public.panel_admin_pengguna(text, int, int) to authenticated;

-- Daftar pembayaran terbaru beserta nama & email pembayar.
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
      u.email,
      p.nama,
      b.paket,
      b.kredit,
      b.nominal,
      b.metode,
      b.referensi,
      b.dibuat_oleh as "dibuatOleh",
      b.created_at as "createdAt"
    from public.pembayaran b
    join auth.users u on u.id = b.user_id
    left join public.profiles p on p.id = b.user_id
    order by b.created_at desc
    limit v_batas
  ) t;

  return v_hasil;
end;
$$;

revoke all on function public.panel_admin_pembayaran(int) from public, anon;
grant execute on function public.panel_admin_pembayaran(int) to authenticated;

-- Wrapper otorisasi admin untuk mencatat pembayaran paket kredit + nomor kuitansi.
create or replace function public.panel_admin_catat_pembayaran(
  p_email text,
  p_paket text,
  p_kredit int,
  p_nominal int,
  p_metode text default 'transfer',
  p_referensi text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.wajib_admin();
  if p_kredit is null or p_kredit <= 0 then
    raise exception 'Jumlah kredit harus positif';
  end if;
  if p_nominal is null or p_nominal < 0 then
    raise exception 'Nominal tidak valid';
  end if;
  return public.admin_catat_pembayaran(p_email, p_paket, p_kredit, p_nominal, p_metode, p_referensi);
end;
$$;

revoke all on function public.panel_admin_catat_pembayaran(text, text, int, int, text, text) from public, anon;
grant execute on function public.panel_admin_catat_pembayaran(text, text, int, int, text, text) to authenticated;

-- Wrapper otorisasi admin untuk koreksi saldo kredit (+/-) dengan keterangan wajib.
create or replace function public.panel_admin_koreksi_kredit(
  p_email text,
  p_jumlah int,
  p_keterangan text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.wajib_admin();
  if p_jumlah is null or p_jumlah = 0 then
    raise exception 'Jumlah koreksi tidak boleh nol';
  end if;
  if char_length(trim(coalesce(p_keterangan, ''))) < 3 then
    raise exception 'Keterangan koreksi minimal 3 karakter';
  end if;
  return public.admin_tambah_kredit(p_email, p_jumlah, null, trim(p_keterangan), 'koreksi');
end;
$$;

revoke all on function public.panel_admin_koreksi_kredit(text, int, text) from public, anon;
grant execute on function public.panel_admin_koreksi_kredit(text, int, text) to authenticated;

-- Simpan pengaturan global persona bawaan asisten AI.
create or replace function public.panel_admin_simpan_persona_bawaan(p_nilai jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nilai jsonb := coalesce(p_nilai, '{}'::jsonb);
begin
  perform public.wajib_admin();
  insert into public.pengaturan_aplikasi (kunci, nilai)
  values ('persona_bawaan', v_nilai)
  on conflict (kunci) do update set nilai = excluded.nilai;
  return v_nilai;
end;
$$;

revoke all on function public.panel_admin_simpan_persona_bawaan(jsonb) from public, anon;
grant execute on function public.panel_admin_simpan_persona_bawaan(jsonb) to authenticated;
