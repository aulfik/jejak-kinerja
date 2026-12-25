-- REAUDIT-09: Perketat akses public.mcp_token agar authenticated tidak bisa INSERT langsung atau membaca token_hash.
drop policy if exists "mcp token ditambah sendiri" on public.mcp_token;
revoke select, insert, update on public.mcp_token from public, anon, authenticated;
grant select (
  id,
  user_id,
  nama,
  prefix,
  scope,
  berlaku_sampai,
  terakhir_dipakai_at,
  revoked_at,
  created_at
) on public.mcp_token to authenticated;
grant delete on public.mcp_token to authenticated;
grant all on public.mcp_token to service_role;

-- REAUDIT-10: Batasi pengambilan ciphertext penyedia AI platform khusus service_role.
revoke all on function public.panel_admin_ambil_ciphertext_penyedia_ai(uuid) from public, anon, authenticated;
grant execute on function public.panel_admin_ambil_ciphertext_penyedia_ai(uuid) to service_role;
