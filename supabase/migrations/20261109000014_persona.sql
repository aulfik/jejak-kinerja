-- Persona asisten chat (gaya bicara). Pengguna mengatur miliknya di profiles.persona;
-- admin mengatur bawaan untuk semua pengguna di pengaturan_aplikasi (kunci 'persona_bawaan') lewat SQL.

alter table public.profiles add column persona jsonb;

create table public.pengaturan_aplikasi (
  kunci text primary key,
  nilai jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.pengaturan_aplikasi enable row level security;

-- Semua pengguna masuk boleh membaca; tidak ada policy tulis (hanya service_role/admin).
create policy "pengaturan dibaca pengguna" on public.pengaturan_aplikasi
  for select to authenticated using (true);

revoke all on public.pengaturan_aplikasi from anon;
grant select on public.pengaturan_aplikasi to authenticated;

create trigger pengaturan_aplikasi_updated before update on public.pengaturan_aplikasi
  for each row execute function public.sentuh_updated_at();

insert into public.pengaturan_aplikasi (kunci, nilai) values ('persona_bawaan', '{}'::jsonb);
