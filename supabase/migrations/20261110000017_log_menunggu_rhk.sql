-- Log kegiatan bisa disimpan sebelum Rencana SKP tahunnya ada (mis. awal Januari): status "menunggu RHK".
-- Setelah Rencana SKP tahun itu diimpor, pengguna memilih RHK-nya; tanda ini hilang otomatis.
alter table public.logs add column menunggu_rhk boolean not null default false;

-- Aturan lama: log non-libur wajib punya RHK. Kini boleh kosong bila menunggu RHK.
alter table public.logs drop constraint logs_check;
alter table public.logs add constraint logs_rhk_atau_menunggu
  check (is_holiday or rhk_id is not null or menunggu_rhk);

create index logs_menunggu_rhk on public.logs (user_id, tanggal) where menunggu_rhk;

-- Jaring terakhir: tahun tanggal log harus sama dengan tahun Rencana SKP dari RHK-nya, supaya kegiatan
-- Januari 2027 tidak masuk ke RHK 2026 (atau sebaliknya). Tanda menunggu dibersihkan begitu RHK terisi.
-- Hanya memeriksa baris yang tanggal atau RHK-nya berubah, supaya data lama tetap bisa disunting.
create or replace function public.periksa_tahun_log()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  tahun_rencana int;
begin
  if new.rhk_id is not null
     and (tg_op = 'INSERT' or new.rhk_id is distinct from old.rhk_id or new.tanggal is distinct from old.tanggal) then
    select r.tahun into tahun_rencana
    from public.rhk k
    join public.rencana_skp r on r.id = k.rencana_id
    where k.id = new.rhk_id;
    if tahun_rencana is not null and extract(year from new.tanggal)::int <> tahun_rencana then
      raise exception 'Tanggal % di luar tahun Rencana SKP % untuk RHK ini.', new.tanggal, tahun_rencana
        using errcode = 'check_violation', hint = 'tahun_log';
    end if;
  end if;
  if new.rhk_id is not null or new.is_holiday then
    new.menunggu_rhk := false;
  end if;
  return new;
end;
$$;

create trigger logs_periksa_tahun
  before insert or update on public.logs
  for each row execute function public.periksa_tahun_log();
