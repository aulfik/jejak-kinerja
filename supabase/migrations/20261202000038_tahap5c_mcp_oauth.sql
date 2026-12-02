-- Tahap 5C: OAuth 2.1 + PKCE + Dynamic Client Registration (RFC 7591) untuk MCP Server

create table if not exists public.mcp_oauth_client (
  client_id text primary key,
  client_name text not null,
  redirect_uris text[] not null,
  grant_types text[] not null default array['authorization_code'],
  token_endpoint_auth_method text not null default 'none',
  created_at timestamptz not null default now()
);

alter table public.mcp_oauth_client enable row level security;
revoke all on public.mcp_oauth_client from public, anon, authenticated;

create table if not exists public.mcp_oauth_code (
  code_hash text primary key,
  client_id text not null references public.mcp_oauth_client (client_id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  redirect_uri text not null,
  scope text not null check (scope in ('baca', 'tulis')),
  code_challenge text not null,
  code_challenge_method text not null default 'S256' check (code_challenge_method = 'S256'),
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_mcp_oauth_code_expires
  on public.mcp_oauth_code (expires_at);

alter table public.mcp_oauth_code enable row level security;
revoke all on public.mcp_oauth_code from public, anon, authenticated;
