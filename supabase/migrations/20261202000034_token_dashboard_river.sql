-- Tahap 3: Pelacakan biaya token, x-river-request-id, tarif model, dan ledger saldo penyedia AI.

-- 1. Perluas public.ai_usage untuk audit request, status panggilan, durasi, dan biaya USD.
alter table public.ai_usage add column if not exists penyedia text;
alter table public.ai_usage add column if not exists konfig_penyedia_id uuid references public.admin_penyedia_ai (id) on delete set null;
alter table public.ai_usage add column if not exists provider_request_id text;
alter table public.ai_usage add column if not exists status_panggilan text not null default 'sukses';
alter table public.ai_usage add column if not exists durasi_ms int;
alter table public.ai_usage add column if not exists biaya_usd numeric(12, 8);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'ai_usage_status_panggilan_check' and conrelid = 'public.ai_usage'::regclass
  ) then
    alter table public.ai_usage
      add constraint ai_usage_status_panggilan_check
      check (status_panggilan in ('sukses', 'gagal_skema', 'macet', 'gagal_api'));
  end if;
end $$;

create index if not exists ai_usage_created_idx on public.ai_usage (created_at desc);
create index if not exists ai_usage_provider_req_idx on public.ai_usage (provider_request_id) where provider_request_id is not null;

-- Izinkan klien authenticated mencatat kolom pelacakan tambahan (saldo tetap dikontrol trigger ai_usage_tagih).
revoke insert on public.ai_usage from anon, authenticated;
grant insert (
  user_id, fitur, model, input_tokens, output_tokens, cache_read_tokens,
  permintaan_id, periode, tagih, penyedia, konfig_penyedia_id,
  provider_request_id, status_panggilan, durasi_ms, biaya_usd
) on public.ai_usage to authenticated;

-- 2. Tabel tarif_model (harga per 1 juta token dalam USD; dikelola admin).
create table if not exists public.tarif_model (
  id uuid primary key default gen_random_uuid(),
  penyedia text not null check (penyedia in ('river', 'anthropic', 'openai', 'openai_kompatibel')),
  model text not null check (char_length(trim(model)) between 1 and 150),
  harga_input_1m numeric(12, 6) not null default 0 check (harga_input_1m >= 0),
  harga_cache_1m numeric(12, 6) not null default 0 check (harga_cache_1m >= 0),
  harga_output_1m numeric(12, 6) not null default 0 check (harga_output_1m >= 0),
  catatan text,
  updated_by text,
  updated_at timestamptz not null default now(),
  unique (penyedia, model)
);

alter table public.tarif_model enable row level security;
revoke all on public.tarif_model from public, anon, authenticated;

create trigger tarif_model_updated before update on public.tarif_model
  for each row execute function public.sentuh_updated_at();

insert into public.tarif_model (penyedia, model, harga_input_1m, harga_cache_1m, harga_output_1m, catatan)
values
  ('river', 'deepseek-ai/DeepSeek-V4.1-Flash', 0.270000, 0.070000, 1.100000, 'Tarif awal; sesuaikan dari console.river.ai -> Billing -> Pricing'),
  ('anthropic', 'claude-haiku-5-5', 1.000000, 0.100000, 5.000000, 'Tarif perkiraan awal Haiku'),
  ('anthropic', 'claude-sonnet-5-5', 3.000000, 0.300000, 15.000000, 'Tarif perkiraan awal Sonnet'),
  ('openai', 'gpt-4.1-mini', 0.400000, 0.100000, 1.600000, 'Tarif perkiraan awal GPT-4.1 mini'),
  ('openai', 'gpt-4.1', 2.000000, 0.500000, 8.000000, 'Tarif perkiraan awal GPT-4.1')
on conflict (penyedia, model) do nothing;

-- 3. Tabel ledger_penyedia (top-up saldo USD, kurs IDR, dan rekonsiliasi River Console).
create table if not exists public.ledger_penyedia (
  id uuid primary key default gen_random_uuid(),
  penyedia text not null default 'river' check (penyedia in ('river', 'anthropic', 'openai', 'openai_kompatibel')),
  jenis text not null check (jenis in ('topup', 'rekonsiliasi', 'impor_csv')),
  jumlah_usd numeric(12, 6) not null,
  kurs_idr numeric(12, 2) check (kurs_idr is null or kurs_idr > 0),
  nominal_idr bigint,
  referensi text,
  catatan text,
  tanggal date not null default current_date,
  created_by text,
  created_at timestamptz not null default now()
);

create index if not exists ledger_penyedia_tgl_idx
  on public.ledger_penyedia (penyedia, tanggal desc, created_at desc);

alter table public.ledger_penyedia enable row level security;
revoke all on public.ledger_penyedia from public, anon, authenticated;

-- 4. Fungsi & trigger perhitungan biaya_usd otomatis dari tarif_model.
create or replace function public.hitung_biaya_ai_usd(
  p_penyedia text,
  p_model text,
  p_input int,
  p_output int,
  p_cache int
)
returns numeric(12, 8)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tarif record;
  v_penyedia text := coalesce(nullif(trim(p_penyedia), ''), case when lower(coalesce(p_model, '')) like 'claude%' then 'anthropic' else 'river' end);
  v_tanpa_cache bigint;
  v_cache bigint := greatest(coalesce(p_cache, 0), 0);
  v_output bigint := greatest(coalesce(p_output, 0), 0);
begin
  if p_model is null or p_model = 'reservasi' or v_penyedia = 'palsu' or (coalesce(p_input, 0) + v_output + v_cache) <= 0 then
    return null;
  end if;

  select harga_input_1m, harga_cache_1m, harga_output_1m
  into v_tarif
  from public.tarif_model
  where model = p_model
    and (penyedia = v_penyedia or (v_penyedia = 'openai_kompatibel' and penyedia in ('openai_kompatibel', 'river', 'openai')))
  order by (penyedia = v_penyedia) desc
  limit 1;

  if not found then
    select harga_input_1m, harga_cache_1m, harga_output_1m
    into v_tarif
    from public.tarif_model
    where model = p_model
    limit 1;
  end if;

  if not found then
    return null;
  end if;

  -- River/OpenAI melaporkan input_tokens sudah termasuk cached_tokens; Anthropic terpisah.
  if v_penyedia = 'anthropic' or lower(p_model) like 'claude%' then
    v_tanpa_cache := greatest(coalesce(p_input, 0), 0);
  else
    v_tanpa_cache := greatest(coalesce(p_input, 0) - v_cache, 0);
  end if;

  return round(
    (
      (v_tanpa_cache::numeric * v_tarif.harga_input_1m) +
      (v_cache::numeric * v_tarif.harga_cache_1m) +
      (v_output::numeric * v_tarif.harga_output_1m)
    ) / 1000000.0,
    8
  );
end;
$$;

revoke all on function public.hitung_biaya_ai_usd(text, text, int, int, int) from public, anon, authenticated;

create or replace function public.ai_usage_isi_biaya()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hitung numeric(12, 8);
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
  if v_hitung is not null then
    new.biaya_usd := v_hitung;
  end if;
  return new;
end;
$$;

revoke all on function public.ai_usage_isi_biaya() from public, anon, authenticated;

drop trigger if exists ai_usage_isi_biaya_trg on public.ai_usage;
create trigger ai_usage_isi_biaya_trg
  before insert on public.ai_usage
  for each row execute function public.ai_usage_isi_biaya();

-- 5. RPC admin: data lengkap dashboard token (/admin/token).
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
    'logTerbaru', v_log_terbaru,
    'tarif', v_tarif,
    'ledger', v_ledger
  );
end;
$$;

revoke all on function public.panel_admin_token_ringkas(int) from public, anon;
grant execute on function public.panel_admin_token_ringkas(int) to authenticated;

-- 6. RPC admin: kelola tarif_model & hitung ulang biaya historis.
create or replace function public.panel_admin_simpan_tarif_model(
  p_penyedia text,
  p_model text,
  p_harga_input_1m numeric,
  p_harga_cache_1m numeric,
  p_harga_output_1m numeric,
  p_catatan text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(coalesce(auth.jwt()->>'email', '')));
  v_baris public.tarif_model%rowtype;
begin
  perform public.wajib_admin();

  insert into public.tarif_model (
    penyedia, model, harga_input_1m, harga_cache_1m, harga_output_1m, catatan, updated_by
  )
  values (
    p_penyedia, trim(p_model), p_harga_input_1m, p_harga_cache_1m, p_harga_output_1m,
    nullif(trim(coalesce(p_catatan, '')), ''), v_email
  )
  on conflict (penyedia, model) do update
    set harga_input_1m = excluded.harga_input_1m,
        harga_cache_1m = excluded.harga_cache_1m,
        harga_output_1m = excluded.harga_output_1m,
        catatan = excluded.catatan,
        updated_by = excluded.updated_by
  returning * into v_baris;

  return jsonb_build_object(
    'id', v_baris.id,
    'penyedia', v_baris.penyedia,
    'model', v_baris.model,
    'hargaInput1m', v_baris.harga_input_1m,
    'hargaCache1m', v_baris.harga_cache_1m,
    'hargaOutput1m', v_baris.harga_output_1m,
    'catatan', v_baris.catatan
  );
end;
$$;

revoke all on function public.panel_admin_simpan_tarif_model(text, text, numeric, numeric, numeric, text) from public, anon;
grant execute on function public.panel_admin_simpan_tarif_model(text, text, numeric, numeric, numeric, text) to authenticated;

create or replace function public.panel_admin_hapus_tarif_model(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.wajib_admin();
  delete from public.tarif_model where id = p_id;
end;
$$;

revoke all on function public.panel_admin_hapus_tarif_model(uuid) from public, anon;
grant execute on function public.panel_admin_hapus_tarif_model(uuid) to authenticated;

create or replace function public.panel_admin_hitung_ulang_biaya_ai()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_terubah int;
begin
  perform public.wajib_admin();
  with upd as (
    update public.ai_usage
    set biaya_usd = public.hitung_biaya_ai_usd(penyedia, model, input_tokens, output_tokens, cache_read_tokens)
    where model <> 'reservasi'
      and biaya_usd is distinct from public.hitung_biaya_ai_usd(penyedia, model, input_tokens, output_tokens, cache_read_tokens)
    returning 1
  )
  select count(*)::int into v_terubah from upd;
  return v_terubah;
end;
$$;

revoke all on function public.panel_admin_hitung_ulang_biaya_ai() from public, anon;
grant execute on function public.panel_admin_hitung_ulang_biaya_ai() to authenticated;

-- 7. RPC admin: kelola ledger_penyedia & ringkas rentang untuk rekonsiliasi CSV.
create or replace function public.panel_admin_tambah_ledger_penyedia(
  p_penyedia text,
  p_jenis text,
  p_jumlah_usd numeric,
  p_kurs_idr numeric default null,
  p_nominal_idr bigint default null,
  p_referensi text default null,
  p_catatan text default null,
  p_tanggal date default current_date
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(coalesce(auth.jwt()->>'email', '')));
  v_baris public.ledger_penyedia%rowtype;
begin
  perform public.wajib_admin();

  insert into public.ledger_penyedia (
    penyedia, jenis, jumlah_usd, kurs_idr, nominal_idr, referensi, catatan, tanggal, created_by
  )
  values (
    p_penyedia, p_jenis, p_jumlah_usd, p_kurs_idr, p_nominal_idr,
    nullif(trim(coalesce(p_referensi, '')), ''),
    nullif(trim(coalesce(p_catatan, '')), ''),
    coalesce(p_tanggal, current_date),
    v_email
  )
  returning * into v_baris;

  return jsonb_build_object('id', v_baris.id);
end;
$$;

revoke all on function public.panel_admin_tambah_ledger_penyedia(text, text, numeric, numeric, bigint, text, text, date) from public, anon;
grant execute on function public.panel_admin_tambah_ledger_penyedia(text, text, numeric, numeric, bigint, text, text, date) to authenticated;

create or replace function public.panel_admin_hapus_ledger_penyedia(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.wajib_admin();
  delete from public.ledger_penyedia where id = p_id;
end;
$$;

revoke all on function public.panel_admin_hapus_ledger_penyedia(uuid) from public, anon;
grant execute on function public.panel_admin_hapus_ledger_penyedia(uuid) to authenticated;

create or replace function public.panel_admin_ringkas_pemakaian_rentang(
  p_penyedia text,
  p_dari date,
  p_sampai date
)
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

  select jsonb_build_object(
    'panggilan', count(*)::int,
    'inputTokens', coalesce(sum(input_tokens), 0)::bigint,
    'outputTokens', coalesce(sum(output_tokens), 0)::bigint,
    'cacheTokens', coalesce(sum(cache_read_tokens), 0)::bigint,
    'biayaUsd', coalesce(sum(biaya_usd), 0)::numeric(12, 6)
  )
  into v_hasil
  from public.ai_usage
  where model <> 'reservasi'
    and coalesce(penyedia, case when lower(model) like 'claude%' then 'anthropic' else 'river' end) = p_penyedia
    and (created_at at time zone 'Asia/Jakarta')::date between p_dari and p_sampai;

  return v_hasil;
end;
$$;

revoke all on function public.panel_admin_ringkas_pemakaian_rentang(text, date, date) from public, anon;
grant execute on function public.panel_admin_ringkas_pemakaian_rentang(text, date, date) to authenticated;
