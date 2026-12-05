-- Supabase to Dashboard: core install.
-- Adds a private admin allow-list and the admin check every dashboard function uses.
-- Everything is named with the dash_ prefix so it never clashes with your own tables,
-- and uninstall.sql removes all of it.
--
-- Safe to run more than once.

begin;

-- 1. Private schema. Not exposed through the Data API, so the browser cannot read it directly.
create schema if not exists dash_private;
revoke all on schema dash_private from public, anon, authenticated;

-- 2. Admin allow-list. Emails are stored lower-case.
create table if not exists dash_private.admins (
  email      text primary key check (email = lower(email) and position('@' in email) > 1),
  added_at   timestamptz not null default now(),
  note       text
);
alter table dash_private.admins enable row level security;
revoke all on dash_private.admins from public, anon, authenticated;

-- 3. The admin check.
-- True only when the caller is signed in, is not an anonymous user, has a confirmed email,
-- and that email is on the allow-list. It reads auth.users by the caller's id instead of
-- trusting claims in the token, so changing user_metadata cannot make someone an admin.
create or replace function public.dash_is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    join dash_private.admins a on a.email = lower(u.email)
    where u.id = auth.uid()
      and u.email_confirmed_at is not null
      and coalesce(u.is_anonymous, false) = false
  );
$$;

revoke all on function public.dash_is_admin() from public, anon;
grant execute on function public.dash_is_admin() to authenticated;

-- 4. Guard used at the top of every metric function. Raises 42501 (insufficient_privilege).
create or replace function public.dash_require_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.dash_is_admin() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.dash_require_admin() from public, anon, authenticated;

commit;

-- Add the first admin (replace the email, keep it lower-case):
-- insert into dash_private.admins (email) values ('you@example.com') on conflict do nothing;
