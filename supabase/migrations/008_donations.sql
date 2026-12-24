set search_path=adoption,public;

create table if not exists donations (
  id uuid primary key default gen_random_uuid(),
  pet uuid references pets(id) on delete set null,
  org uuid references organizations(id) on delete set null,
  person uuid references accounts(id) on delete set null,
  donor_email text not null default '',
  amount_cents int not null check (amount_cents > 0),
  status text not null default 'pledged' check (status in ('pledged','confirmed','cancelled')),
  note text not null default '',
  created timestamptz not null default now()
);

create index if not exists idx_donations_created on donations(created desc);

alter table donations enable row level security;

drop policy if exists donation_add on donations;
create policy donation_add on donations for insert with check (true);

drop policy if exists donation_read on donations;
create policy donation_read on donations for select using (person = actor() or is_moderator());

drop policy if exists donation_admin on donations;
create policy donation_admin on donations for update using (is_moderator());

grant select, insert, update on donations to adoption_api;

reset search_path;
