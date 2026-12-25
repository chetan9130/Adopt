set search_path=adoption,public;

-- Ensure member profile columns exist for pre-filling adoption & foster applications
alter table accounts
  add column if not exists display_name text not null default '',
  add column if not exists phone text not null default '',
  add column if not exists city text not null default '',
  add column if not exists housing text not null default '',
  add column if not exists own_or_rent text not null default '',
  add column if not exists other_pets text not null default '';

-- Database-backed member sessions (token_hash stores SHA-256 of the httpOnly session cookie)
create table if not exists user_sessions (
  id uuid primary key default gen_random_uuid(),
  token_hash text unique not null,
  account_id uuid not null references accounts(id) on delete cascade,
  email text not null,
  display_name text not null default '',
  phone text not null default '',
  city text not null default '',
  user_agent text not null default '',
  ip_address text not null default '',
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days'),
  revoked_at timestamptz
);

create index if not exists idx_user_sessions_account on user_sessions(account_id, revoked_at);
create index if not exists idx_user_sessions_expires on user_sessions(expires_at);

alter table user_sessions enable row level security;
revoke all on user_sessions from adoption_api;

reset search_path;
