-- Pencatatan pembayaran paket kredit (rencana 2027 A3, versi kredit). Pembayaran masih manual (transfer/WhatsApp);
-- admin mencatatnya dengan admin_catat_pembayaran, yang sekaligus menambah kredit dan memberi nomor kuitansi.
-- Pengguna hanya membaca pembayarannya sendiri (riwayat dan kuitansi PDF).

create table public.pembayaran (
  id uuid primary key default gen_random_uuid(),
  nomor text not null unique,
  user_id uuid not null references auth.users (id) on delete cascade,
  paket text not null,
  kredit int not null check (kredit > 0),
  nominal int not null check (nominal >= 0),
  metode text not null check (metode in ('transfer', 'qris', 'ewallet', 'tunai', 'lainnya')),
  referensi text,
  mutasi_id uuid references public.kredit_mutasi (id) on delete set null,
  dibuat_oleh text not null default current_user,
  created_at timestamptz not null default now()
);

create index pembayaran_user on public.pembayaran (user_id, created_at desc);

alter table public.pembayaran enable row level security;
create policy "pembayaran dibaca sendiri" on public.pembayaran
  for select to authenticated using (user_id = (select auth.uid()));

-- Nomor kuitansi berurutan per tahun (zona Jakarta): JK/2026/0001.
create or replace function public.admin_catat_pembayaran(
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
declare
  v_user uuid;
  v_tahun int := extract(year from (now() at time zone 'Asia/Jakarta'))::int;
  v_urut int;
  v_nomor text;
  v_mutasi uuid;
  v_id uuid;
begin
  select id into v_user from auth.users where lower(email) = lower(trim(p_email));
  if v_user is null then
    raise exception 'Pengguna % tidak ditemukan', p_email;
  end if;

  perform pg_advisory_xact_lock(hashtext('nomor_kuitansi'));
  select count(*) + 1 into v_urut from public.pembayaran where nomor like 'JK/' || v_tahun || '/%';
  v_nomor := 'JK/' || v_tahun || '/' || lpad(v_urut::text, 4, '0');

  insert into public.kredit_mutasi (user_id, jumlah, jenis, nominal, keterangan)
  values (v_user, p_kredit, 'beli', p_nominal, p_paket || ' (' || v_nomor || ')')
  returning id into v_mutasi;

  insert into public.pembayaran (nomor, user_id, paket, kredit, nominal, metode, referensi, mutasi_id)
  values (v_nomor, v_user, p_paket, p_kredit, p_nominal, p_metode, nullif(trim(p_referensi), ''), v_mutasi)
  returning id into v_id;

  return jsonb_build_object('id', v_id, 'nomor', v_nomor) || public.ringkas_kredit(v_user);
end;
$$;

revoke all on function public.admin_catat_pembayaran(text, text, int, int, text, text) from public, anon, authenticated;
