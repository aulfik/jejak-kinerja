-- Simpan teks output/indikator SKP spesifik yang dipilih untuk tiap log harian (mis. "Laporan Kegiatan").
alter table public.logs
  add column if not exists indikator_teks text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.logs'::regclass
      and conname = 'logs_indikator_teks_panjang'
  ) then
    alter table public.logs
      add constraint logs_indikator_teks_panjang
      check (indikator_teks is null or char_length(indikator_teks) <= 500);
  end if;
end;
$$;
