-- Catatan umpan balik atasan per RHK per periode beserta status tindak lanjutnya.
alter table public.realisasi
  add column if not exists umpan_balik_atasan text,
  add column if not exists umpan_balik_ditindaklanjuti boolean not null default false;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.realisasi'::regclass
      and conname = 'realisasi_umpan_balik_panjang'
  ) then
    alter table public.realisasi
      add constraint realisasi_umpan_balik_panjang
      check (umpan_balik_atasan is null or char_length(umpan_balik_atasan) <= 2000);
  end if;
end;
$$;
