-- Putaran realisasi gratis hanya berlaku untuk periode yang sama dan dalam masa tertentu.
alter table public.ai_usage add column periode text;

-- created_at diisi server (dipakai untuk masa berlaku putaran dan kuota bulanan), jadi pengguna
-- hanya boleh mengisi kolom pemakaian. Baris tetap disisipkan lewat klien pengguna dengan RLS.
revoke insert on public.ai_usage from anon, authenticated;
grant insert (user_id, fitur, model, input_tokens, output_tokens, cache_read_tokens, permintaan_id, periode)
  on public.ai_usage to authenticated;
