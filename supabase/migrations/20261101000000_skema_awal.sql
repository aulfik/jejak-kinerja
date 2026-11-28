-- Skema awal Jejak Kinerja.
-- Setiap baris milik satu pengguna (user_id = auth.uid()); RLS memastikan pengguna hanya melihat datanya.

create extension if not exists pgcrypto;

-- Profil pegawai (satu per akun). Diisi dari Rencana SKP yang diimpor.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nama text,
  nip text,
  jabatan text,
  unit_kerja text,
  instansi text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Rencana SKP yang disetujui atasan. Bagian yang jarang dipakai (kop, penilai, perilaku, lampiran)
-- disimpan utuh di kolom jsonb `dokumen`.
create table public.rencana_skp (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tahun int not null,
  versi int not null default 1,
  status text not null default 'aktif' check (status in ('aktif', 'arsip')),
  periode_evaluasi text check (periode_evaluasi in ('bulanan', 'triwulanan')),
  dokumen jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Hanya satu Rencana SKP aktif per pengguna per tahun.
create unique index rencana_skp_satu_aktif
  on public.rencana_skp (user_id, tahun) where status = 'aktif';

create table public.rhk (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  rencana_id uuid not null references public.rencana_skp (id) on delete cascade,
  urutan int not null,
  code text not null,                       -- U-1, T-2
  jenis text not null check (jenis in ('Utama', 'Tambahan')),
  title text not null,                      -- teks persis dokumen
  short_title text not null,                -- <= 60 karakter, dipakai saat memilih RHK
  penugasan_dari text[] not null default '{}',
  indikator jsonb not null default '[]'::jsonb,              -- daftar teks asli per butir
  indikator_terstruktur jsonb not null default '[]'::jsonb,  -- lihat model data
  target_deskripsi text,
  default_satuan text,
  link_bukti text,                          -- folder Drive milik pengguna (opsional)
  sementara boolean not null default false, -- penugasan baru yang belum masuk Rencana SKP resmi
  created_at timestamptz not null default now(),
  unique (rencana_id, code)
);

create table public.logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  rhk_id uuid references public.rhk (id) on delete set null,
  tanggal date not null,
  nama_aktivitas text not null,
  deskripsi text not null check (char_length(deskripsi) >= 10),
  kuantitas numeric,
  satuan text,
  link_bukti text,
  dokumen_pendukung text[] not null default '{}',  -- hanya nama bukti, file tidak disimpan
  is_holiday boolean not null default false,
  sumber_chat_id uuid,                              -- pesan chat asal draf (jejak)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (is_holiday or rhk_id is not null)
);

create index logs_user_tanggal on public.logs (user_id, tanggal);
create index logs_rhk on public.logs (rhk_id);

-- Satu narasi per RHK per periode.
create table public.realisasi (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  rhk_id uuid not null references public.rhk (id) on delete cascade,
  periode text not null check (periode in ('TW1', 'TW2', 'TW3', 'TW4', 'Tahunan')),
  tahun int not null,
  teks text not null default '',
  updated_at timestamptz not null default now(),
  unique (rhk_id, periode, tahun)
);

-- Riwayat chat pencatatan log. `draf` menyimpan keluaran terstruktur AI untuk pesan asisten.
create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  draf jsonb,
  created_at timestamptz not null default now()
);

create index chat_messages_user_waktu on public.chat_messages (user_id, created_at);

-- Pemakaian AI per panggilan: dasar batas gratis bulanan dan pengukuran biaya.
create table public.ai_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  fitur text not null check (fitur in ('impor', 'log', 'realisasi')),
  model text not null,
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  cache_read_tokens int not null default 0,
  created_at timestamptz not null default now()
);

create index ai_usage_user_waktu on public.ai_usage (user_id, created_at);

-- RLS: pemilik saja.
alter table public.profiles enable row level security;
alter table public.rencana_skp enable row level security;
alter table public.rhk enable row level security;
alter table public.logs enable row level security;
alter table public.realisasi enable row level security;
alter table public.chat_messages enable row level security;
alter table public.ai_usage enable row level security;

create policy "profil milik sendiri" on public.profiles
  for all to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "rencana milik sendiri" on public.rencana_skp
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "rhk milik sendiri" on public.rhk
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "log milik sendiri" on public.logs
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "realisasi milik sendiri" on public.realisasi
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "chat milik sendiri" on public.chat_messages
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Pemakaian AI: pemilik boleh membaca dan menambah, tidak boleh mengubah atau menghapus,
-- sehingga batas gratis bulanan tidak bisa diakali dengan menghapus catatan.
create policy "pemakaian dibaca sendiri" on public.ai_usage
  for select to authenticated using (user_id = auth.uid());
create policy "pemakaian ditambah sendiri" on public.ai_usage
  for insert to authenticated with check (user_id = auth.uid());

-- Profil kosong dibuat otomatis saat akun baru terdaftar.
create function public.buat_profil_baru() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

create trigger saat_pengguna_baru
  after insert on auth.users
  for each row execute function public.buat_profil_baru();

-- updated_at otomatis.
create function public.sentuh_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_updated before update on public.profiles
  for each row execute function public.sentuh_updated_at();
create trigger logs_updated before update on public.logs
  for each row execute function public.sentuh_updated_at();
create trigger realisasi_updated before update on public.realisasi
  for each row execute function public.sentuh_updated_at();
