-- Ingatan pengguna (setara USER.md + MEMORY.md di Hermes/OpenClaw), satu baris per butir.
-- jenis 'pengguna': fakta tentang pengguna (mata kuliah, kelas, mahasiswa bimbingan, SK).
-- jenis 'pelajaran': kebiasaan/koreksi (mis. "rapat prodi dicatat di U-5").
-- Hanya pengguna sendiri yang membaca dan menulis; ikut terhapus bersama akun (cascade auth.users).

create table public.ingatan (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  jenis text not null check (jenis in ('pengguna', 'pelajaran')),
  isi text not null check (char_length(isi) between 3 and 300),
  sumber text not null default 'manual' check (sumber in ('manual', 'usulan_ai', 'koreksi')),
  skill text,                               -- null = berlaku untuk semua skill
  aktif boolean not null default true,      -- false = disimpan tetapi tidak dipakai (termasuk usulan yang ditolak)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, isi)
);

create index ingatan_user on public.ingatan (user_id, aktif);

alter table public.ingatan enable row level security;

create policy "ingatan milik sendiri" on public.ingatan
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

revoke all on public.ingatan from anon;

create trigger ingatan_updated before update on public.ingatan
  for each row execute function public.sentuh_updated_at();

-- Pencarian log lama yang mirip untuk Catat (setara pencarian riwayat sesi Hermes).
create index logs_teks on public.logs
  using gin (to_tsvector('simple', nama_aktivitas || ' ' || deskripsi));
