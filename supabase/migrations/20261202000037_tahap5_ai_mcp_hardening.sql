-- Tahap 5A & 5B: Pengerasan Layanan AI & MCP
-- 1. Tabel mcp_audit_log (audit pemanggilan tool MCP per pengguna)
-- 2. Idempotency key pada public.logs
-- 3. Pelacakan saluran pada public.ai_usage + pembaruan RPC panel_admin_token_ringkas
-- 4. Dukungan BYOK openai_kompatibel pada public.pengguna_kunci_ai

-- 1. Tabel audit aktivitas MCP
create table if not exists public.mcp_audit_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  token_id uuid references public.mcp_token (id) on delete set null,
  token_nama text,
  tool text not null,
  status text not null check (status in ('sukses', 'galat', 'ditolak_scope', 'duplikat')),
  durasi_ms int,
  ringkasan text,
  created_at timestamptz not null default now()
);

create index if not exists idx_mcp_audit_user_created
  on public.mcp_audit_log (user_id, created_at desc);

create index if not exists idx_mcp_audit_token_created
  on public.mcp_audit_log (token_id, created_at desc);

alter table public.mcp_audit_log enable row level security;
revoke all on public.mcp_audit_log from public, anon, authenticated;
grant select on public.mcp_audit_log to authenticated;

drop policy if exists "audit mcp dibaca pemilik" on public.mcp_audit_log;
create policy "audit mcp dibaca pemilik"
  on public.mcp_audit_log for select to authenticated
  using (user_id = (select auth.uid()));

-- 2. Idempotency pada public.logs
alter table public.logs
  add column if not exists idempotency_key text;

create unique index if not exists idx_logs_user_idempotency
  on public.logs (user_id, idempotency_key)
  where idempotency_key is not null;

-- 3. Saluran pemanggilan AI pada public.ai_usage
alter table public.ai_usage
  add column if not exists saluran text not null default 'web';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.ai_usage'::regclass
      and conname = 'ai_usage_saluran_check'
  ) then
    alter table public.ai_usage
      add constraint ai_usage_saluran_check
      check (saluran in ('web', 'telegram', 'mcp', 'ekstensi', 'skrip'));
  end if;
end;
$$;

create index if not exists idx_ai_usage_saluran_created
  on public.ai_usage (saluran, created_at desc);

-- 4. Perluasan public.pengguna_kunci_ai untuk penyedia openai_kompatibel (Base URL kustom)
do $$
declare
  v_con text;
begin
  for v_con in
    select conname
    from pg_constraint
    where conrelid = 'public.pengguna_kunci_ai'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%penyedia%'
  loop
    execute format('alter table public.pengguna_kunci_ai drop constraint %I', v_con);
  end loop;

  alter table public.pengguna_kunci_ai
    add constraint pengguna_kunci_ai_penyedia_check
    check (penyedia in ('bawaan', 'anthropic', 'openai', 'openai_kompatibel'));
end;
$$;

alter table public.pengguna_kunci_ai
  add column if not exists kustom_base_url text check (kustom_base_url is null or char_length(kustom_base_url) <= 300),
  add column if not exists kustom_ciphertext text,
  add column if not exists kustom_hint text,
  add column if not exists model_kustom text check (model_kustom is null or char_length(model_kustom) <= 120);

-- 5. Perbarui RPC panel_admin_token_ringkas dengan agregasi perSaluran dan kolom saluran pada logTerbaru
create or replace function public.panel_admin_token_ringkas(p_hari int default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_hari int := least(greatest(coalesce(p_hari, 30), 7), 90);
  v_awal_hari timestamptz := (date_trunc('day', now() at time zone 'Asia/Jakarta') - ((v_hari - 1) || ' days')::interval) at time zone 'Asia/Jakarta';
  v_awal_7h timestamptz := (date_trunc('day', now() at time zone 'Asia/Jakarta') - interval '6 days') at time zone 'Asia/Jakarta';
  v_awal_30h timestamptz := (date_trunc('day', now() at time zone 'Asia/Jakarta') - interval '29 days') at time zone 'Asia/Jakarta';
  v_total_topup numeric(12, 6);
  v_total_penyesuaian numeric(12, 6);
  v_total_ledger numeric(12, 6);
  v_biaya_river numeric(12, 6);
  v_sisa_river numeric(12, 6);
  v_rata_7h numeric(12, 6);
  v_rata_30h numeric(12, 6);
  v_kurs numeric(12, 2);
  v_ringkas jsonb;
  v_tren jsonb;
  v_per_fitur jsonb;
  v_per_konfig jsonb;
  v_per_saluran jsonb;
  v_log_terbaru jsonb;
  v_tarif jsonb;
  v_ledger jsonb;
begin
  perform public.wajib_admin();

  select
    coalesce(sum(jumlah_usd) filter (where jenis = 'topup'), 0),
    coalesce(sum(jumlah_usd) filter (where jenis <> 'topup'), 0),
    coalesce(sum(jumlah_usd), 0),
    coalesce(
      (select kurs_idr from public.ledger_penyedia where penyedia = 'river' and kurs_idr is not null order by tanggal desc, created_at desc limit 1),
      16000
    )
  into v_total_topup, v_total_penyesuaian, v_total_ledger, v_kurs
  from public.ledger_penyedia
  where penyedia = 'river';

  select
    coalesce(sum(biaya_usd) filter (where coalesce(penyedia, case when lower(model) like 'claude%' then 'anthropic' else 'river' end) = 'river'), 0),
    coalesce(sum(biaya_usd) filter (where created_at >= v_awal_7h and coalesce(penyedia, case when lower(model) like 'claude%' then 'anthropic' else 'river' end) = 'river'), 0) / 7.0,
    coalesce(sum(biaya_usd) filter (where created_at >= v_awal_30h and coalesce(penyedia, case when lower(model) like 'claude%' then 'anthropic' else 'river' end) = 'river'), 0) / 30.0
  into v_biaya_river, v_rata_7h, v_rata_30h
  from public.ai_usage
  where model <> 'reservasi';

  v_sisa_river := v_total_ledger - v_biaya_river;

  with mutasi_per_permintaan as (
    select permintaan_id, sum(-jumlah)::bigint as kredit
    from public.kredit_mutasi
    where jenis = 'pakai' and permintaan_id is not null
    group by permintaan_id
  ),
  agg as (
    select
      count(*)::int as total_panggilan,
      count(*) filter (where status_panggilan = 'sukses' and tagih = true)::int as panggilan_sukses,
      count(*) filter (where status_panggilan <> 'sukses' or tagih = false)::int as panggilan_overhead,
      coalesce(sum(
        case
          when coalesce(penyedia, '') = 'anthropic' or lower(model) like 'claude%' then input_tokens
          else greatest(input_tokens - cache_read_tokens, 0)
        end
      ), 0)::bigint as input_baru,
      coalesce(sum(cache_read_tokens), 0)::bigint as cache_read,
      coalesce(sum(output_tokens), 0)::bigint as output_tokens,
      coalesce(sum(biaya_usd) filter (where status_panggilan = 'sukses' and tagih = true), 0)::numeric(12, 6) as biaya_sukses_usd,
      coalesce(sum(biaya_usd) filter (where status_panggilan <> 'sukses' or tagih = false), 0)::numeric(12, 6) as biaya_terbuang_usd,
      coalesce(sum(biaya_usd), 0)::numeric(12, 6) as total_biaya_usd
    from public.ai_usage
    where model <> 'reservasi' and created_at >= v_awal_hari
  ),
  kredit_terjual as (
    select
      coalesce(sum(nominal), 0)::bigint as total_rp,
      coalesce(sum(kredit), 0)::bigint as total_kredit
    from public.pembayaran
  ),
  kredit_terpakai as (
    select coalesce(sum(-jumlah), 0)::bigint as kredit_terpakai
    from public.kredit_mutasi
    where jenis = 'pakai' and created_at >= v_awal_hari
  )
  select jsonb_build_object(
    'hari', v_hari,
    'totalPanggilan', agg.total_panggilan,
    'panggilanSukses', agg.panggilan_sukses,
    'panggilanOverhead', agg.panggilan_overhead,
    'inputBaru', agg.input_baru,
    'cacheRead', agg.cache_read,
    'outputTokens', agg.output_tokens,
    'cacheHitPersen', case when (agg.input_baru + agg.cache_read) > 0 then round((agg.cache_read::numeric * 100.0) / (agg.input_baru + agg.cache_read), 1) else 0 end,
    'biayaSuksesUsd', agg.biaya_sukses_usd,
    'biayaTerbuangUsd', agg.biaya_terbuang_usd,
    'totalBiayaUsd', agg.total_biaya_usd,
    'kreditTerpakai', kredit_terpakai.kredit_terpakai,
    'hargaRataPerKreditIdr', case when kredit_terjual.total_kredit > 0 then round(kredit_terjual.total_rp::numeric / kredit_terjual.total_kredit, 2) else 20 end
  )
  into v_ringkas
  from agg, kredit_terjual, kredit_terpakai;

  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
  into v_tren
  from (
    select
      to_char((created_at at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD') as tanggal,
      count(*)::int as panggilan,
      count(*) filter (where status_panggilan = 'sukses' and tagih = true)::int as sukses,
      count(*) filter (where status_panggilan <> 'sukses' or tagih = false)::int as overhead,
      coalesce(sum(
        case
          when coalesce(penyedia, '') = 'anthropic' or lower(model) like 'claude%' then input_tokens
          else greatest(input_tokens - cache_read_tokens, 0)
        end
      ), 0)::bigint as "inputBaru",
      coalesce(sum(cache_read_tokens), 0)::bigint as "cacheRead",
      coalesce(sum(output_tokens), 0)::bigint as "outputTokens",
      coalesce(sum(biaya_usd), 0)::numeric(12, 6) as "biayaUsd",
      coalesce(sum(biaya_usd) filter (where status_panggilan <> 'sukses' or tagih = false), 0)::numeric(12, 6) as "biayaTerbuangUsd"
    from public.ai_usage
    where model <> 'reservasi' and created_at >= v_awal_hari
    group by 1
    order by 1 asc
  ) t;

  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
  into v_per_fitur
  from (
    with km as (
      select permintaan_id, fitur, sum(-jumlah)::bigint as kredit
      from public.kredit_mutasi
      where jenis = 'pakai' and permintaan_id is not null and created_at >= v_awal_hari
      group by permintaan_id, fitur
    )
    select
      a.fitur,
      a.model,
      coalesce(a.penyedia, case when lower(a.model) like 'claude%' then 'anthropic' else 'river' end) as penyedia,
      count(*)::int as panggilan,
      count(*) filter (where a.status_panggilan = 'sukses' and a.tagih = true)::int as sukses,
      count(*) filter (where a.status_panggilan <> 'sukses' or a.tagih = false)::int as overhead,
      coalesce(sum(
        case
          when coalesce(a.penyedia, '') = 'anthropic' or lower(a.model) like 'claude%' then a.input_tokens
          else greatest(a.input_tokens - a.cache_read_tokens, 0)
        end
      ), 0)::bigint as "inputBaru",
      coalesce(sum(a.cache_read_tokens), 0)::bigint as "cacheRead",
      coalesce(sum(a.output_tokens), 0)::bigint as "outputTokens",
      coalesce(sum(a.biaya_usd), 0)::numeric(12, 6) as "biayaUsd",
      coalesce(sum(case when a.tagih then km.kredit else 0 end), 0)::bigint as "kreditTertagih"
    from public.ai_usage a
    left join km on km.permintaan_id = a.permintaan_id and km.fitur = a.fitur
    where a.model <> 'reservasi' and a.created_at >= v_awal_hari
    group by 1, 2, 3
    order by "biayaUsd" desc, panggilan desc
  ) t;

  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
  into v_per_konfig
  from (
    select
      coalesce(p.label, coalesce(a.penyedia, 'bawaan env')) as label,
      coalesce(p.peran, 'env') as peran,
      coalesce(a.penyedia, case when lower(a.model) like 'claude%' then 'anthropic' else 'river' end) as penyedia,
      count(*)::int as panggilan,
      count(*) filter (where a.status_panggilan = 'sukses')::int as sukses,
      count(*) filter (where a.status_panggilan <> 'sukses')::int as gagal,
      coalesce(round(avg(a.durasi_ms)), 0)::int as "rataDurasiMs",
      coalesce(sum(a.biaya_usd), 0)::numeric(12, 6) as "biayaUsd"
    from public.ai_usage a
    left join public.admin_penyedia_ai p on p.id = a.konfig_penyedia_id
    where a.model <> 'reservasi' and a.created_at >= v_awal_hari
    group by 1, 2, 3
    order by panggilan desc
  ) t;

  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
  into v_per_saluran
  from (
    select
      coalesce(a.saluran, 'web') as saluran,
      count(*)::int as panggilan,
      count(*) filter (where a.status_panggilan = 'sukses')::int as sukses,
      count(*) filter (where a.status_panggilan <> 'sukses')::int as gagal,
      coalesce(sum(
        case
          when coalesce(a.penyedia, '') = 'anthropic' or lower(a.model) like 'claude%' then a.input_tokens
          else greatest(a.input_tokens - a.cache_read_tokens, 0)
        end
      ), 0)::bigint as "inputBaru",
      coalesce(sum(a.cache_read_tokens), 0)::bigint as "cacheRead",
      coalesce(sum(a.output_tokens), 0)::bigint as "outputTokens",
      coalesce(sum(a.biaya_usd), 0)::numeric(12, 6) as "biayaUsd"
    from public.ai_usage a
    where a.model <> 'reservasi' and a.created_at >= v_awal_hari
    group by 1
    order by panggilan desc, "biayaUsd" desc
  ) t;

  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
  into v_log_terbaru
  from (
    with km as (
      select permintaan_id, fitur, sum(-jumlah)::bigint as kredit
      from public.kredit_mutasi
      where jenis = 'pakai' and permintaan_id is not null
      group by permintaan_id, fitur
    )
    select
      a.id,
      a.created_at as "createdAt",
      a.fitur,
      coalesce(a.saluran, 'web') as saluran,
      a.model,
      coalesce(a.penyedia, case when lower(a.model) like 'claude%' then 'anthropic' else 'river' end) as penyedia,
      p.label as "konfigLabel",
      a.provider_request_id as "providerRequestId",
      a.input_tokens as "inputTokens",
      a.cache_read_tokens as "cacheReadTokens",
      a.output_tokens as "outputTokens",
      a.biaya_usd as "biayaUsd",
      case when a.tagih then coalesce(km.kredit, 0) else 0 end::int as "kreditTertagih",
      a.durasi_ms as "durasiMs",
      a.status_panggilan as "statusPanggilan",
      a.tagih
    from public.ai_usage a
    left join public.admin_penyedia_ai p on p.id = a.konfig_penyedia_id
    left join km on km.permintaan_id = a.permintaan_id and km.fitur = a.fitur
    where a.model <> 'reservasi'
    order by a.created_at desc
    limit 60
  ) t;

  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
  into v_tarif
  from (
    select
      id,
      penyedia,
      model,
      harga_input_1m as "hargaInput1m",
      harga_cache_1m as "hargaCache1m",
      harga_output_1m as "hargaOutput1m",
      catatan,
      updated_by as "updatedBy",
      updated_at as "updatedAt"
    from public.tarif_model
    order by penyedia asc, model asc
  ) t;

  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
  into v_ledger
  from (
    select
      id,
      penyedia,
      jenis,
      jumlah_usd as "jumlahUsd",
      kurs_idr as "kursIdr",
      nominal_idr as "nominalIdr",
      referensi,
      catatan,
      tanggal,
      created_by as "createdBy",
      created_at as "createdAt"
    from public.ledger_penyedia
    order by tanggal desc, created_at desc
    limit 50
  ) t;

  return jsonb_build_object(
    'saldoRiver', jsonb_build_object(
      'totalTopupUsd', v_total_topup,
      'totalPenyesuaianUsd', v_total_penyesuaian,
      'totalLedgerUsd', v_total_ledger,
      'totalBiayaRiverUsd', v_biaya_river,
      'sisaSaldoUsd', v_sisa_river,
      'rataHarian7Usd', v_rata_7h,
      'rataHarian30Usd', v_rata_30h,
      'runwayHari', case when v_rata_7h > 0 and v_sisa_river > 0 then floor(v_sisa_river / v_rata_7h)::int else null end,
      'kursIdr', v_kurs
    ),
    'ringkasan', v_ringkas,
    'trenHarian', v_tren,
    'perFitur', v_per_fitur,
    'perKonfig', v_per_konfig,
    'perSaluran', v_per_saluran,
    'logTerbaru', v_log_terbaru,
    'tarif', v_tarif,
    'ledger', v_ledger
  );
end;
$$;

revoke all on function public.panel_admin_token_ringkas(int) from public, anon;
grant execute on function public.panel_admin_token_ringkas(int) to authenticated;
