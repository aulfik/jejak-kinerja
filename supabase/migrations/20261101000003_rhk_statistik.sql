-- View agregat statistik per RHK dengan RLS security_invoker
create or replace view public.rhk_statistik
with (security_invoker = true) as
select
  r.id as rhk_id,
  r.user_id,
  count(l.id) filter (where not l.is_holiday and l.tanggal <= (now() at time zone 'Asia/Jakarta')::date) as total_logs,
  coalesce(sum(l.kuantitas) filter (where not l.is_holiday and l.tanggal <= (now() at time zone 'Asia/Jakarta')::date), 0)::numeric as total_output,
  count(l.id) filter (where not l.is_holiday and l.tanggal > (now() at time zone 'Asia/Jakarta')::date) as terjadwal,
  count(l.id) filter (where not l.is_holiday and l.tanggal <= (now() at time zone 'Asia/Jakarta')::date and extract(quarter from l.tanggal) = 1) as tw1,
  count(l.id) filter (where not l.is_holiday and l.tanggal <= (now() at time zone 'Asia/Jakarta')::date and extract(quarter from l.tanggal) = 2) as tw2,
  count(l.id) filter (where not l.is_holiday and l.tanggal <= (now() at time zone 'Asia/Jakarta')::date and extract(quarter from l.tanggal) = 3) as tw3,
  count(l.id) filter (where not l.is_holiday and l.tanggal <= (now() at time zone 'Asia/Jakarta')::date and extract(quarter from l.tanggal) = 4) as tw4
from public.rhk r
left join public.logs l on l.rhk_id = r.id
group by r.id, r.user_id;

grant select on public.rhk_statistik to authenticated;
