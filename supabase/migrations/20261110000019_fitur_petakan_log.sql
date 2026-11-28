-- Pemetaan log "menunggu RHK" ke RHK Rencana SKP baru lewat AI (wizard Mulai SKP tahun baru).
-- Seperti fitur revisi: tidak dihitung kuota (reservasi_kuota hanya menghitung 'log', 'impor', 'realisasi'),
-- biayanya tetap tercatat.
alter table public.ai_usage drop constraint ai_usage_fitur_check;
alter table public.ai_usage add constraint ai_usage_fitur_check
  check (fitur in ('impor', 'log', 'realisasi', 'revisi_rencana', 'revisi_log', 'revisi_realisasi', 'petakan_log'));
