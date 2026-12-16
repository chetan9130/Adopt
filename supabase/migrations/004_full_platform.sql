set search_path=adoption,public;

-- 1. Accounts & profiles
alter table accounts
  add column if not exists role text not null default 'user' check (role in ('user','moderator','admin')),
  add column if not exists display_name text not null default '',
  add column if not exists phone text not null default '',
  add column if not exists city text not null default '',
  add column if not exists bio text not null default '',
  add column if not exists suspended boolean not null default false,
  add column if not exists email_alerts boolean not null default true,
  add column if not exists created timestamptz not null default now();

update accounts set role = 'admin' where admin = true and role <> 'admin';

create or replace function is_admin() returns boolean
language sql stable security definer set search_path=adoption,pg_temp as $$
  select exists(
    select 1 from accounts
    where id = actor() and (admin or role = 'admin') and not suspended
  )
$$;

create or replace function is_moderator() returns boolean
language sql stable security definer set search_path=adoption,pg_temp as $$
  select exists(
    select 1 from accounts
    where id = actor() and (admin or role in ('admin','moderator')) and not suspended
  )
$$;

create or replace function is_active() returns boolean
language sql stable security definer set search_path=adoption,pg_temp as $$
  select exists(
    select 1 from accounts where id = actor() and not suspended
  )
$$;

-- 2. Organizations, staff permissions, and invites
alter table organizations
  drop constraint if exists organizations_status_check;
alter table organizations
  add constraint organizations_status_check
  check (status in ('pending','approved','changes_requested','declined','suspended'));

alter table organizations
  add column if not exists review_notes text not null default '',
  add column if not exists city text not null default '',
  add column if not exists website text not null default '',
  add column if not exists created timestamptz not null default now();

alter table staff
  add column if not exists role text not null default 'staff' check (role in ('manager','staff')),
  add column if not exists can_manage_pets boolean not null default true,
  add column if not exists can_manage_apps boolean not null default true,
  add column if not exists can_manage_team boolean not null default false,
  add column if not exists created timestamptz not null default now();

create table if not exists organization_invites (
  id uuid primary key default gen_random_uuid(),
  org uuid not null references organizations(id) on delete cascade,
  email text not null,
  role text not null default 'staff' check (role in ('manager','staff')),
  can_manage_pets boolean not null default true,
  can_manage_apps boolean not null default true,
  can_manage_team boolean not null default false,
  token uuid unique not null default gen_random_uuid(),
  status text not null default 'pending' check (status in ('pending','accepted','revoked')),
  invited_by uuid not null references accounts(id),
  created timestamptz not null default now()
);

create or replace function can_manage_org_team(o uuid) returns boolean
language sql stable security definer set search_path=adoption,pg_temp as $$
  select exists(select 1 from organizations where id = o and owner = actor())
    or exists(select 1 from staff where org = o and person = actor() and (role = 'manager' or can_manage_team))
$$;

-- 3. Pets & pet media
alter table pets
  drop constraint if exists pets_status_check;
alter table pets
  add constraint pets_status_check
  check (status in ('draft','pending','changes_requested','available','hold','adopted','declined','suspended','archived'));

alter table pets
  add column if not exists featured boolean not null default false,
  add column if not exists review_notes text not null default '',
  add column if not exists updated timestamptz not null default now();

create table if not exists pet_media (
  id uuid primary key default gen_random_uuid(),
  pet uuid not null references pets(id) on delete cascade,
  url text not null,
  position int not null default 0,
  caption text not null default '',
  created timestamptz not null default now()
);

-- 4. Application events, meetings, and adoption records
create table if not exists application_events (
  id uuid primary key default gen_random_uuid(),
  application uuid not null references applications(id) on delete cascade,
  actor_id uuid references accounts(id),
  event text not null,
  note text not null default '',
  created timestamptz not null default now()
);

create table if not exists meetings (
  id uuid primary key default gen_random_uuid(),
  application uuid not null references applications(id) on delete cascade,
  proposed_by uuid references accounts(id),
  scheduled_for timestamptz not null,
  details text not null default '',
  status text not null default 'proposed' check (status in ('proposed','confirmed','rescheduled','cancelled')),
  created timestamptz not null default now()
);

create table if not exists adoption_records (
  id uuid primary key default gen_random_uuid(),
  pet uuid unique not null references pets(id),
  application uuid unique not null references applications(id),
  adopter uuid not null references accounts(id),
  caregiver uuid not null references accounts(id),
  agreement text,
  completed_by uuid not null references accounts(id),
  completed_at timestamptz not null default now()
);

-- 5. Reports & moderation decisions
alter table reports
  add column if not exists status text not null default 'open' check (status in ('open','resolved','dismissed')),
  add column if not exists notes text not null default '',
  add column if not exists decision_reason text not null default '',
  add column if not exists resolved_by uuid references accounts(id),
  add column if not exists resolved_at timestamptz,
  add column if not exists created timestamptz not null default now();

update reports set status = 'resolved' where resolved = true and status = 'open';

create table if not exists moderation_decisions (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('pet','organization','report','story','account')),
  target_id uuid not null,
  actor_id uuid not null references accounts(id),
  decision text not null,
  reason text not null default '',
  created timestamptz not null default now()
);

-- 6. Outbox email jobs (retry & status tracking)
alter table outbox
  add column if not exists status text not null default 'queued' check (status in ('queued','sent','failed')),
  add column if not exists attempts int not null default 0,
  add column if not exists last_error text not null default '',
  add column if not exists created timestamptz not null default now(),
  add column if not exists updated timestamptz not null default now();

update outbox set status = 'sent' where sent is not null and status <> 'sent';

create or replace function enqueue() returns trigger
language plpgsql security definer set search_path=adoption,pg_temp as $$
begin
  insert into outbox(id, recipient, event, link, sent, status)
  select new.id, email, new.event, new.link, null, 'queued'
  from accounts
  where id = new.person and email_alerts = true and not suspended;
  return new;
end
$$;

-- 7. Stories, newsletter, site settings, audit logs
alter table stories
  add column if not exists submitted_by uuid references accounts(id),
  add column if not exists status text not null default 'published' check (status in ('pending','published','rejected')),
  add column if not exists created timestamptz not null default now();

alter table newsletter
  add column if not exists unsubscribed_at timestamptz,
  add column if not exists token uuid unique not null default gen_random_uuid();

create table if not exists site_settings (
  key text primary key,
  value text not null default '',
  updated_by uuid references accounts(id),
  updated_at timestamptz not null default now()
);

insert into site_settings(key, value) values
  ('site_name', 'Adopt Don’t Shop'),
  ('shop_url', ''),
  ('support_email', 'support@adoptdontshop.example'),
  ('urgent_banner_enabled', 'true')
on conflict (key) do nothing;

alter table audit
  add column if not exists target_type text not null default '',
  add column if not exists details text not null default '';

-- 8. Indexes for public search, application queues, notifications, and audit
create index if not exists idx_pets_public on pets(status, species, created desc);
create index if not exists idx_pets_featured on pets(featured) where featured = true;
create index if not exists idx_pet_media_pet on pet_media(pet, position);
create index if not exists idx_applications_pet_status on applications(pet, status);
create index if not exists idx_app_events_app on application_events(application, created);
create index if not exists idx_meetings_app on meetings(application, created desc);
create index if not exists idx_notifications_person on notifications(person, seen, created desc);
create index if not exists idx_outbox_status on outbox(status, created);
create index if not exists idx_audit_created on audit(created desc);
create index if not exists idx_moderation_target on moderation_decisions(target_type, target_id, created desc);

-- 9. Row-level security for new tables and expanded permissions
do $$declare t text;begin
  foreach t in array array['organization_invites','pet_media','application_events','meetings','adoption_records','moderation_decisions','site_settings'] loop
    execute format('alter table %I enable row level security', t);
  end loop;
end$$;

-- Update existing policies for moderator visibility where appropriate
drop policy if exists account_self on accounts;
create policy account_self on accounts for select using (id = actor() or is_moderator());

drop policy if exists org_read on organizations;
create policy org_read on organizations for select using (status = 'approved' or member(id) or is_moderator());

drop policy if exists org_update on organizations;
create policy org_update on organizations for update using (owner = actor() or is_moderator());

drop policy if exists team_read on staff;
create policy team_read on staff for select using (member(org) or is_moderator());

drop policy if exists team_edit on staff;
create policy team_edit on staff for all using (can_manage_org_team(org) or is_admin()) with check (can_manage_org_team(org) or is_admin());

drop policy if exists pet_read on pets;
create policy pet_read on pets for select using (status in ('available','hold','adopted') or owner = actor() or (org is not null and member(org)) or is_moderator());

drop policy if exists pet_edit on pets;
create policy pet_edit on pets for update using (owner = actor() or (org is not null and member(org)) or is_moderator());

drop policy if exists app_read on applications;
create policy app_read on applications for select using (person = actor() or manages(pet) or is_moderator());

drop policy if exists report_admin on reports;
create policy report_admin on reports for all using (is_moderator());

drop policy if exists audit_read on audit;
create policy audit_read on audit for select using (is_moderator());

drop policy if exists story_public on stories;
create policy story_public on stories for select using ((published and status = 'published' and (consent_at is not null or demo)) or submitted_by = actor() or is_moderator());
create policy story_submit on stories for insert with check (submitted_by = actor() and status = 'pending' and published = false);
create policy story_admin on stories for update using (is_moderator());
create policy story_delete on stories for delete using (is_admin());

create policy invite_read on organization_invites for select using (can_manage_org_team(org) or is_moderator());
create policy invite_manage on organization_invites for all using (can_manage_org_team(org) or is_admin()) with check (can_manage_org_team(org) or is_admin());

create policy pet_media_read on pet_media for select using (exists(select 1 from pets where id = pet and (status in ('available','hold','adopted') or manages(id) or is_moderator())));
create policy pet_media_write on pet_media for all using (manages(pet) or is_moderator()) with check (manages(pet) or is_moderator());

create policy app_events_read on application_events for select using (exists(select 1 from applications a where a.id = application and (a.person = actor() or manages(a.pet) or is_moderator())));
create policy app_events_add on application_events for insert with check (actor_id = actor());

create policy meetings_read on meetings for select using (exists(select 1 from applications a where a.id = application and (a.person = actor() or manages(a.pet) or is_moderator())));
create policy meetings_write on meetings for all using (exists(select 1 from applications a where a.id = application and (a.person = actor() or manages(a.pet)))) with check (exists(select 1 from applications a where a.id = application and (a.person = actor() or manages(a.pet))));

create policy adoption_records_read on adoption_records for select using (adopter = actor() or caregiver = actor() or manages(pet) or is_moderator());
create policy adoption_records_add on adoption_records for insert with check (manages(pet) or is_admin());

create policy moderation_read on moderation_decisions for select using (is_moderator());
create policy moderation_add on moderation_decisions for insert with check (is_moderator() and actor_id = actor());

create policy settings_public on site_settings for select using (true);
create policy settings_admin on site_settings for all using (is_admin()) with check (is_admin());

create policy newsletter_admin on newsletter for select using (is_moderator());
create policy newsletter_unsub on newsletter for update using (true);

grant select,insert,update,delete on all tables in schema adoption to adoption_api;
revoke all on outbox from adoption_api;
revoke insert,update,delete on accounts from adoption_api;

-- Ensure moderator demo account exists when demo accounts are seeded
insert into accounts(id, email, admin, role, display_name)
select '00000000-0000-4000-8000-000000000005', 'moderator@example.test', false, 'moderator', 'Demo Moderator'
where exists (select 1 from accounts where id = '00000000-0000-4000-8000-000000000004')
on conflict (id) do nothing;

-- Sync existing demo photos into pet_media if empty
insert into pet_media(pet, url, position)
select p.id, u.url, u.ord - 1
from pets p
cross join lateral unnest(p.photos) with ordinality as u(url, ord)
where not exists (select 1 from pet_media pm where pm.pet = p.id);

reset search_path;
