-- Pengerasan keamanan pasca-audit (Batch 1):
-- 1. Kunci tulis ai_usage agar hanya service_role yang dapat menyisipkan log pemakaian & pemotongan kredit.
-- 2. Validasi email terkonfirmasi pada adalah_admin() serta pembersihan admin_users pada hapus_akun_saya().
-- 3. Sembunyikan updated_by pada kontak_dukungan.
-- 4. Kunci tulis langsung telegram_tautan, tabel deduplikasi webhook, validasi chat_id > 0, dan perbaikan join r.rencana_id pada telegram_simpan_log().
-- 5. Kunci akses ciphertext pengguna_kunci_ai, drive_tautan, dan mutasi langsung mcp_token dari peran authenticated/anon.

-- ============================================================
-- 1. public.ai_usage
-- ============================================================
revoke insert, update, delete on public.ai_usage from public, anon, authenticated;
grant insert on public.ai_usage to service_role;

drop policy if exists "pemakaian ditambah sendiri" on public.ai_usage;

create or replace function public.ai_usage_isi_biaya()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hitung numeric(12, 8);
  v_rincian record;
begin
  if new.penyedia is null and new.model is not null and new.model <> 'reservasi' then
    if new.model like 'palsu%' then
      new.penyedia := 'palsu';
    elsif lower(new.model) like 'claude%' then
      new.penyedia := 'anthropic';
    elsif lower(new.model) like 'gpt-%' or lower(new.model) like 'o%' then
      new.penyedia := 'openai';
    else
      new.penyedia := 'river';
    end if;
  end if;

  v_hitung := public.hitung_biaya_ai_usd(new.penyedia, new.model, new.input_tokens, new.output_tokens, new.cache_read_tokens);
  new.biaya_usd := v_hitung;

  if new.model <> 'reservasi' and new.tagih then
    select * into v_rincian
    from public.hitung_kredit_layanan(new.model, new.input_tokens, new.output_tokens, new.cache_read_tokens, new.biaya_usd);
    new.kredit_tertagih := coalesce(v_rincian.kredit, 0);
    new.biaya_dasar_idr := v_rincian.dasar_idr;
    new.biaya_layanan_idr := v_rincian.layanan_idr;
  else
    new.kredit_tertagih := 0;
  end if;

  return new;
end;
$$;

revoke all on function public.ai_usage_isi_biaya() from public, anon, authenticated;

-- ============================================================
-- 2. public.adalah_admin() & public.hapus_akun_saya()
-- ============================================================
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
      select 1
      from auth.users u
      where u.id = auth.uid()
        and u.email_confirmed_at is not null
        and lower(trim(u.email)) = lower(trim(auth.jwt()->>'email'))
    )
    and exists (
      select 1 from public.admin_users
      where email = lower(trim(auth.jwt()->>'email'))
    );
$$;

revoke all on function public.adalah_admin() from public, anon;
grant execute on function public.adalah_admin() to authenticated;

create or replace function public.hapus_akun_saya()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid;
  v_email text;
begin
  current_user_id := auth.uid();
  if current_user_id is null then
    raise exception 'Tidak terotentikasi';
  end if;

  select email into v_email
  from auth.users
  where id = current_user_id;

  if coalesce(trim(v_email), '') <> '' then
    delete from public.admin_users where email = lower(trim(v_email));
  end if;

  delete from auth.users where id = current_user_id;
end;
$$;

revoke all on function public.hapus_akun_saya() from public, anon;
grant execute on function public.hapus_akun_saya() to authenticated;

-- ============================================================
-- 3. public.kontak_dukungan (sembunyikan updated_by)
-- ============================================================
revoke all on public.kontak_dukungan from public, anon, authenticated;
grant select (id, telegram_admin, wa_admin, updated_at) on public.kontak_dukungan to anon, authenticated;

-- ============================================================
-- 4. Telegram: telegram_tautan, telegram_webhook_updates, RPC
-- ============================================================
revoke insert, update on public.telegram_tautan from public, anon, authenticated;
drop policy if exists "telegram tautan diubah sendiri" on public.telegram_tautan;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.telegram_tautan'::regclass
      and conname = 'telegram_tautan_chat_positif'
  ) then
    alter table public.telegram_tautan
      add constraint telegram_tautan_chat_positif
      check (chat_id > 0) not valid;
  end if;
end;
$$;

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
  if v_kode = '' or p_chat_id is null or p_chat_id <= 0 then
    return jsonb_build_object('ok', false, 'galat', 'Kode tautan atau identitas chat Telegram tidak valid.');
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

create table if not exists public.telegram_webhook_updates (
  update_id bigint primary key,
  received_at timestamptz not null default now()
);

create index if not exists idx_telegram_webhook_updates_received
  on public.telegram_webhook_updates (received_at);

alter table public.telegram_webhook_updates enable row level security;
revoke all on public.telegram_webhook_updates from public, anon, authenticated;
grant select, insert, delete on public.telegram_webhook_updates to service_role;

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
      join public.rencana_skp s on s.id = r.rencana_id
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

-- ============================================================
-- 5. pengguna_kunci_ai, drive_tautan, mcp_token
-- ============================================================
revoke select, insert, update on public.pengguna_kunci_ai from public, anon, authenticated;
grant select (
  user_id, penyedia, model_anthropic, model_openai,
  anthropic_hint, openai_hint, kustom_base_url, model_kustom, kustom_hint, updated_at
) on public.pengguna_kunci_ai to authenticated;
grant all on public.pengguna_kunci_ai to service_role;

revoke select, insert, update on public.drive_tautan from public, anon, authenticated;
grant select (
  user_id, email_drive, folder_utama_id, folder_utama_url, folder_utama_nama, created_at, updated_at
) on public.drive_tautan to authenticated;
grant update (folder_utama_id, folder_utama_url, folder_utama_nama, updated_at) on public.drive_tautan to authenticated;
grant all on public.drive_tautan to service_role;

revoke update on public.mcp_token from public, anon, authenticated;
drop policy if exists "mcp token diubah sendiri" on public.mcp_token;
grant all on public.mcp_token to service_role;
