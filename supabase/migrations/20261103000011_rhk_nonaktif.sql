-- Fase 4 langkah 3: RHK yang ditandai dosen tidak aktif pada triwulan tertentu, beserta alasannya.
-- Pohon menampilkannya abu-abu (bukan kekurangan); realisasi memakai alasan ini sebagai fakta dari dosen.
create table public.rhk_nonaktif (
  rhk_id uuid not null references public.rhk (id) on delete cascade,
  periode text not null check (periode in ('TW1', 'TW2', 'TW3', 'TW4')),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  alasan text not null check (char_length(alasan) between 3 and 300),
  created_at timestamptz not null default now(),
  primary key (rhk_id, periode)
);

alter table public.rhk_nonaktif enable row level security;

create policy "rhk nonaktif milik sendiri" on public.rhk_nonaktif
  for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.rhk r where r.id = rhk_id and r.user_id = auth.uid())
  );

revoke all on public.rhk_nonaktif from anon;
