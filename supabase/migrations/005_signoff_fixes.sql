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
