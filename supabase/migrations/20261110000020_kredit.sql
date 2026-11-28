-- Sistem kredit (keputusan pemilik 10 November 2026): kredit dipotong sesuai token AI yang terpakai, paket kredit
-- tidak hangus, tanpa masa langganan, 100 kredit gratis untuk akun baru. Menggantikan kuota bulanan
-- (reservasi_kuota) dan langganan bermasa (langganan.berbayar_sampai).
--
-- Keamanan: pengguna tidak pernah menulis saldo. Kredit dipotong oleh trigger saat baris ai_usage ditambah
-- (pengguna hanya boleh INSERT ke ai_usage, tidak UPDATE/DELETE), jadi pemakaian tidak bisa dihindari.
-- Penahanan sebelum panggilan AI dihitung server di dalam fungsi, bukan dari angka kiriman klien.

-- ---------- Tabel ----------

create table public.kredit_mutasi (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  jumlah int not null,
  jenis text not null check (jenis in ('bonus_awal', 'beli', 'pakai', 'koreksi')),
  fitur text,
  permintaan_id uuid,
  nominal int check (nominal is null or nominal >= 0),
  keterangan text,
  created_at timestamptz not null default now()
);

create index kredit_mutasi_user on public.kredit_mutasi (user_id, created_at desc);

alter table public.kredit_mutasi enable row level security;
create policy "mutasi kredit dibaca sendiri" on public.kredit_mutasi
  for select to authenticated using (user_id = (select auth.uid()));

-- Penahanan sementara sebelum panggilan AI, supaya permintaan paralel tidak melampaui saldo.
-- Berkurang saat pemakaian tercatat untuk permintaan yang sama, dan kedaluwarsa sendiri.
create table public.kredit_tahan (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  permintaan_id uuid not null,
  fitur text not null,
  jumlah int not null check (jumlah > 0),
  created_at timestamptz not null default now()
);

create index kredit_tahan_user on public.kredit_tahan (user_id, created_at);
create index kredit_tahan_permintaan on public.kredit_tahan (permintaan_id);
alter table public.kredit_tahan enable row level security;
-- Tanpa policy: hanya fungsi security definer yang membaca dan menulis.

-- Email yang pernah menerima bonus awal (hash), supaya hapus akun lalu daftar ulang tidak memberi bonus lagi.
-- Sengaja tidak terhapus bersama akun; hanya hash, bukan alamat email.
create table public.kredit_bonus_email (
  email_hash text primary key,
  created_at timestamptz not null default now()
);
alter table public.kredit_bonus_email enable row level security;

-- ---------- Rumus ----------

-- Kredit untuk satu panggilan model. token_setara = input_tanpa_cache × 0,25 + cache × 0,0625 + output,
-- dikali pengali harga model (DeepSeek Flash = 1), lalu dibulatkan ke atas per 1.000.
-- River (gaya OpenAI) melaporkan input TERMASUK cache; Anthropic melaporkan input TANPA cache.
-- Cermin TypeScript: src/lib/kredit.ts (kreditDariToken). Ubah keduanya bersamaan.
create or replace function public.kredit_dari_token(p_model text, p_input int, p_output int, p_cache int)
returns int
language sql
immutable
set search_path = ''
as $$
  select case
    when coalesce(p_input, 0) + coalesce(p_output, 0) + coalesce(p_cache, 0) <= 0 then 0
    else ceil(
      (
        greatest(coalesce(p_input, 0) - case when p_model ilike 'claude%' then 0 else coalesce(p_cache, 0) end, 0) * 0.25
        + coalesce(p_cache, 0) * 0.0625
        + coalesce(p_output, 0)
      )
      * case
          when p_model ilike '%sonnet%' or p_model ilike '%opus%' then 25
          when p_model ilike '%haiku%' then 8
          else 1
        end
      / 1000.0
    )::int
  end;
$$;

-- Perkiraan yang ditahan sebelum panggilan, per fitur (sekitar pemakaian biasa, bukan batas atas).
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
    else 10
  end;
$$;

-- ---------- Pemotongan otomatis ----------

create or replace function public.tagih_pemakaian_ai()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kredit int;
  v_sisa int;
  r record;
begin
  if new.model = 'reservasi' then
    return new;
  end if;
  v_kredit := public.kredit_dari_token(new.model, new.input_tokens, new.output_tokens, new.cache_read_tokens);
  if v_kredit <= 0 then
    return new;
  end if;

  insert into public.kredit_mutasi (user_id, jumlah, jenis, fitur, permintaan_id)
  values (new.user_id, -v_kredit, 'pakai', new.fitur, new.permintaan_id);

  -- Kurangi penahanan permintaan ini sebesar yang sudah ditagih (tertua dulu).
  if new.permintaan_id is not null then
    v_sisa := v_kredit;
    for r in
      select id, jumlah from public.kredit_tahan
      where user_id = new.user_id and permintaan_id = new.permintaan_id
      order by created_at
      for update
    loop
      exit when v_sisa <= 0;
      if r.jumlah <= v_sisa then
        delete from public.kredit_tahan where id = r.id;
        v_sisa := v_sisa - r.jumlah;
      else
        update public.kredit_tahan set jumlah = jumlah - v_sisa where id = r.id;
        v_sisa := 0;
      end if;
    end loop;
  end if;
  return new;
end;
$$;

revoke all on function public.tagih_pemakaian_ai() from public, anon, authenticated;

create trigger ai_usage_tagih
  after insert on public.ai_usage
  for each row execute function public.tagih_pemakaian_ai();

-- ---------- Saldo dan penahanan ----------

-- Masa penahanan: panggilan AI terlama (impor) sekitar 2 menit; sisa penahanan yang tidak terpakai
-- (mis. AI gagal) berhenti mengurangi saldo tersedia setelah ini.
create or replace function public.ringkas_kredit(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'saldo', coalesce((select sum(jumlah) from public.kredit_mutasi where user_id = p_user), 0),
    'ditahan', coalesce((select sum(jumlah) from public.kredit_tahan
                         where user_id = p_user and created_at > now() - interval '10 minutes'), 0),
    'pernahBeli', exists (select 1 from public.kredit_mutasi where user_id = p_user and jenis = 'beli')
  );
$$;

revoke all on function public.ringkas_kredit(uuid) from public, anon, authenticated;

create or replace function public.saldo_kredit()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Tidak terotentikasi';
  end if;
  return public.ringkas_kredit(auth.uid());
end;
$$;

revoke all on function public.saldo_kredit() from public, anon;
grant execute on function public.saldo_kredit() to authenticated;

-- Tahan perkiraan kredit sebelum memanggil AI. Ditolak bila saldo tersedia kurang dari perkiraan.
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
  if p_fitur not in ('impor', 'log', 'realisasi', 'revisi_rencana', 'revisi_log', 'revisi_realisasi', 'petakan_log') then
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

revoke all on function public.tahan_kredit(text, uuid) from public, anon;
grant execute on function public.tahan_kredit(text, uuid) to authenticated;

-- ---------- Bonus awal ----------

create or replace function public.beri_bonus_awal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_hash text;
begin
  select lower(email) into v_email from auth.users where id = new.id;
  if v_email is null then
    return new;
  end if;
  v_hash := encode(extensions.digest(v_email, 'sha256'), 'hex');
  insert into public.kredit_bonus_email (email_hash) values (v_hash) on conflict do nothing;
  if found then
    insert into public.kredit_mutasi (user_id, jumlah, jenis, keterangan)
    values (new.id, 100, 'bonus_awal', 'Kredit gratis akun baru');
  end if;
  return new;
end;
$$;

revoke all on function public.beri_bonus_awal() from public, anon, authenticated;

create trigger profiles_bonus_awal
  after insert on public.profiles
  for each row execute function public.beri_bonus_awal();

-- Pengguna yang sudah ada: bonus sekali.
insert into public.kredit_bonus_email (email_hash)
select encode(extensions.digest(lower(u.email), 'sha256'), 'hex') from auth.users u where u.email is not null
on conflict do nothing;
insert into public.kredit_mutasi (user_id, jumlah, jenis, keterangan)
select p.id, 100, 'bonus_awal', 'Kredit gratis akun baru'
from public.profiles p
where not exists (select 1 from public.kredit_mutasi m where m.user_id = p.id and m.jenis = 'bonus_awal');

-- ---------- Admin ----------

-- Tambah kredit setelah pembayaran diterima (SQL editor / skrip admin). Tidak bisa dipanggil pengguna.
create or replace function public.admin_tambah_kredit(
  p_email text,
  p_jumlah int,
  p_nominal int default null,
  p_keterangan text default null,
  p_jenis text default 'beli'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
begin
  if p_jenis not in ('beli', 'koreksi') then
    raise exception 'Jenis harus beli atau koreksi';
  end if;
  select id into v_user from auth.users where lower(email) = lower(trim(p_email));
  if v_user is null then
    raise exception 'Pengguna % tidak ditemukan', p_email;
  end if;
  insert into public.kredit_mutasi (user_id, jumlah, jenis, nominal, keterangan)
  values (v_user, p_jumlah, p_jenis, p_nominal, p_keterangan);
  return public.ringkas_kredit(v_user);
end;
$$;

revoke all on function public.admin_tambah_kredit(text, int, int, text, text) from public, anon, authenticated;

-- ---------- Kuota lama ----------

-- Kuota bulanan dan reservasi diganti tahan_kredit. selesaikan_reservasi menerima angka token dari pemanggil,
-- jadi dicabut supaya tidak bisa dipakai mengubah catatan pemakaian.
drop function if exists public.reservasi_kuota(text, text, uuid, text);
drop function if exists public.selesaikan_reservasi(uuid, text, int, int, int);
drop function if exists public.batalkan_reservasi(uuid);
