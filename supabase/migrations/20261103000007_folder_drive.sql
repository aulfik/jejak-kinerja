-- Fase 4 langkah 1: folder Drive.
-- Folder per RHK memakai kolom rhk.link_bukti yang sudah ada; folder utama menjadi cadangan
-- bila log dan RHK tidak punya tautan. Hanya tautan yang disimpan, berkas tidak (P17).
alter table public.profiles
  add column folder_drive_utama text
  check (folder_drive_utama is null or (folder_drive_utama ~ '^https://' and char_length(folder_drive_utama) <= 500));

alter table public.rhk
  add constraint rhk_link_bukti_https
  check (link_bukti is null or (link_bukti ~ '^https://' and char_length(link_bukti) <= 500));
