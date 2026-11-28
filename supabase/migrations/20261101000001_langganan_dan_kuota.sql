-- Status berbayar per pengguna (admin mengisi manual, pengguna hanya membaca).
create table public.langganan (
  user_id uuid primary key references auth.users (id) on delete cascade,
  berbayar_sampai date,
  catatan text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.langganan enable row level security;

-- Pengguna hanya boleh melihat baris miliknya sendiri.
-- Tidak ada policy insert/update/delete untuk authenticated (hanya service_role/admin).
create policy "langganan dibaca sendiri" on public.langganan
  for select to authenticated using (user_id = auth.uid());

create trigger langganan_updated before update on public.langganan
  for each row execute function public.sentuh_updated_at();

-- Lacak permintaan logis panggilTerstruktur untuk penghitungan kuota akurat.
alter table public.ai_usage add column permintaan_id uuid;

create index ai_usage_permintaan_id on public.ai_usage (permintaan_id);
create index ai_usage_kuota on public.ai_usage (user_id, fitur, created_at);
