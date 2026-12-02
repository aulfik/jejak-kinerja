-- Tahap 4: Tabel token MCP untuk koneksi AI harness eksternal (/api/mcp).

create table if not exists public.mcp_token (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  nama text not null check (char_length(trim(nama)) between 1 and 80),
  token_hash text not null unique,
  prefix text not null check (char_length(prefix) between 8 and 32),
  scope text not null default 'tulis' check (scope in ('baca', 'tulis')),
  berlaku_sampai timestamptz,
  terakhir_dipakai_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists mcp_token_user_idx
  on public.mcp_token (user_id, created_at desc);

alter table public.mcp_token enable row level security;
revoke all on public.mcp_token from public, anon;

-- Token mentah tidak pernah disimpan di DB; hanya token_hash & metadata yang dikelola pemilik akun via RLS.
create policy "mcp token dibaca sendiri"
  on public.mcp_token for select to authenticated
  using (user_id = (select auth.uid()));

create policy "mcp token ditambah sendiri"
  on public.mcp_token for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "mcp token diubah sendiri"
  on public.mcp_token for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "mcp token dihapus sendiri"
  on public.mcp_token for delete to authenticated
  using (user_id = (select auth.uid()));

grant select, insert, update, delete on public.mcp_token to authenticated;
