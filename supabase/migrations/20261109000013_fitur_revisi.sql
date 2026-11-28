-- Pesan perbaikan lewat chat (Rencana SKP, Log Harian, Realisasi) dicatat dengan fitur tersendiri.
-- Fitur revisi tidak dihitung kuota (keputusan 2026-11-09: tanpa batas untuk semua pengguna), karena
-- reservasi_kuota hanya menghitung baris berfitur 'log', 'impor', dan 'realisasi'. Biayanya tetap tercatat.
alter table public.ai_usage drop constraint ai_usage_fitur_check;
alter table public.ai_usage add constraint ai_usage_fitur_check
  check (fitur in ('impor', 'log', 'realisasi', 'revisi_rencana', 'revisi_log', 'revisi_realisasi'));
