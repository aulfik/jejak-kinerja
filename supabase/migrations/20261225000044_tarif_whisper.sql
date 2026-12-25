-- Tambah tarif model OpenAI Whisper (STT) agar pemakaian transkripsi suara tidak jatuh ke pengali fallback 1.
insert into public.tarif_model (penyedia, model, harga_input_1m, harga_cache_1m, harga_output_1m, catatan)
values (
  'openai',
  'whisper-1',
  6.000000,
  0.000000,
  6.000000,
  'Tarif perkiraan setara OpenAI Whisper STT (~$0.006/menit dipetakan ke token sintetis)'
)
on conflict (penyedia, model) do update
  set harga_input_1m = excluded.harga_input_1m,
      harga_cache_1m = excluded.harga_cache_1m,
      harga_output_1m = excluded.harga_output_1m,
      catatan = excluded.catatan;
