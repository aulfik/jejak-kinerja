-- Sinkronisasi tarif resmi River AI, pengaturan harga tambahan layanan, dan transparansi rincian kredit user.

-- 1. Perbarui tarif resmi River AI (sesuai https://console.river.ai/api/public/pricing per 2 Des 2026).
insert into public.tarif_model (penyedia, model, harga_input_1m, harga_cache_1m, harga_output_1m, catatan)
values
  ('river', 'deepseek-ai/DeepSeek-V4.1-Flash', 0.120000, 0.002400, 0.480000, 'Tarif resmi console.river.ai/api/public/pricing'),
  ('river', 'deepseek-ai/DeepSeek-V4.1-Flash-1017', 0.120000, 0.002400, 0.480000, 'Tarif resmi console.river.ai/api/public/pricing'),
  ('river', 'zai-org/GLM-5.3-Flash', 0.120000, 0.024000, 0.400000, 'Tarif resmi console.river.ai/api/public/pricing'),
  ('river', 'Qwen/Qwen3.8-27B-FP8', 0.100000, 0.020000, 2.000000, 'Tarif resmi console.river.ai/api/public/pricing'),
  ('river', 'nvidia/NVIDIA-Nemotron-3.5-Super-VL-120B-A12B-NVFP4', 0.150000, 0.020000, 0.450000, 'Tarif resmi console.river.ai/api/public/pricing'),
  ('river', 'GLM-5.3', 1.120000, 0.130000, 3.520000, 'Tarif resmi console.river.ai/api/public/pricing'),
  ('river', 'moonshotai/Kimi-K3.1-Pro', 2.000000, 0.200000, 10.000000, 'Tarif resmi console.river.ai/api/public/pricing'),
  ('river', 'moonshotai/Kimi-K3', 3.000000, 0.300000, 15.000000, 'Tarif resmi console.river.ai/api/public/pricing')
on conflict (penyedia, model) do update
  set harga_input_1m = excluded.harga_input_1m,
      harga_cache_1m = excluded.harga_cache_1m,
      harga_output_1m = excluded.harga_output_1m,
      catatan = excluded.catatan;

-- Hitung ulang biaya_usd riwayat yang memakai DeepSeek-V4.1-Flash dengan tarif resmi terbaru.
update public.ai_usage
set biaya_usd = public.hitung_biaya_ai_usd(penyedia, model, input_tokens, output_tokens, cache_read_tokens)
where model <> 'reservasi';

-- 2. Pengaturan harga tambahan layanan & konversi kredit (non-rahasia, dapat dibaca authenticated untuk transparansi).
insert into public.pengaturan_aplikasi (kunci, nilai)
values (
  'harga_layanan_kredit',
  '{"mode": "tarif_plus_layanan", "kursIdr": 16500, "nilaiPerKreditIdr": 20, "markupPersen": 100, "biayaTetapIdr": 0, "minimalKredit": 1}'::jsonb
)
on conflict (kunci) do nothing;

-- 3. Snapshot rincian perhitungan kredit di public.ai_usage (ditulis otomatis oleh trigger server).
alter table public.ai_usage add column if not exists biaya_dasar_idr numeric(12, 4);
alter table public.ai_usage add column if not exists biaya_layanan_idr numeric(12, 4);
alter table public.ai_usage add column if not exists kredit_tertagih int;

-- 4. Fungsi perhitungan kredit berbasis tarif resmi + harga tambahan layanan (fallback ke kredit_dari_token).
create or replace function public.hitung_kredit_layanan(
  p_model text,
  p_input int,
  p_output int,
  p_cache int,
  p_biaya_usd numeric
)
returns table(kredit int, dasar_idr numeric(12, 4), layanan_idr numeric(12, 4))
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_cfg jsonb;
  v_mode text;
  v_kurs numeric;
  v_nilai_kredit numeric;
  v_markup numeric;
  v_tetap numeric;
  v_min int;
  v_dasar numeric(12, 4);
  v_layanan numeric(12, 4);
begin
  if p_model is null or p_model = 'reservasi' or (coalesce(p_input, 0) + coalesce(p_output, 0) + coalesce(p_cache, 0)) <= 0 then
    return query select 0, null::numeric(12, 4), null::numeric(12, 4);
    return;
  end if;

  select nilai into v_cfg
  from public.pengaturan_aplikasi
  where kunci = 'harga_layanan_kredit';

  v_mode := coalesce(v_cfg->>'mode', 'tarif_plus_layanan');
  v_kurs := greatest(coalesce((v_cfg->>'kursIdr')::numeric, 16500), 1);
  v_nilai_kredit := greatest(coalesce((v_cfg->>'nilaiPerKreditIdr')::numeric, 20), 1);
  v_markup := greatest(coalesce((v_cfg->>'markupPersen')::numeric, 100), 0);
  v_tetap := greatest(coalesce((v_cfg->>'biayaTetapIdr')::numeric, 0), 0);
  v_min := greatest(coalesce((v_cfg->>'minimalKredit')::int, 1), 1);

  if v_mode = 'tarif_plus_layanan' and p_biaya_usd is not null and p_biaya_usd >= 0 then
    v_dasar := round((p_biaya_usd * v_kurs)::numeric, 4);
    v_layanan := round(((v_dasar * v_markup / 100.0) + v_tetap)::numeric, 4);
    return query select
      greatest(v_min, ceil((v_dasar + v_layanan) / v_nilai_kredit)::int),
      v_dasar,
      v_layanan;
    return;
  end if;

  return query select
    public.kredit_dari_token(p_model, coalesce(p_input, 0), coalesce(p_output, 0), coalesce(p_cache, 0)),
    null::numeric(12, 4),
    null::numeric(12, 4);
end;
$$;

revoke all on function public.hitung_kredit_layanan(text, int, int, int, numeric) from public, anon, authenticated;

-- 5. Perbarui trigger BEFORE INSERT dan AFTER INSERT pada ai_usage.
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
  if v_hitung is not null then
    new.biaya_usd := v_hitung;
  end if;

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

  v_kredit := coalesce(
    new.kredit_tertagih,
    public.kredit_dari_token(new.model, new.input_tokens, new.output_tokens, new.cache_read_tokens)
  );
  if v_kredit > 0 then
    insert into public.kredit_mutasi (user_id, jumlah, jenis, fitur, permintaan_id)
    values (new.user_id, -v_kredit, 'pakai', new.fitur, new.permintaan_id);
  end if;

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

-- 6. RPC admin untuk menyimpan pengaturan harga layanan & RPC aman daftar tarif publik untuk halaman /langganan.
create or replace function public.panel_admin_simpan_harga_layanan(p_nilai jsonb)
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
  values ('harga_layanan_kredit', v_nilai)
  on conflict (kunci) do update set nilai = excluded.nilai;
  return v_nilai;
end;
$$;

revoke all on function public.panel_admin_simpan_harga_layanan(jsonb) from public, anon;
grant execute on function public.panel_admin_simpan_harga_layanan(jsonb) to authenticated;

create or replace function public.daftar_tarif_publik()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
  from (
    select
      penyedia,
      model,
      harga_input_1m as "hargaInput1m",
      harga_cache_1m as "hargaCache1m",
      harga_output_1m as "hargaOutput1m"
    from public.tarif_model
    order by (penyedia = 'river') desc, penyedia asc, model asc
  ) t;
$$;

revoke all on function public.daftar_tarif_publik() from public, anon;
grant execute on function public.daftar_tarif_publik() to authenticated;

-- 7. RPC admin: cocokkan dan perbarui biaya_usd dari ekspor resmi River Console (per request_id).
create or replace function public.panel_admin_terapkan_ekspor_river(p_baris jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cocok int := 0;
  v_diperbarui int := 0;
begin
  perform public.wajib_admin();

  with sumber as (
    select
      nullif(trim(x->>'requestId'), '') as request_id,
      (x->>'costUsd')::numeric(12, 8) as cost_usd
    from jsonb_array_elements(coalesce(p_baris, '[]'::jsonb)) as x
    where nullif(trim(x->>'requestId'), '') is not null
      and (x->>'costUsd') is not null
  ),
  cocok as (
    select a.id, s.cost_usd
    from public.ai_usage a
    join sumber s on a.provider_request_id = s.request_id
  ),
  upd as (
    update public.ai_usage a
    set biaya_usd = c.cost_usd
    from cocok c
    where a.id = c.id and a.biaya_usd is distinct from c.cost_usd
    returning 1
  )
  select
    (select count(*)::int from cocok),
    (select count(*)::int from upd)
  into v_cocok, v_diperbarui;

  return jsonb_build_object('cocok', v_cocok, 'diperbarui', v_diperbarui);
end;
$$;

revoke all on function public.panel_admin_terapkan_ekspor_river(jsonb) from public, anon;
grant execute on function public.panel_admin_terapkan_ekspor_river(jsonb) to authenticated;
