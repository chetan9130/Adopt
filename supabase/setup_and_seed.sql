-- AdoptDontShop.com complete schema, RLS, storage, website seed data, and admin accounts
-- Run this once in Supabase SQL Editor for project dupjyaikcnujqlcgrukw

-- ============================================================
-- supabase/migrations/001_platform.sql
-- ============================================================
create role adoption_api nologin;
grant adoption_api to current_user;
create schema adoption;
grant usage on schema adoption to adoption_api;
set search_path=adoption,public;
create function actor() returns uuid language sql stable as $$ select nullif(current_setting('adoption.actor',true),'')::uuid $$;
create table accounts(id uuid primary key,email text not null,admin boolean not null default false);
create function is_admin() returns boolean language sql stable security definer set search_path=adoption,pg_temp as $$select exists(select from accounts where id=actor() and admin)$$;
create table organizations(id uuid primary key default gen_random_uuid(),owner uuid not null references accounts,name text not null,description text default '',status text default 'pending' check(status in ('pending','approved','declined')),verification text);
create table staff(org uuid references organizations,person uuid references accounts,primary key(org,person));
create function member(o uuid) returns boolean language sql stable security definer set search_path=adoption,pg_temp as $$ select exists(select from organizations where id=o and owner=actor()) or exists(select from staff where org=o and person=actor()) $$;
create table pets(id uuid primary key default gen_random_uuid(),owner uuid not null references accounts,org uuid references organizations,name text not null,species text not null,breed text not null,city text not null,postal text not null,lat double precision,lon double precision,months int check(months>=0),sex text,size text,compat text[] default '{}',needs boolean default false,health text,story text,photos text[] not null,status text not null default 'draft' check(status in ('draft','pending','available','hold','adopted','declined')),deadline timestamptz,demo boolean default false,created timestamptz default now());
create function manages(p uuid) returns boolean language sql stable security definer set search_path=adoption,pg_temp as $$select exists(select from pets where id=p and ((org is null and owner=actor()) or member(org)))$$;
create table applications(id uuid primary key default gen_random_uuid(),pet uuid not null references pets,person uuid not null references accounts,message text not null,status text default 'submitted',meeting timestamptz,details text,reply text,agreement text,created timestamptz default now());
create unique index active_application on applications(pet,person) where status not in ('withdrawn','closed');
create unique index chosen_application on applications(pet) where status in ('accepted','completed');
create table favorites(person uuid references accounts,pet uuid references pets,primary key(person,pet));
create table searches(id uuid primary key default gen_random_uuid(),person uuid references accounts,filters jsonb not null,enabled boolean default true,token uuid unique default gen_random_uuid());
create table notifications(id uuid primary key default gen_random_uuid(),person uuid references accounts,event text not null,link text not null,seen boolean default false,created timestamptz default now(),delivery_key text unique);
create table outbox(id uuid primary key references notifications,recipient text not null,event text not null,link text not null,sent timestamptz);
create table reports(id uuid primary key default gen_random_uuid(),pet uuid references pets,person uuid references accounts,reason text not null,resolved boolean default false);
create table audit(id uuid primary key default gen_random_uuid(),actor_id uuid,action text,record uuid,created timestamptz default now());
create table newsletter(email text primary key,created timestamptz default now());
create function enqueue() returns trigger language plpgsql security definer set search_path=adoption,pg_temp as $$begin insert into outbox select new.id,email,new.event,new.link,null from accounts where id=new.person; return new;end$$;
create trigger enqueue after insert on notifications for each row execute function enqueue();
do $$declare t text;begin foreach t in array array['accounts','organizations','staff','pets','applications','favorites','searches','notifications','reports','audit','newsletter','outbox'] loop execute format('alter table %I enable row level security',t);end loop;end$$;
create policy account_self on accounts for select using(id=actor() or is_admin());
create policy org_read on organizations for select using(status='approved' or member(id) or is_admin());
create policy org_add on organizations for insert with check(owner=actor() and status='pending');
create policy org_update on organizations for update using(owner=actor() or is_admin());
create policy team_read on staff for select using(member(org) or is_admin());
create policy team_edit on staff for all using(exists(select from organizations where id=org and owner=actor())) with check(exists(select from organizations where id=org and owner=actor()));
create policy pet_read on pets for select using(status in ('available','hold','adopted') or manages(id) or is_admin());
create policy pet_add on pets for insert with check(owner=actor() and (org is null or member(org)) and status in ('draft','pending'));
create policy pet_edit on pets for update using(manages(id) or is_admin());
create policy app_read on applications for select using(person=actor() or manages(pet) or is_admin());
create policy app_add on applications for insert with check(person=actor() and not manages(pet) and exists(select from pets where id=pet and status='available'));
create policy app_edit on applications for update using(person=actor() or manages(pet));
create policy fav on favorites for all using(person=actor()) with check(person=actor());
create policy search_self on searches for all using(person=actor()) with check(person=actor());
create policy notice_self on notifications for select using(person=actor());
create policy notice_update on notifications for update using(person=actor());
create policy report_add on reports for insert with check(person=actor());
create policy report_admin on reports for all using(is_admin());
create policy audit_read on audit for select using(is_admin());
create policy audit_add on audit for insert with check(actor_id=actor());
create policy subscribe on newsletter for insert with check(true);
grant select,insert,update,delete on all tables in schema adoption to adoption_api;
revoke all on outbox from adoption_api;
revoke insert,update,delete on accounts from adoption_api;
reset search_path;

-- ============================================================
-- supabase/migrations/002_storage.sql
-- ============================================================
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values
('pet-photos','pet-photos',true,5242880,array['image/jpeg','image/png','image/webp']),
('adoption-private','adoption-private',false,5242880,array['application/pdf','image/jpeg','image/png'])
on conflict(id) do nothing;
create policy adoption_upload on storage.objects for insert to authenticated with check(bucket_id in ('pet-photos','adoption-private') and (storage.foldername(name))[1]=auth.uid()::text);
create policy own_documents on storage.objects for select to authenticated using(bucket_id='adoption-private' and (storage.foldername(name))[1]=auth.uid()::text);

-- ============================================================
-- supabase/migrations/003_catalog.sql
-- ============================================================
set search_path=adoption,public;
create table stories(id uuid primary key default gen_random_uuid(),names text not null,quote text not null,photo text not null,consent_at timestamptz,published boolean not null default false,demo boolean not null default false);
alter table stories enable row level security;
create policy story_public on stories for select using(published and (consent_at is not null or demo));
create table places(country text not null,city text not null,postal text not null,lat double precision not null,lon double precision not null,primary key(country,postal));
alter table places enable row level security;
create policy places_public on places for select using(true);
grant select on stories,places to adoption_api;
create or replace function manages(p uuid) returns boolean language sql stable security definer set search_path=adoption,pg_temp as $$select exists(select from pets where id=p and ((org is null and owner=actor()) or member(org)))$$;
reset search_path;

-- ============================================================
-- supabase/migrations/004_full_platform.sql
-- ============================================================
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

-- ============================================================
-- supabase/migrations/005_signoff_fixes.sql
-- ============================================================
set search_path=adoption,public;

-- Separate discovery (saved-search) alerts from transactional application/meeting emails
-- while preserving existing users' email_alerts preference.
alter table accounts
  add column if not exists search_alerts boolean not null default true;

update accounts set search_alerts = email_alerts;

create or replace function enqueue() returns trigger
language plpgsql security definer set search_path=adoption,pg_temp as $$
begin
  insert into outbox(id, recipient, event, link, sent, status)
  select new.id, email, new.event, new.link, null, 'queued'
  from accounts
  where id = new.person
    and not suspended
    and (
      case
        when coalesce(new.delivery_key, '') like 'match:%' then search_alerts = true
        else email_alerts = true
      end
    );
  return new;
end
$$;

reset search_path;

-- ============================================================
-- supabase/migrations/006_review_fixes.sql
-- ============================================================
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

-- ============================================================
-- supabase/migrations/007_adoption_workflow_sync.sql
-- ============================================================
set search_path=adoption,public;

-- Structured adopter screening details and workflow update timestamp for Admin Panel sync
alter table applications
  add column if not exists applicant_details jsonb not null default '{}'::jsonb,
  add column if not exists updated timestamptz not null default now();

create index if not exists idx_applications_status_updated
  on applications(status, updated desc);

-- Allow moderators/admins to execute support workflow updates on applications (audited)
drop policy if exists app_edit on applications;
create policy app_edit on applications for update
  using (person = actor() or manages(pet) or is_moderator());

reset search_path;

-- ============================================================
-- supabase/migrations/008_donations.sql
-- ============================================================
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

-- ============================================================
-- supabase/migrations/009_community.sql
-- ============================================================
-- Messaging, digital agreements, fostering, volunteering, articles, contact inbox and
-- follow-ups. Additive only: no existing column, constraint or row is removed, and the
-- file can be run again safely.
set search_path=adoption,public;

alter table pets
  add column if not exists vaccinated boolean,
  add column if not exists sterilized boolean,
  add column if not exists house_trained boolean,
  add column if not exists mixed boolean,
  add column if not exists weight_kg numeric(6,2),
  add column if not exists energy text not null default '',
  add column if not exists rehome_reason text not null default '',
  add column if not exists requirements text not null default '',
  add column if not exists fee_cents int not null default 0;

alter table accounts
  add column if not exists postal text not null default '',
  add column if not exists housing text not null default '',
  add column if not exists own_or_rent text not null default '',
  add column if not exists other_pets text not null default '',
  add column if not exists experience text not null default '';

-- Private conversations between one enquirer and a pet's caregivers
create table if not exists conversations (
  id uuid primary key default gen_random_uuid(),
  pet uuid not null references pets(id),
  person uuid not null references accounts(id),
  blocked_by uuid references accounts(id),
  created timestamptz not null default now(),
  updated timestamptz not null default now(),
  unique(pet, person)
);
create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  conversation uuid not null references conversations(id) on delete cascade,
  sender uuid not null references accounts(id),
  body text not null check (length(body) between 1 and 2000),
  created timestamptz not null default now()
);
create table if not exists conversation_reads (
  conversation uuid not null references conversations(id) on delete cascade,
  person uuid not null references accounts(id),
  read_at timestamptz not null default now(),
  primary key(conversation, person)
);

-- One agreement per accepted application. Both parties accept before handover.
create table if not exists agreements (
  application uuid primary key references applications(id) on delete cascade,
  version text not null,
  body text not null,
  adopter_name text,
  adopter_accepted_at timestamptz,
  caregiver uuid references accounts(id),
  caregiver_name text,
  caregiver_accepted_at timestamptz,
  created timestamptz not null default now()
);

-- A foster placement keeps the pet on hold. It never records an adoption.
create table if not exists foster_placements (
  application uuid primary key references applications(id) on delete cascade,
  pet uuid not null references pets(id),
  person uuid not null references accounts(id),
  started timestamptz not null default now(),
  ended timestamptz
);
create unique index if not exists active_foster on foster_placements(pet) where ended is null;

create table if not exists followups (
  id uuid primary key default gen_random_uuid(),
  application uuid not null references applications(id) on delete cascade,
  person uuid not null references accounts(id),
  due timestamptz not null,
  note text not null default '',
  submitted timestamptz
);

create table if not exists volunteer_opportunities (
  id uuid primary key default gen_random_uuid(),
  org uuid not null references organizations(id) on delete cascade,
  title text not null,
  description text not null,
  city text not null default '',
  skills text not null default '',
  open boolean not null default true,
  created timestamptz not null default now()
);
create table if not exists volunteer_applications (
  id uuid primary key default gen_random_uuid(),
  opportunity uuid not null references volunteer_opportunities(id) on delete cascade,
  person uuid not null references accounts(id),
  message text not null,
  availability text not null default '',
  status text not null default 'submitted' check (status in ('submitted','approved','declined','withdrawn')),
  created timestamptz not null default now(),
  unique(opportunity, person)
);

create table if not exists articles (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null,
  excerpt text not null default '',
  body text not null,
  category text not null default 'Pet care',
  photo text not null default '',
  published boolean not null default false,
  publish_at timestamptz not null default now(),
  demo boolean not null default false,
  author uuid references accounts(id),
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);

create table if not exists contact_messages (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'contact' check (kind in ('contact','abuse')),
  name text not null,
  email text not null,
  message text not null,
  handled boolean not null default false,
  created timestamptz not null default now()
);

create index if not exists idx_messages_conversation on messages(conversation, created);
create index if not exists idx_conversations_person on conversations(person);
create index if not exists idx_followups_due on followups(due) where submitted is null;
create index if not exists idx_volunteer_org on volunteer_opportunities(org);
create index if not exists idx_articles_public on articles(publish_at desc) where published;

do $$declare t text;begin
  foreach t in array array['conversations','messages','conversation_reads','agreements','foster_placements','followups','volunteer_opportunities','volunteer_applications','articles','contact_messages'] loop
    execute format('alter table %I enable row level security', t);
    execute format('grant select,insert,update on %I to adoption_api', t);
  end loop;
end$$;

-- Same rule as the application code: organization listings need the applications permission.
create or replace function handles(p uuid) returns boolean
language sql stable security definer set search_path=adoption,pg_temp as $$
  select exists(select 1 from pets where id = p and (
    (org is null and owner = actor())
    or exists(select 1 from organizations o where o.id = org and o.owner = actor())
    or exists(select 1 from staff s where s.org = pets.org and s.person = actor() and (s.role = 'manager' or s.can_manage_apps))
  ))
$$;
create or replace function converses(c uuid) returns boolean
language sql stable security definer set search_path=adoption,pg_temp as $$
  select exists(select 1 from conversations where id = c and (person = actor() or handles(pet)))
$$;
create or replace function app_party(a uuid) returns boolean
language sql stable security definer set search_path=adoption,pg_temp as $$
  select exists(select 1 from applications where id = a and (person = actor() or handles(pet)))
$$;

drop policy if exists conversation_read on conversations;
create policy conversation_read on conversations for select using (person = actor() or handles(pet));
drop policy if exists conversation_add on conversations;
create policy conversation_add on conversations for insert with check (person = actor() and not manages(pet));
drop policy if exists conversation_edit on conversations;
create policy conversation_edit on conversations for update using (person = actor() or handles(pet));
drop policy if exists message_read on messages;
create policy message_read on messages for select using (converses(conversation));
drop policy if exists message_add on messages;
create policy message_add on messages for insert with check (sender = actor() and converses(conversation));
drop policy if exists reads_self on conversation_reads;
create policy reads_self on conversation_reads for all using (person = actor()) with check (person = actor() and converses(conversation));

drop policy if exists agreement_read on agreements;
create policy agreement_read on agreements for select using (app_party(application) or is_moderator());
drop policy if exists agreement_add on agreements;
create policy agreement_add on agreements for insert with check (app_party(application));
drop policy if exists agreement_edit on agreements;
create policy agreement_edit on agreements for update using (app_party(application));

drop policy if exists foster_read on foster_placements;
create policy foster_read on foster_placements for select using (person = actor() or handles(pet) or is_moderator());
drop policy if exists foster_add on foster_placements;
create policy foster_add on foster_placements for insert with check (handles(pet));
drop policy if exists foster_edit on foster_placements;
create policy foster_edit on foster_placements for update using (handles(pet));

drop policy if exists followup_read on followups;
create policy followup_read on followups for select using (app_party(application) or is_moderator());
drop policy if exists followup_add on followups;
create policy followup_add on followups for insert with check (app_party(application));
drop policy if exists followup_edit on followups;
create policy followup_edit on followups for update using (person = actor());

drop policy if exists opportunity_read on volunteer_opportunities;
create policy opportunity_read on volunteer_opportunities for select using (
  (open and exists(select 1 from organizations o where o.id = org and o.status = 'approved')) or member(org) or is_moderator()
  or exists(select 1 from volunteer_applications v where v.opportunity = volunteer_opportunities.id and v.person = actor()));
drop policy if exists opportunity_add on volunteer_opportunities;
create policy opportunity_add on volunteer_opportunities for insert with check (can_manage_org_team(org));
drop policy if exists opportunity_edit on volunteer_opportunities;
create policy opportunity_edit on volunteer_opportunities for update using (can_manage_org_team(org));
create or replace function opportunity_org(o uuid) returns uuid
language sql stable security definer set search_path=adoption,pg_temp as $$
  select org from volunteer_opportunities where id = o
$$;
drop policy if exists volunteer_read on volunteer_applications;
create policy volunteer_read on volunteer_applications for select using (person = actor() or can_manage_org_team(opportunity_org(opportunity)));
drop policy if exists volunteer_add on volunteer_applications;
create policy volunteer_add on volunteer_applications for insert with check (person = actor() and status = 'submitted');
drop policy if exists volunteer_edit on volunteer_applications;
create policy volunteer_edit on volunteer_applications for update using (person = actor() or can_manage_org_team(opportunity_org(opportunity)));

drop policy if exists article_read on articles;
create policy article_read on articles for select using ((published and publish_at <= now()) or is_moderator());
drop policy if exists article_add on articles;
create policy article_add on articles for insert with check (is_moderator());
drop policy if exists article_edit on articles;
create policy article_edit on articles for update using (is_moderator());

drop policy if exists contact_add on contact_messages;
create policy contact_add on contact_messages for insert with check (not handled);
drop policy if exists contact_read on contact_messages;
create policy contact_read on contact_messages for select using (is_moderator());
drop policy if exists contact_edit on contact_messages;
create policy contact_edit on contact_messages for update using (is_moderator());

reset search_path;

-- ============================================================
-- supabase/seed.sql
-- ============================================================
set search_path=adoption,public;
insert into accounts values ('00000000-0000-4000-8000-000000000001','adopter@example.test',false),('00000000-0000-4000-8000-000000000002','owner@example.test',false),('00000000-0000-4000-8000-000000000003','shelter@example.test',false),('00000000-0000-4000-8000-000000000004','admin@example.test',true);
insert into organizations(id,owner,name,description,status) values('00000000-0000-4000-9000-000000000001','00000000-0000-4000-8000-000000000003','Second Chance Rescue','A foster-based demo rescue dedicated to finding lasting homes.','approved');
insert into pets(id,owner,org,name,species,breed,city,postal,lat,lon,months,sex,size,photos,compat,health,story,status,demo,deadline,created) values
('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000003','00000000-0000-4000-9000-000000000001','Buddy','Dog','Labrador Mix','Austin, TX','78701',30.267,-97.743,24,'Male','Large',array['/media/buddy.webp'],array['Children'],'Vaccinated and examined by a veterinarian.','Buddy loves sunny walks and making new friends. Their caregiver can tell you more about daily routines and the home they would thrive in.','available',true,now()+interval '14 days',now()+interval '0 seconds'),
('10000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003','00000000-0000-4000-9000-000000000001','Luna','Cat','Domestic Shorthair','Chicago, IL','60601',41.88,-87.63,12,'Female','Small',array['/media/luna.webp'],array['Children'],'Vaccinated and examined by a veterinarian.','Luna loves watching birds from the windowsill. Their caregiver can tell you more about daily routines and the home they would thrive in.','available',true,null,now()+interval '1 seconds'),
('10000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000003','00000000-0000-4000-9000-000000000001','Milo','Dog','Border Collie Mix','Denver, CO','80202',39.74,-104.99,8,'Male','Medium',array['/media/milo.webp'],array['Children'],'Vaccinated and examined by a veterinarian.','Milo loves fetch and learning new games. Their caregiver can tell you more about daily routines and the home they would thrive in.','available',true,null,now()+interval '2 seconds'),
('10000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000003','00000000-0000-4000-9000-000000000001','Oliver','Cat','Domestic Shorthair','Orlando, FL','32801',28.54,-81.38,36,'Male','Small',array['/media/oliver.webp'],array['Children'],'Vaccinated and examined by a veterinarian.','Oliver loves quiet afternoons on a cozy blanket. Their caregiver can tell you more about daily routines and the home they would thrive in.','available',true,null,now()+interval '3 seconds'),
('10000000-0000-4000-8000-000000000005','00000000-0000-4000-8000-000000000002',null,'Bella','Dog','Shepherd Mix','Portland, OR','97201',45.52,-122.68,24,'Female','Large',array['/media/bella.webp'],array['Children'],'Vaccinated and examined by a veterinarian.','Bella loves exploring the park with a friend. Their caregiver can tell you more about daily routines and the home they would thrive in.','available',true,null,now()+interval '4 seconds'),
('10000000-0000-4000-8000-000000000006','00000000-0000-4000-8000-000000000003','00000000-0000-4000-9000-000000000001','Archie','Dog','Terrier Mix','Austin, TX','78702',30.26,-97.71,48,'Male','Medium',array['/media/archie.webp'],array['Children'],'Vaccinated and examined by a veterinarian.','Archie loves belly rubs and gentle strolls. Their caregiver can tell you more about daily routines and the home they would thrive in.','available',true,now()+interval '14 days',now()+interval '5 seconds');
reset search_path;

-- ============================================================
-- supabase/seed_content.sql
-- ============================================================
set search_path=adoption,public;
insert into stories(names,quote,photo,published,demo) values
('Emily & Max','Max has brought so much joy to our family. Our walks are the best part of my day.','/media/story0.webp',true,true),
('Daniel & Luna','She went from a shy shelter cat to the biggest cuddlebug.','/media/story1.webp',true,true),
('Priya & Rocky','From our very first meeting, it felt like he was already home.','/media/story2.webp',true,true);
insert into places select distinct 'United States',city,postal,lat,lon from pets on conflict do nothing;
reset search_path;

-- ============================================================
-- Admin accounts (Admin Console + Supabase Auth user)
-- ============================================================
set search_path=adoption,public;
insert into accounts(id, email, admin, role, display_name) values
  ('a0000000-0000-4000-8000-000000000001', 'amishbuiltbuildings@gmail.com', true, 'admin', 'Platform Administrator'),
  ('ab548ca9-32a9-4fc4-84b2-10325948d47c', 'amishbuiltbuildings@gmail.com', true, 'admin', 'Platform Administrator')
on conflict (id) do update
  set email = excluded.email, admin = true, role = 'admin', suspended = false;
reset search_path;
