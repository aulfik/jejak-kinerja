-- Gelombang A: pengerasan kredit/ai_usage, penomoran kuitansi tahan hapus akun,
-- validasi kepemilikan induk RLS pada rhk/logs/realisasi, dan defense-in-depth REVOKE.

-- ---------- 1. ai_usage & tagih_pemakaian_ai (SEDANG-04, AI-T1, AI-T2) ----------

alter table public.ai_usage add column if not exists tagih boolean not null default true;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'ai_usage_tokens_nonnegatif' and conrelid = 'public.ai_usage'::regclass
  ) then
    alter table public.ai_usage
      add constraint ai_usage_tokens_nonnegatif
      check (input_tokens >= 0 and output_tokens >= 0 and cache_read_tokens >= 0);
  end if;
end $$;

revoke insert on public.ai_usage from anon, authenticated;
grant insert (user_id, fitur, model, input_tokens, output_tokens, cache_read_tokens, permintaan_id, periode, tagih)
  on public.ai_usage to authenticated;

create or replace function public.tagih_pemakaian_ai()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kredit int;
begin
  if new.model = 'reservasi' or not new.tagih then
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtext('kredit:' || new.user_id::text));

  v_kredit := public.kredit_dari_token(new.model, new.input_tokens, new.output_tokens, new.cache_read_tokens);
  if v_kredit > 0 then
    insert into public.kredit_mutasi (user_id, jumlah, jenis, fitur, permintaan_id)
    values (new.user_id, -v_kredit, 'pakai', new.fitur, new.permintaan_id);
  end if;

  -- Lepas tepat 1 penahanan tertua untuk permintaan ini supaya sisa perkiraan panggilan yang
  -- sudah selesai tidak memicu false 402 pada realisasi multi-RHK paralel.
  if new.permintaan_id is not null then
    delete from public.kredit_tahan
    where id = (
      select id from public.kredit_tahan
      where user_id = new.user_id and permintaan_id = new.permintaan_id
      order by created_at asc
      limit 1
    );
  end if;

  return new;
end;
$$;

revoke all on function public.tagih_pemakaian_ai() from public, anon, authenticated;

-- ---------- 2. Penomoran kuitansi tahan hapus akun (SEDANG-03) ----------

create table if not exists public.pembayaran_counter (
  tahun int primary key,
  urut int not null default 0
);

alter table public.pembayaran_counter enable row level security;

insert into public.pembayaran_counter (tahun, urut)
select
  substring(nomor from '^JK/(\d{4})/')::int,
  max(substring(nomor from '^JK/\d{4}/(\d+)$')::int)
from public.pembayaran
where nomor ~ '^JK/\d{4}/\d+$'
group by 1
on conflict (tahun) do update set urut = greatest(public.pembayaran_counter.urut, excluded.urut);

do $$
declare
  v_con text;
begin
  select c.conname into v_con
  from pg_constraint c
  join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any(c.conkey)
  where c.conrelid = 'public.pembayaran'::regclass
    and c.contype = 'f'
    and a.attname = 'user_id'
  limit 1;
  if v_con is not null then
    execute format('alter table public.pembayaran drop constraint %I', v_con);
  end if;
end $$;

alter table public.pembayaran alter column user_id drop not null;
alter table public.pembayaran
  add constraint pembayaran_user_id_fkey
  foreign key (user_id) references auth.users (id) on delete set null;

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
  insert into public.pembayaran_counter (tahun, urut)
  values (v_tahun, 1)
  on conflict (tahun) do update set urut = public.pembayaran_counter.urut + 1
  returning urut into v_urut;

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

-- ---------- 3. RLS kepemilikan induk pada rhk, logs, realisasi (SEDANG-05) ----------

drop policy if exists "rhk milik sendiri" on public.rhk;
create policy "rhk milik sendiri" on public.rhk
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.rencana_skp r
      where r.id = rencana_id and r.user_id = (select auth.uid())
    )
  );

drop policy if exists "log milik sendiri" on public.logs;
create policy "log milik sendiri" on public.logs
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (
      rhk_id is null
      or exists (
        select 1 from public.rhk k
        where k.id = rhk_id and k.user_id = (select auth.uid())
      )
    )
  );

drop policy if exists "realisasi milik sendiri" on public.realisasi;
create policy "realisasi milik sendiri" on public.realisasi
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.rhk k
      where k.id = rhk_id and k.user_id = (select auth.uid())
    )
  );

-- ---------- 4. Defense-in-depth REVOKE (RENDAH-03) ----------

revoke insert, update, delete, truncate on
  public.kredit_mutasi,
  public.kredit_tahan,
  public.kredit_bonus_email,
  public.pembayaran,
  public.pembayaran_counter,
  public.langganan,
  public.pengaturan_aplikasi
from anon, authenticated;

revoke all on function public.pindahkan_ke_versi_baru(uuid, uuid) from public, anon;
grant execute on function public.pindahkan_ke_versi_baru(uuid, uuid) to authenticated;
