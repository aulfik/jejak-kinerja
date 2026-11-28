-- Fondasi BYOK Kunci API Pribadi (Anthropic & OpenAI) serta fondasi T3 (Bot Telegram & Payment Gateway).

-- 1. Pengaturan Kunci API Pribadi (BYOK)
create table if not exists public.pengguna_kunci_ai (
  user_id uuid primary key references auth.users (id) on delete cascade,
  penyedia text not null default 'bawaan' check (penyedia in ('bawaan', 'anthropic', 'openai')),
  model_anthropic text check (model_anthropic is null or char_length(model_anthropic) <= 80),
  model_openai text check (model_openai is null or char_length(model_openai) <= 80),
  anthropic_ciphertext text,
  anthropic_hint text,
  openai_ciphertext text,
  openai_hint text,
  updated_at timestamptz not null default now()
);

alter table public.pengguna_kunci_ai enable row level security;
revoke all on public.pengguna_kunci_ai from anon;

create policy "kunci ai dibaca sendiri"
  on public.pengguna_kunci_ai for select to authenticated
  using (user_id = (select auth.uid()));

create policy "kunci ai ditambah sendiri"
  on public.pengguna_kunci_ai for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "kunci ai diubah sendiri"
  on public.pengguna_kunci_ai for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "kunci ai dihapus sendiri"
  on public.pengguna_kunci_ai for delete to authenticated
  using (user_id = (select auth.uid()));

-- 2. Tautan Bot Telegram (T3)
create table if not exists public.telegram_tautan (
  user_id uuid primary key references auth.users (id) on delete cascade,
  chat_id bigint not null unique,
  username text,
  nama_tampilan text,
  aktif boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.telegram_tautan enable row level security;
revoke all on public.telegram_tautan from anon;

create policy "telegram tautan dibaca sendiri"
  on public.telegram_tautan for select to authenticated
  using (user_id = (select auth.uid()));

create policy "telegram tautan diubah sendiri"
  on public.telegram_tautan for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "telegram tautan dihapus sendiri"
  on public.telegram_tautan for delete to authenticated
  using (user_id = (select auth.uid()));

create table if not exists public.telegram_kode_tautan (
  kode text primary key check (char_length(kode) between 6 and 24),
  user_id uuid not null references auth.users (id) on delete cascade,
  berlaku_sampai timestamptz not null,
  dipakai_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists telegram_kode_user
  on public.telegram_kode_tautan (user_id, created_at desc);

alter table public.telegram_kode_tautan enable row level security;
revoke all on public.telegram_kode_tautan from anon;

create policy "telegram kode dibaca sendiri"
  on public.telegram_kode_tautan for select to authenticated
  using (user_id = (select auth.uid()));

create policy "telegram kode ditambah sendiri"
  on public.telegram_kode_tautan for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "telegram kode dihapus sendiri"
  on public.telegram_kode_tautan for delete to authenticated
  using (user_id = (select auth.uid()));

-- 3. Tagihan Payment Gateway (T3) — hanya dibaca pemilik; penulisan melalui webhook/admin server
create table if not exists public.tagihan_gateway (
  id uuid primary key default gen_random_uuid(),
  order_id text not null unique,
  user_id uuid not null references auth.users (id) on delete cascade,
  penyedia text not null check (penyedia in ('midtrans', 'xendit', 'tripay')),
  paket text not null,
  kredit int not null check (kredit > 0),
  nominal int not null check (nominal > 0),
  status text not null default 'menunggu' check (status in ('menunggu', 'lunas', 'kedaluwarsa', 'gagal')),
  metode text,
  tautan_bayar text,
  pembayaran_id uuid references public.pembayaran (id) on delete set null,
  kedaluwarsa_at timestamptz,
  dibayar_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists tagihan_gateway_user
  on public.tagihan_gateway (user_id, created_at desc);

alter table public.tagihan_gateway enable row level security;
revoke all on public.tagihan_gateway from anon;

create policy "tagihan gateway dibaca sendiri"
  on public.tagihan_gateway for select to authenticated
  using (user_id = (select auth.uid()));
