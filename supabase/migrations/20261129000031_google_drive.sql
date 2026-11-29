-- Integrasi Google Drive inkremental (OAuth drive.file + token terenkripsi AES-256-GCM + folder utama).

create table if not exists public.drive_tautan (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email_drive text check (email_drive is null or char_length(email_drive) <= 320),
  refresh_token_ciphertext text not null,
  folder_utama_id text check (folder_utama_id is null or char_length(folder_utama_id) <= 128),
  folder_utama_url text check (folder_utama_url is null or char_length(folder_utama_url) <= 500),
  folder_utama_nama text check (folder_utama_nama is null or char_length(folder_utama_nama) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.drive_tautan enable row level security;
revoke all on public.drive_tautan from anon;

create policy "drive tautan dibaca sendiri"
  on public.drive_tautan for select to authenticated
  using (user_id = (select auth.uid()));

create policy "drive tautan ditambah sendiri"
  on public.drive_tautan for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "drive tautan diubah sendiri"
  on public.drive_tautan for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "drive tautan dihapus sendiri"
  on public.drive_tautan for delete to authenticated
  using (user_id = (select auth.uid()));
