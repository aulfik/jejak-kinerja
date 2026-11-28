-- Fase 4 langkah 2: daftar libur nasional dan cuti bersama, bersama untuk semua pengguna.
-- Diisi admin lewat satu migrasi per tahun dari SKB 3 Menteri. Tidak membuat log apa pun;
-- cuti pribadi tetap dicatat sebagai log libur (logs.is_holiday).
create table public.hari_libur (
  tanggal date primary key,
  nama text not null,
  jenis text not null check (jenis in ('nasional', 'cuti_bersama'))
);

alter table public.hari_libur enable row level security;

create policy "hari libur dibaca pengguna masuk" on public.hari_libur
  for select to authenticated using (true);

-- Tulis hanya lewat migrasi/admin.
revoke insert, update, delete, truncate on public.hari_libur from anon, authenticated;
revoke select on public.hari_libur from anon;
