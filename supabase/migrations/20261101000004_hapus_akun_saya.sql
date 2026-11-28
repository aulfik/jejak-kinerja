-- Fungsi RPC untuk hak penghapusan akun oleh pengguna sendiri (hak UU PDP).
-- Security definer diperlukan karena tabel auth.users dikelola internal Supabase.
create or replace function public.hapus_akun_saya()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid;
begin
  current_user_id := auth.uid();
  if current_user_id is null then
    raise exception 'Tidak terotentikasi';
  end if;

  -- Menghapus baris pengguna dari auth.users.
  -- Seluruh data pada tabel public (profiles, rencana_skp, rhk, logs, realisasi, chat_messages, ai_usage, langganan)
  -- akan terhapus otomatis karena semua memiliki constraint `on delete cascade`.
  delete from auth.users where id = current_user_id;
end;
$$;

revoke all on function public.hapus_akun_saya() from public;
grant execute on function public.hapus_akun_saya() to authenticated;
