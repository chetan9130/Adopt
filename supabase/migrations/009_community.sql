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
