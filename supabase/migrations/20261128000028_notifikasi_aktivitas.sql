-- Tahap T4: tabel notifikasi & pengingat aktivitas pengguna dengan RLS ketat.

create table if not exists public.notifikasi (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kunci text,
  jenis text not null check (jenis in ('log_kosong', 'tenggat_tw', 'kredit_menipis', 'usulan_ingatan', 'impor_log', 'sistem')),
  judul text not null check (char_length(judul) between 1 and 160),
  isi text check (isi is null or char_length(isi) <= 400),
  tautan text check (tautan is null or (tautan like '/%' and tautan not like '//%')),
  dibaca_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifikasi_user_created
  on public.notifikasi (user_id, created_at desc);

create index if not exists notifikasi_user_belum_dibaca
  on public.notifikasi (user_id)
  where dibaca_at is null;

create unique index if not exists notifikasi_user_kunci
  on public.notifikasi (user_id, kunci)
  where kunci is not null;

alter table public.notifikasi enable row level security;

revoke all on public.notifikasi from anon;

create policy "notifikasi dibaca sendiri"
  on public.notifikasi for select to authenticated
  using (user_id = (select auth.uid()));

create policy "notifikasi ditambah sendiri"
  on public.notifikasi for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "notifikasi diubah sendiri"
  on public.notifikasi for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "notifikasi dihapus sendiri"
  on public.notifikasi for delete to authenticated
  using (user_id = (select auth.uid()));
