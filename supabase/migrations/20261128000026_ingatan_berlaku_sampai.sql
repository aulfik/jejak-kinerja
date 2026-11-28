-- Masa berlaku opsional pada ingatan (mis. fakta semester agar gugur otomatis setelah tanggal tertentu).
alter table public.ingatan add column if not exists berlaku_sampai date;
