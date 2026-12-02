-- Tahap 6 Jalur B: Outbound Webhook bertanda tangan HMAC-SHA256 & Cron Pemeliharaan Harian

-- 1. Tabel public.webhook_endpoint (rahasiakan secret_ciphertext dari klien anon/authenticated)
create table if not exists public.webhook_endpoint (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  nama text not null check (char_length(trim(nama)) between 1 and 80),
  url text not null check (char_length(trim(url)) between 8 and 500),
  events text[] not null default array['log.tersimpan', 'realisasi.tersimpan']
    check (
      cardinality(events) >= 1
      and events <@ array['log.tersimpan', 'log.diperbarui', 'realisasi.tersimpan']::text[]
    ),
  secret_ciphertext text not null,
  secret_hint text not null,
  aktif boolean not null default true,
  terakhir_kirim_at timestamptz,
  status_terakhir int,
  galat_terakhir text,
  gagal_beruntun int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists webhook_endpoint_updated on public.webhook_endpoint;
create trigger webhook_endpoint_updated
  before update on public.webhook_endpoint
  for each row execute function public.sentuh_updated_at();

create index if not exists idx_webhook_endpoint_user_aktif
  on public.webhook_endpoint (user_id, aktif);

alter table public.webhook_endpoint enable row level security;
revoke all on public.webhook_endpoint from public, anon, authenticated;
grant select (
  id, user_id, nama, url, events, secret_hint, aktif,
  terakhir_kirim_at, status_terakhir, galat_terakhir, gagal_beruntun,
  created_at, updated_at
) on public.webhook_endpoint to authenticated;

drop policy if exists "webhook endpoint dibaca pemilik" on public.webhook_endpoint;
create policy "webhook endpoint dibaca pemilik"
  on public.webhook_endpoint for select to authenticated
  using (user_id = (select auth.uid()));

-- 2. Tabel public.webhook_delivery
create table if not exists public.webhook_delivery (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint_id uuid not null references public.webhook_endpoint (id) on delete cascade,
  event text not null check (event in ('log.tersimpan', 'log.diperbarui', 'realisasi.tersimpan', 'webhook.uji')),
  delivery_id uuid not null default gen_random_uuid(),
  status_http int,
  berhasil boolean not null default false,
  percobaan int not null default 1,
  durasi_ms int,
  galat text,
  ringkasan text,
  created_at timestamptz not null default now()
);

create index if not exists idx_webhook_delivery_user_created
  on public.webhook_delivery (user_id, created_at desc);

create index if not exists idx_webhook_delivery_created
  on public.webhook_delivery (created_at);

alter table public.webhook_delivery enable row level security;
revoke all on public.webhook_delivery from public, anon, authenticated;
grant select on public.webhook_delivery to authenticated;

drop policy if exists "webhook delivery dibaca pemilik" on public.webhook_delivery;
create policy "webhook delivery dibaca pemilik"
  on public.webhook_delivery for select to authenticated
  using (user_id = (select auth.uid()));

-- 3. Tabel public.cron_riwayat (eksklusif service_role)
create table if not exists public.cron_riwayat (
  id uuid primary key default gen_random_uuid(),
  tugas text not null,
  status text not null check (status in ('sukses', 'sebagian', 'gagal')),
  durasi_ms int,
  ringkasan jsonb not null default '{}'::jsonb,
  galat text,
  created_at timestamptz not null default now()
);

create index if not exists idx_cron_riwayat_created
  on public.cron_riwayat (created_at desc);

alter table public.cron_riwayat enable row level security;
revoke all on public.cron_riwayat from public, anon, authenticated;

-- 4. Fungsi SQL cron_ringkas_saldo_river_lokal() untuk rekonsiliasi saldo harian River
create or replace function public.cron_ringkas_saldo_river_lokal()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_total_ledger numeric(12, 6);
  v_biaya_river numeric(12, 6);
  v_kurs numeric(12, 2);
begin
  select
    coalesce(sum(jumlah_usd), 0),
    coalesce(
      (select kurs_idr from public.ledger_penyedia where penyedia = 'river' and kurs_idr is not null order by tanggal desc, created_at desc limit 1),
      16000
    )
  into v_total_ledger, v_kurs
  from public.ledger_penyedia
  where penyedia = 'river';

  select
    coalesce(sum(biaya_usd) filter (
      where coalesce(
        penyedia,
        case when lower(model) like 'claude%' then 'anthropic' else 'river' end
      ) = 'river'
    ), 0)
  into v_biaya_river
  from public.ai_usage
  where model <> 'reservasi';

  return jsonb_build_object(
    'totalLedgerUsd', v_total_ledger,
    'totalBiayaRiverUsd', v_biaya_river,
    'estimasiSaldoUsd', v_total_ledger - v_biaya_river,
    'kursIdr', v_kurs
  );
end;
$$;

revoke all on function public.cron_ringkas_saldo_river_lokal() from public, anon, authenticated;
grant execute on function public.cron_ringkas_saldo_river_lokal() to service_role;
