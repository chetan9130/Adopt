set search_path=adoption,public;

-- Fix 1: Track pre-archive status and whether a moderator archived the listing
alter table pets
  add column if not exists archived_from text,
  add column if not exists archived_by_moderator boolean not null default false;

-- Fix 4: Allow organization managers (can_manage_org_team) to update organization profile
drop policy if exists org_update on organizations;
create policy org_update on organizations for update
  using (owner = actor() or can_manage_org_team(id) or is_moderator());

-- Fix 5: Automatic retry backoff and distinct 'skipped' status in email outbox
alter table outbox
  add column if not exists next_attempt timestamptz not null default now();

alter table outbox
  drop constraint if exists outbox_status_check;
alter table outbox
  add constraint outbox_status_check
  check (status in ('queued','sent','failed','skipped'));

-- Fix 7: Allow declined applicants to re-apply if the listing is still available
drop index if exists active_application;
create unique index active_application on applications(pet, person)
  where status not in ('withdrawn','closed','declined');

-- Fix 9d: Shared database-backed rate limits for multi-instance hosted deployments
create table if not exists rate_limits (
  id bigserial primary key,
  bucket text not null,
  created timestamptz not null default now()
);
create index if not exists idx_rate_limits_bucket_created on rate_limits(bucket, created desc);
alter table rate_limits enable row level security;
revoke all on rate_limits from adoption_api;

reset search_path;
