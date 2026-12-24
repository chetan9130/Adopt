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
