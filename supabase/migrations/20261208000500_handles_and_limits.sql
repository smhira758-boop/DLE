-- DLE — public handles, profile column privacy and rate limits.
--
--   * profiles_public.handle: unique public URL name (/u/<handle>), 3-24 of [a-z0-9_],
--     not reserved. New members get 'user' + the first 8 hex characters of their id.
--     Members change it with set_handle(), at most once every 30 days; released handles
--     stay reserved for 30 days (handle_history) so old links cannot be hijacked.
--   * Anonymous and signed-in clients may read only the public columns of
--     profiles_public. A member reads their own full row through my_profile; admins
--     read everyone's through admin_profiles.
--   * Rate limits, counted in Postgres: 10 applications, 10 reports and 5 plan requests
--     per day; 3 handle changes per 30 days.

-- ---------------------------------------------------------------------------
-- Handles
-- ---------------------------------------------------------------------------
create or replace function public.is_reserved_handle(p_handle text)
returns boolean
language sql
immutable
parallel safe
set search_path = ''
as $$
  select lower(coalesce(p_handle, '')) = any (array[
    'admin', 'api', 'auth', 'dashboard', 'settings', 'pricing', 'explore', 'login', 'signup',
    'dle', 'support', 'help', 'about', 'terms', 'privacy', 'u', 'p', 'www', 'mail', 'root',
    'system', 'null', 'undefined'
  ]::text[]);
$$;
grant execute on function public.is_reserved_handle(text) to anon, authenticated;

alter table public.profiles_public
  add column handle text,
  add column handle_changed_at timestamptz;

-- Existing members: 'user' + first 8 hex characters of the id; on the (unlikely) clash
-- of two ids sharing that prefix, later members get 16 characters instead.
with ranked as (
  select id,
         row_number() over (partition by left(replace(id::text, '-', ''), 8) order by created_at, id) as n
    from public.profiles_public
)
update public.profiles_public p
   set handle = 'user' || left(replace(p.id::text, '-', ''), case when r.n = 1 then 8 else 16 end)
  from ranked r
 where r.id = p.id;

alter table public.profiles_public
  alter column handle set not null,
  add constraint profiles_public_handle_format check (handle ~ '^[a-z0-9_]{3,24}$'),
  add constraint profiles_public_handle_not_reserved check (not public.is_reserved_handle(handle));
create unique index profiles_public_handle_key on public.profiles_public (lower(handle));

create table public.handle_history (
  id uuid primary key default gen_random_uuid(),
  handle text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  released_at timestamptz not null default now(),
  reserved_until timestamptz not null default now() + interval '30 days'
);
create index handle_history_handle_idx on public.handle_history (lower(handle), reserved_until desc);
create index handle_history_user_idx on public.handle_history (user_id, released_at desc);
alter table public.handle_history enable row level security;
revoke all on public.handle_history from anon, authenticated;

-- New members also get their handle in the same transaction as the auth.users insert.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := nullif(trim(left(coalesce(
    new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), 120)), '');
  v_hex text := replace(new.id::text, '-', '');
  v_handle text := 'user' || left(v_hex, 8);
begin
  if exists (select 1 from public.profiles_public p where lower(p.handle) = v_handle)
     or exists (select 1 from public.handle_history h where lower(h.handle) = v_handle and h.reserved_until > now()) then
    v_handle := 'user' || left(v_hex, 16);
  end if;

  insert into public.profiles_public (id, display_name, handle)
  values (new.id, 'user_' || left(new.id::text, 8), v_handle);

  insert into public.profiles_private (id, email, legal_name)
  values (new.id, new.email, v_name);

  insert into public.entitlements (user_id, plan, status)
  values (new.id, 'free', 'active');

  insert into public.operator_prefs (user_id)
  values (new.id);

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Rate limits
-- ---------------------------------------------------------------------------
-- Rows a member created in a table within a time window. Internal only.
create or replace function public._count_recent(p_table regclass, p_user_column name, p_user_id uuid, p_window interval)
returns bigint
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_count bigint;
  v_time_column name := case when p_table = 'public.handle_history'::regclass then 'released_at' else 'created_at' end;
begin
  execute format('select count(*) from %s where %I = $1 and %I > now() - $2', p_table, p_user_column, v_time_column)
    into v_count
    using p_user_id, p_window;
  return v_count;
end;
$$;
revoke execute on function public._count_recent(regclass, name, uuid, interval) from public, anon, authenticated;

create or replace function public._enforce_rate_limit(
  p_table regclass, p_user_column name, p_user_id uuid, p_window interval, p_max integer, p_message text
) returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if public._count_recent(p_table, p_user_column, p_user_id, p_window) >= p_max then
    raise exception 'RATE_LIMITED: %', p_message using errcode = 'P0001';
  end if;
end;
$$;
revoke execute on function public._enforce_rate_limit(regclass, name, uuid, interval, integer, text)
  from public, anon, authenticated;

create or replace function public.rate_limit_applications()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._enforce_rate_limit('public.applications', 'operator_id', new.operator_id, interval '1 day', 10,
    'You can send up to 10 applications a day. Please try again tomorrow.');
  return new;
end;
$$;
revoke execute on function public.rate_limit_applications() from public;
create trigger applications_rate_limit before insert on public.applications
  for each row execute function public.rate_limit_applications();

create or replace function public.rate_limit_reports()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._enforce_rate_limit('public.reports', 'reporter_id', new.reporter_id, interval '1 day', 10,
    'You can send up to 10 reports a day. Please try again tomorrow.');
  return new;
end;
$$;
revoke execute on function public.rate_limit_reports() from public;
create trigger reports_rate_limit before insert on public.reports
  for each row execute function public.rate_limit_reports();

create or replace function public.rate_limit_plan_requests()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._enforce_rate_limit('public.plan_requests', 'user_id', new.user_id, interval '1 day', 5,
    'You can send up to 5 plan requests a day. Please try again tomorrow.');
  return new;
end;
$$;
revoke execute on function public.rate_limit_plan_requests() from public;
create trigger plan_requests_rate_limit before insert on public.plan_requests
  for each row execute function public.rate_limit_plan_requests();

-- ---------------------------------------------------------------------------
-- Changing a handle
-- ---------------------------------------------------------------------------
create or replace function public.set_handle(p_handle text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_user();
  v_new text := lower(trim(coalesce(p_handle, '')));
  v_profile public.profiles_public;
begin
  if v_new !~ '^[a-z0-9_]{3,24}$' then
    raise exception 'HANDLE_INVALID: Use 3 to 24 lowercase letters, numbers or underscores.' using errcode = 'P0001';
  end if;
  if public.is_reserved_handle(v_new) then
    raise exception 'HANDLE_RESERVED: That handle is reserved. Choose another.' using errcode = 'P0001';
  end if;

  select * into v_profile from public.profiles_public where id = v_uid for update;
  if v_profile.handle = v_new then
    return v_new;
  end if;
  if v_profile.handle_changed_at is not null and v_profile.handle_changed_at > now() - interval '30 days' then
    raise exception 'HANDLE_TOO_SOON: You can change your handle again on %.',
      to_char(v_profile.handle_changed_at + interval '30 days', 'FMDD Mon YYYY') using errcode = 'P0001';
  end if;
  perform public._enforce_rate_limit('public.handle_history', 'user_id', v_uid, interval '30 days', 3,
    'You can change your handle up to 3 times in 30 days.');

  if exists (select 1 from public.profiles_public p where lower(p.handle) = v_new and p.id <> v_uid)
     or exists (
       select 1 from public.handle_history h
        where lower(h.handle) = v_new and h.reserved_until > now() and h.user_id <> v_uid
     ) then
    raise exception 'HANDLE_TAKEN: That handle is taken. Choose another.' using errcode = 'P0001';
  end if;

  insert into public.handle_history (handle, user_id) values (v_profile.handle, v_uid);
  begin
    update public.profiles_public set handle = v_new, handle_changed_at = now() where id = v_uid;
  exception when unique_violation then
    raise exception 'HANDLE_TAKEN: That handle is taken. Choose another.' using errcode = 'P0001';
  end;
  return v_new;
end;
$$;
revoke execute on function public.set_handle(text) from public, anon;
grant execute on function public.set_handle(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Public profile page (/u/<handle>). Unknown and suspended handles return nothing.
-- ---------------------------------------------------------------------------
create or replace function public.get_public_profile(p_handle text)
returns table (
  id uuid,
  handle text,
  display_name text,
  headline text,
  bio text,
  avatar_url text,
  website_url text,
  niches text[],
  is_creator boolean,
  is_operator boolean,
  created_at timestamptz,
  is_pro boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.handle, p.display_name, p.headline, p.bio, p.avatar_url, p.website_url, p.niches,
         p.is_creator, p.is_operator, p.created_at, public._plan_of(p.id) = 'pro'
    from public.profiles_public p
   where lower(p.handle) = lower(trim(coalesce(p_handle, '')))
     and p.suspended_at is null;
$$;
revoke execute on function public.get_public_profile(text) from public;
grant execute on function public.get_public_profile(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Column privacy for profiles_public
-- ---------------------------------------------------------------------------
revoke select on public.profiles_public from anon, authenticated;
grant select (id, handle, display_name, headline, bio, avatar_url, website_url, niches, is_creator, is_operator, created_at)
  on public.profiles_public to anon, authenticated;

-- A member's own full row. Runs as the view owner, filtered to the caller.
create view public.my_profile with (security_invoker = false) as
  select * from public.profiles_public where id = auth.uid();
revoke all on public.my_profile from public, anon, authenticated;
grant select on public.my_profile to authenticated;

-- Every member's full row, for the admin console only.
create view public.admin_profiles with (security_invoker = false) as
  select * from public.profiles_public where public.is_admin();
revoke all on public.admin_profiles from public, anon, authenticated;
grant select on public.admin_profiles to authenticated;
