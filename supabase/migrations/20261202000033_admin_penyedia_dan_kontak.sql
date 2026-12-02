-- Pengaturan dinamis /admin: konfigurasi Penyedia AI (utama & cadangan) serta Kontak CS publik.

-- 1. Tabel penyedia AI admin (terkunci penuh dari klien; hanya dibaca server via service_role atau RPC wajib_admin tanpa ciphertext).
create table if not exists public.admin_penyedia_ai (
  id uuid primary key default gen_random_uuid(),
  urutan int not null default 1 check (urutan >= 0),
  peran text not null check (peran in ('utama', 'cadangan')),
  label text not null check (char_length(trim(label)) between 1 and 80),
  penyedia text not null check (penyedia in ('river', 'anthropic', 'openai_kompatibel')),
  base_url text check (base_url is null or char_length(base_url) <= 300),
  api_key_ciphertext text not null,
  api_key_hint text not null,
  model_log text check (model_log is null or char_length(model_log) <= 120),
  model_berat text check (model_berat is null or char_length(model_berat) <= 120),
  reasoning_effort text check (reasoning_effort is null or reasoning_effort in ('low', 'high')),
  aktif boolean not null default true,
  status_terakhir text,
  galat_terakhir text,
  terakhir_diuji_at timestamptz,
  updated_by text,
  updated_at timestamptz not null default now()
);

create unique index if not exists admin_penyedia_ai_satu_utama
  on public.admin_penyedia_ai (peran)
  where peran = 'utama';

alter table public.admin_penyedia_ai enable row level security;
revoke all on public.admin_penyedia_ai from public, anon, authenticated;

create trigger admin_penyedia_ai_updated before update on public.admin_penyedia_ai
  for each row execute function public.sentuh_updated_at();

-- 2. Tabel kontak dukungan CS publik (read-only publik; tulis hanya via RPC wajib_admin).
create table if not exists public.kontak_dukungan (
  id text primary key default 'utama' check (id = 'utama'),
  telegram_admin text,
  wa_admin text,
  updated_by text,
  updated_at timestamptz not null default now()
);

alter table public.kontak_dukungan enable row level security;
revoke all on public.kontak_dukungan from public, anon, authenticated;
grant select on public.kontak_dukungan to anon, authenticated;

create policy "kontak dukungan dibaca publik"
  on public.kontak_dukungan for select to anon, authenticated
  using (true);

create trigger kontak_dukungan_updated before update on public.kontak_dukungan
  for each row execute function public.sentuh_updated_at();

insert into public.kontak_dukungan (id) values ('utama') on conflict (id) do nothing;

-- 3. Seed konfigurasi AI global non-rahasia pada pengaturan_aplikasi.
insert into public.pengaturan_aplikasi (kunci, nilai)
values ('ai_konfig_global', '{"penyediaAktif": null, "failoverAktif": true}'::jsonb)
on conflict (kunci) do nothing;

-- 4. Helper internal normalisasi urutan penyedia AI (utama = 0, cadangan = 1..n).
create or replace function public._rapikan_urutan_penyedia_ai()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  with tertib as (
    select
      id,
      case
        when peran = 'utama' then 0
        else row_number() over (partition by (peran = 'utama') order by urutan asc, updated_at asc, id asc)
      end as urutan_baru
    from public.admin_penyedia_ai
  )
  update public.admin_penyedia_ai a
  set urutan = tertib.urutan_baru
  from tertib
  where a.id = tertib.id and a.urutan is distinct from tertib.urutan_baru;
end;
$$;

revoke all on function public._rapikan_urutan_penyedia_ai() from public, anon, authenticated;

-- 5. RPC admin: simpan kontak CS publik.
create or replace function public.panel_admin_simpan_kontak_cs(
  p_telegram text default null,
  p_wa text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(coalesce(auth.jwt()->>'email', '')));
  v_tg text := nullif(trim(coalesce(p_telegram, '')), '');
  v_wa text := nullif(trim(coalesce(p_wa, '')), '');
  v_baris public.kontak_dukungan%rowtype;
begin
  perform public.wajib_admin();

  insert into public.kontak_dukungan (id, telegram_admin, wa_admin, updated_by)
  values ('utama', v_tg, v_wa, v_email)
  on conflict (id) do update
    set telegram_admin = excluded.telegram_admin,
        wa_admin = excluded.wa_admin,
        updated_by = excluded.updated_by
  returning * into v_baris;

  return jsonb_build_object(
    'telegram', v_baris.telegram_admin,
    'wa', v_baris.wa_admin,
    'updatedAt', v_baris.updated_at,
    'updatedBy', v_baris.updated_by
  );
end;
$$;

revoke all on function public.panel_admin_simpan_kontak_cs(text, text) from public, anon;
grant execute on function public.panel_admin_simpan_kontak_cs(text, text) to authenticated;

-- 6. RPC admin: simpan konfigurasi global AI (non-rahasia).
create or replace function public.panel_admin_simpan_konfig_ai(p_nilai jsonb)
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
  values ('ai_konfig_global', v_nilai)
  on conflict (kunci) do update set nilai = excluded.nilai;
  return v_nilai;
end;
$$;

revoke all on function public.panel_admin_simpan_konfig_ai(jsonb) from public, anon;
grant execute on function public.panel_admin_simpan_konfig_ai(jsonb) to authenticated;

-- 7. RPC admin: daftar penyedia AI (tanpa ciphertext kunci API).
create or replace function public.panel_admin_daftar_penyedia_ai()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_hasil jsonb;
begin
  perform public.wajib_admin();

  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
  into v_hasil
  from (
    select
      id,
      urutan,
      peran,
      label,
      penyedia,
      base_url as "baseUrl",
      api_key_hint as "apiKeyHint",
      model_log as "modelLog",
      model_berat as "modelBerat",
      reasoning_effort as "reasoningEffort",
      aktif,
      status_terakhir as "statusTerakhir",
      galat_terakhir as "galatTerakhir",
      terakhir_diuji_at as "terakhirDiujiAt",
      updated_by as "updatedBy",
      updated_at as "updatedAt"
    from public.admin_penyedia_ai
    order by (peran = 'utama') desc, urutan asc, updated_at asc
  ) t;

  return v_hasil;
end;
$$;

revoke all on function public.panel_admin_daftar_penyedia_ai() from public, anon;
grant execute on function public.panel_admin_daftar_penyedia_ai() to authenticated;

-- 8. RPC admin: tambah atau ubah entri penyedia AI.
create or replace function public.panel_admin_simpan_penyedia_ai(
  p_id uuid default null,
  p_peran text default 'cadangan',
  p_label text default '',
  p_penyedia text default 'river',
  p_base_url text default null,
  p_api_key_ciphertext text default null,
  p_api_key_hint text default null,
  p_model_log text default null,
  p_model_berat text default null,
  p_reasoning_effort text default null,
  p_aktif boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(coalesce(auth.jwt()->>'email', '')));
  v_id uuid := p_id;
  v_ada_utama boolean;
  v_peran text := case when p_peran = 'utama' then 'utama' else 'cadangan' end;
  v_urutan int;
  v_baris public.admin_penyedia_ai%rowtype;
begin
  perform public.wajib_admin();

  if v_id is null and coalesce(trim(p_api_key_ciphertext), '') = '' then
    raise exception 'Kunci API wajib diisi untuk entri baru';
  end if;

  if v_peran = 'utama' then
    update public.admin_penyedia_ai
    set peran = 'cadangan', urutan = urutan + 1
    where peran = 'utama' and (v_id is null or id <> v_id);
    v_urutan := 0;
  else
    select exists(
      select 1 from public.admin_penyedia_ai
      where peran = 'utama' and (v_id is null or id <> v_id)
    ) into v_ada_utama;
    if not v_ada_utama and v_id is null then
      v_peran := 'utama';
      v_urutan := 0;
    else
      select coalesce(max(urutan), 0) + 1 into v_urutan from public.admin_penyedia_ai;
    end if;
  end if;

  if v_id is null then
    insert into public.admin_penyedia_ai (
      urutan, peran, label, penyedia, base_url,
      api_key_ciphertext, api_key_hint,
      model_log, model_berat, reasoning_effort,
      aktif, updated_by
    )
    values (
      v_urutan,
      v_peran,
      trim(p_label),
      p_penyedia,
      nullif(trim(coalesce(p_base_url, '')), ''),
      p_api_key_ciphertext,
      p_api_key_hint,
      nullif(trim(coalesce(p_model_log, '')), ''),
      nullif(trim(coalesce(p_model_berat, '')), ''),
      nullif(trim(coalesce(p_reasoning_effort, '')), ''),
      coalesce(p_aktif, true),
      v_email
    )
    returning * into v_baris;
  else
    update public.admin_penyedia_ai
    set peran = v_peran,
        urutan = case when v_peran = 'utama' then 0 else urutan end,
        label = trim(p_label),
        penyedia = p_penyedia,
        base_url = nullif(trim(coalesce(p_base_url, '')), ''),
        api_key_ciphertext = coalesce(nullif(p_api_key_ciphertext, ''), api_key_ciphertext),
        api_key_hint = coalesce(nullif(p_api_key_hint, ''), api_key_hint),
        model_log = nullif(trim(coalesce(p_model_log, '')), ''),
        model_berat = nullif(trim(coalesce(p_model_berat, '')), ''),
        reasoning_effort = nullif(trim(coalesce(p_reasoning_effort, '')), ''),
        aktif = coalesce(p_aktif, true),
        updated_by = v_email
    where id = v_id
    returning * into v_baris;

    if not found then
      raise exception 'Entri penyedia AI tidak ditemukan';
    end if;
  end if;

  perform public._rapikan_urutan_penyedia_ai();

  return jsonb_build_object(
    'id', v_baris.id,
    'urutan', v_baris.urutan,
    'peran', v_baris.peran,
    'label', v_baris.label,
    'penyedia', v_baris.penyedia,
    'baseUrl', v_baris.base_url,
    'apiKeyHint', v_baris.api_key_hint,
    'modelLog', v_baris.model_log,
    'modelBerat', v_baris.model_berat,
    'reasoningEffort', v_baris.reasoning_effort,
    'aktif', v_baris.aktif
  );
end;
$$;

revoke all on function public.panel_admin_simpan_penyedia_ai(uuid, text, text, text, text, text, text, text, text, text, boolean) from public, anon;
grant execute on function public.panel_admin_simpan_penyedia_ai(uuid, text, text, text, text, text, text, text, text, text, boolean) to authenticated;

-- 9. RPC admin: jadikan entri sebagai penyedia utama.
create or replace function public.panel_admin_jadikan_utama_penyedia_ai(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(coalesce(auth.jwt()->>'email', '')));
begin
  perform public.wajib_admin();

  if not exists (select 1 from public.admin_penyedia_ai where id = p_id) then
    raise exception 'Entri penyedia AI tidak ditemukan';
  end if;

  update public.admin_penyedia_ai
  set peran = 'cadangan', urutan = urutan + 1, updated_by = v_email
  where peran = 'utama' and id <> p_id;

  update public.admin_penyedia_ai
  set peran = 'utama', urutan = 0, aktif = true, updated_by = v_email
  where id = p_id;

  perform public._rapikan_urutan_penyedia_ai();
end;
$$;

revoke all on function public.panel_admin_jadikan_utama_penyedia_ai(uuid) from public, anon;
grant execute on function public.panel_admin_jadikan_utama_penyedia_ai(uuid) to authenticated;

-- 10. RPC admin: naik/turunkan urutan prioritas cadangan.
create or replace function public.panel_admin_geser_penyedia_ai(p_id uuid, p_arah text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(coalesce(auth.jwt()->>'email', '')));
  v_sekarang public.admin_penyedia_ai%rowtype;
  v_lawan public.admin_penyedia_ai%rowtype;
begin
  perform public.wajib_admin();
  perform public._rapikan_urutan_penyedia_ai();

  select * into v_sekarang from public.admin_penyedia_ai where id = p_id;
  if not found or v_sekarang.peran <> 'cadangan' then
    return;
  end if;

  if p_arah = 'naik' then
    select * into v_lawan
    from public.admin_penyedia_ai
    where peran = 'cadangan' and urutan < v_sekarang.urutan
    order by urutan desc
    limit 1;
  elsif p_arah = 'turun' then
    select * into v_lawan
    from public.admin_penyedia_ai
    where peran = 'cadangan' and urutan > v_sekarang.urutan
    order by urutan asc
    limit 1;
  end if;

  if v_lawan.id is null then
    return;
  end if;

  update public.admin_penyedia_ai set urutan = v_lawan.urutan, updated_by = v_email where id = v_sekarang.id;
  update public.admin_penyedia_ai set urutan = v_sekarang.urutan, updated_by = v_email where id = v_lawan.id;
  perform public._rapikan_urutan_penyedia_ai();
end;
$$;

revoke all on function public.panel_admin_geser_penyedia_ai(uuid, text) from public, anon;
grant execute on function public.panel_admin_geser_penyedia_ai(uuid, text) to authenticated;

-- 11. RPC admin: aktif/nonaktifkan atau hapus entri penyedia AI.
create or replace function public.panel_admin_status_aktif_penyedia_ai(p_id uuid, p_aktif boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(coalesce(auth.jwt()->>'email', '')));
begin
  perform public.wajib_admin();
  update public.admin_penyedia_ai
  set aktif = p_aktif, updated_by = v_email
  where id = p_id;
end;
$$;

revoke all on function public.panel_admin_status_aktif_penyedia_ai(uuid, boolean) from public, anon;
grant execute on function public.panel_admin_status_aktif_penyedia_ai(uuid, boolean) to authenticated;

create or replace function public.panel_admin_hapus_penyedia_ai(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_peran text;
  v_berikutnya uuid;
begin
  perform public.wajib_admin();
  delete from public.admin_penyedia_ai where id = p_id returning peran into v_peran;
  if v_peran = 'utama' then
    select id into v_berikutnya
    from public.admin_penyedia_ai
    order by aktif desc, urutan asc, updated_at asc
    limit 1;
    if v_berikutnya is not null then
      update public.admin_penyedia_ai set peran = 'utama', urutan = 0 where id = v_berikutnya;
    end if;
  end if;
  perform public._rapikan_urutan_penyedia_ai();
end;
$$;

revoke all on function public.panel_admin_hapus_penyedia_ai(uuid) from public, anon;
grant execute on function public.panel_admin_hapus_penyedia_ai(uuid) to authenticated;

-- 12. RPC admin: catat hasil uji koneksi dan ambil ciphertext khusus route uji admin (fallback bila service_role env kosong).
create or replace function public.panel_admin_catat_uji_penyedia_ai(
  p_id uuid,
  p_status text,
  p_galat text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.wajib_admin();
  update public.admin_penyedia_ai
  set status_terakhir = p_status,
      galat_terakhir = nullif(trim(coalesce(p_galat, '')), ''),
      terakhir_diuji_at = now()
  where id = p_id;
end;
$$;

revoke all on function public.panel_admin_catat_uji_penyedia_ai(uuid, text, text) from public, anon;
grant execute on function public.panel_admin_catat_uji_penyedia_ai(uuid, text, text) to authenticated;

create or replace function public.panel_admin_ambil_ciphertext_penyedia_ai(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_baris public.admin_penyedia_ai%rowtype;
begin
  perform public.wajib_admin();
  select * into v_baris from public.admin_penyedia_ai where id = p_id;
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'id', v_baris.id,
    'penyedia', v_baris.penyedia,
    'baseUrl', v_baris.base_url,
    'apiKeyCiphertext', v_baris.api_key_ciphertext,
    'modelLog', v_baris.model_log,
    'modelBerat', v_baris.model_berat,
    'reasoningEffort', v_baris.reasoning_effort
  );
end;
$$;

revoke all on function public.panel_admin_ambil_ciphertext_penyedia_ai(uuid) from public, anon;
grant execute on function public.panel_admin_ambil_ciphertext_penyedia_ai(uuid) to authenticated;
