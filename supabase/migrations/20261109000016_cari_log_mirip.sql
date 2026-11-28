-- Cari log lama milik pengguna yang mirip dengan cerita baru (full-text 'simple', memakai indeks logs_teks).
-- security invoker: RLS logs tetap berlaku.
create or replace function public.cari_log_mirip(p_kata text[], p_sebelum date, p_batas int default 8)
returns table (id uuid, tanggal date, rhk_id uuid, nama_aktivitas text, kuantitas numeric, satuan text,
               dokumen_pendukung text[], skor real)
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (
    select to_tsquery('simple', string_agg(quote_literal(k) || ':*', ' | ')) as tsq
    from unnest(p_kata) as k
    where k ~ '^[[:alnum:]-]{3,40}$'
  )
  select l.id, l.tanggal, l.rhk_id, l.nama_aktivitas, l.kuantitas, l.satuan, l.dokumen_pendukung,
         ts_rank(to_tsvector('simple', l.nama_aktivitas || ' ' || l.deskripsi), q.tsq) as skor
  from public.logs l, q
  where q.tsq is not null
    and l.tanggal < p_sebelum
    and not l.is_holiday
    and to_tsvector('simple', l.nama_aktivitas || ' ' || l.deskripsi) @@ q.tsq
  order by skor desc, l.tanggal desc
  limit least(greatest(p_batas, 1), 20);
$$;

revoke all on function public.cari_log_mirip from public, anon;
grant execute on function public.cari_log_mirip to authenticated;
