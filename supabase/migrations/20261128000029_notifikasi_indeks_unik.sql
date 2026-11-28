-- Ganti partial unique index menjadi unique index standar supaya ON CONFLICT (user_id, kunci) PostgREST bekerja (NULL tetap diizinkan ganda di PostgreSQL).

drop index if exists public.notifikasi_user_kunci;

create unique index if not exists notifikasi_user_kunci
  on public.notifikasi (user_id, kunci);
