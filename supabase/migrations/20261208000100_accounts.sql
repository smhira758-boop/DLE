-- Digital Land Economy — Phase 0: accounts.
--
--   * profiles      -> profiles_public (anonymous display name, roles, niches, activity)
--   * profiles_private  email / phone / legal name: owner and admins only
--   * entitlements      subscription plan per user: owner reads, only the service role writes
--   * operator_prefs    what an operator is looking for (used for matching)
--   * Admin rights now come from the JWT claim app_metadata.role = 'admin'. app_metadata
--     is writable only with the service role, never by the user. admin_users is removed.
--   * One trigger creates all four rows for a new auth user, in the same transaction
--     as the auth.users insert, so an account is either fully created or not at all.
--   * complete_onboarding() records roles, niches, operator preferences and, for
--     creators, a draft listing from a project URL, atomically.

-- ---------------------------------------------------------------------------
-- Niches: one fixed vocabulary shared by profiles, operator preferences and
-- (in Phase 1) listings. Keep in sync with src/lib/niches.ts (a test checks this).
-- ---------------------------------------------------------------------------
create or replace function public.allowed_niches()
returns text[]
language sql
immutable
parallel safe
set search_path = ''
as $$
  select array[
    'saas', 'ecommerce', 'marketing', 'ai', 'developer_tools', 'productivity',
    'education', 'finance', 'health', 'creator_economy', 'media', 'local_services'
  ]::text[];
$$;
grant execute on function public.allowed_niches() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- profiles -> profiles_public
-- ---------------------------------------------------------------------------
alter table public.profiles rename to profiles_public;
alter trigger profiles_updated_at on public.profiles_public rename to profiles_public_updated_at;
alter trigger profiles_guard on public.profiles_public rename to profiles_public_guard;
alter policy profiles_read on public.profiles_public rename to profiles_public_read;
alter policy profiles_update_own on public.profiles_public rename to profiles_public_update_own;

alter table public.profiles_public rename column full_name to display_name;
alter table public.profiles_public
  add column niches text[] not null default '{}',
  add column region text,
  add column is_creator boolean not null default false,
  add column is_operator boolean not null default false,
  add column onboarded boolean generated always as (onboarded_at is not null) stored,
  add column avg_response_hrs numeric(7, 2),
  add column last_active_at timestamptz not null default now();

-- Existing members keep their role and become identifiable only by the name they chose.
update public.profiles_public
   set is_creator = (account_type = 'creator'),
       is_operator = (account_type = 'operator');

-- Real names move to the private table below; public names become anonymous handles
-- unless the member already chose one.
create table public.profiles_private (
  id uuid primary key references auth.users (id) on delete cascade,
  email text check (email is null or char_length(email) <= 320),
  phone text check (phone is null or phone ~ '^\+?[0-9 ()\-]{6,24}$'),
  legal_name text check (legal_name is null or char_length(legal_name) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_private_updated_at before update on public.profiles_private
  for each row execute function public.set_updated_at();

insert into public.profiles_private (id, email, legal_name)
select p.id, u.email, nullif(p.display_name, '')
  from public.profiles_public p
  join auth.users u on u.id = p.id
on conflict (id) do nothing;

update public.profiles_public
   set display_name = case
         when char_length(trim(display_name)) < 2 then 'user_' || left(id::text, 8)
         else left(trim(display_name), 40)
       end
 where char_length(trim(display_name)) < 2 or char_length(display_name) > 40;

alter table public.profiles_public drop column account_type;
drop type public.account_type;

alter table public.profiles_public
  alter column display_name drop default,
  drop constraint if exists profiles_full_name_check,
  add constraint profiles_public_display_name_check check (char_length(display_name) between 2 and 40),
  add constraint profiles_public_niches_check
    check (cardinality(niches) <= 3 and niches <@ public.allowed_niches()),
  add constraint profiles_public_region_check check (region is null or char_length(region) <= 80),
  add constraint profiles_public_avg_response_check check (avg_response_hrs is null or avg_response_hrs >= 0);

create index profiles_public_niches_idx on public.profiles_public using gin (niches);

-- ---------------------------------------------------------------------------
-- Entitlements: the plan a member pays DLE for. Written only by the service role
-- (the payment webhook). Members can read their own row.
-- ---------------------------------------------------------------------------
create table public.entitlements (
  user_id uuid primary key references auth.users (id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'basic', 'pro')),
  status text not null default 'active'
    check (status in ('active', 'trialing', 'past_due', 'paused', 'cancelled', 'expired')),
  current_period_end timestamptz,
  provider_sub_id text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger entitlements_updated_at before update on public.entitlements
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Operator preferences
-- ---------------------------------------------------------------------------
create table public.operator_prefs (
  user_id uuid primary key references auth.users (id) on delete cascade,
  niches text[] not null default '{}'
    check (cardinality(niches) <= 3 and niches <@ public.allowed_niches()),
  skills text[] not null default '{}'
    check (cardinality(skills) <= 15 and array_to_string(skills, '') !~ '[<>]'),
  budget_monthly numeric(12, 2) check (budget_monthly is null or budget_monthly between 0 and 10000000),
  hours_per_week integer check (hours_per_week is null or hours_per_week between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger operator_prefs_updated_at before update on public.operator_prefs
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Drafts created from a pasted URL do not have a category or stage yet. Both are
-- still required before a listing can be submitted (see submit_project_for_review).
-- ---------------------------------------------------------------------------
alter table public.projects
  alter column category drop not null,
  alter column project_stage drop not null;

-- ---------------------------------------------------------------------------
-- Admin rights: the JWT claim app_metadata.role = 'admin'.
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$;

-- Admin ids, for notifying moderators. Reads auth.users, so it is internal only.
create or replace function public._admin_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select u.id from auth.users u where u.raw_app_meta_data ->> 'role' = 'admin';
$$;
revoke execute on function public._admin_ids() from public, anon, authenticated;

-- Lets the admin console mark which listed members are administrators.
create or replace function public.admin_list_admin_ids(p_user_ids uuid[])
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  return coalesce((select array_agg(a) from public._admin_ids() a where a = any (p_user_ids)), '{}');
end;
$$;
revoke execute on function public.admin_list_admin_ids(uuid[]) from public, anon;
grant execute on function public.admin_list_admin_ids(uuid[]) to authenticated;

drop policy admin_users_read on public.admin_users;
drop table public.admin_users;

create or replace function public.is_suspended()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles_public p where p.id = auth.uid() and p.suspended_at is not null
  );
$$;

create or replace function public._require_user()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if exists (select 1 from public.profiles_public p where p.id = v_uid and p.suspended_at is not null) then
    raise exception 'This account is suspended' using errcode = '42501';
  end if;
  return v_uid;
end;
$$;

create or replace function public._require_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  return v_uid;
end;
$$;

-- ---------------------------------------------------------------------------
-- New auth user: create every per-user row in one transaction.
-- Display names start anonymous. The name given at sign-up (email or Google)
-- is stored privately as the legal name. Nothing here can grant admin rights.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := nullif(trim(left(coalesce(
    new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), 120)), '');
begin
  insert into public.profiles_public (id, display_name)
  values (new.id, 'user_' || left(new.id::text, 8));

  insert into public.profiles_private (id, email, legal_name)
  values (new.id, new.email, v_name);

  insert into public.entitlements (user_id, plan, status)
  values (new.id, 'free', 'active');

  insert into public.operator_prefs (user_id)
  values (new.id);

  return new;
end;
$$;

-- Keep the private email in step with Supabase Auth.
create or replace function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles_private set email = new.email where id = new.id;
  return new;
end;
$$;
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row when (new.email is distinct from old.email)
  execute function public.handle_user_email_change();
revoke execute on function public.handle_user_email_change() from public;

-- ---------------------------------------------------------------------------
-- Guards: system-maintained profile fields cannot be set by clients.
-- ---------------------------------------------------------------------------
create or replace function public.guard_profile_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_client_context() then
    if new.id is distinct from old.id
       or new.suspended_at is distinct from old.suspended_at
       or new.avg_response_hrs is distinct from old.avg_response_hrs
       or new.last_active_at is distinct from old.last_active_at
       or new.onboarded_at is distinct from old.onboarded_at
       or new.created_at is distinct from old.created_at then
      raise exception 'These profile fields cannot be changed' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- RLS and grants
-- ---------------------------------------------------------------------------
alter table public.profiles_private enable row level security;
alter table public.entitlements enable row level security;
alter table public.operator_prefs enable row level security;

create policy profiles_private_read on public.profiles_private for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy profiles_private_update on public.profiles_private for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

create policy entitlements_read_own on public.entitlements for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy operator_prefs_read on public.operator_prefs for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy operator_prefs_update_own on public.operator_prefs for update to authenticated
  using (user_id = auth.uid() and not public.is_suspended())
  with check (user_id = auth.uid());

revoke all on public.profiles_public, public.profiles_private, public.entitlements, public.operator_prefs
  from anon, authenticated;
grant select on public.profiles_public to anon, authenticated;
grant update (display_name, headline, bio, avatar_url, website_url, region, niches, is_creator, is_operator)
  on public.profiles_public to authenticated;
grant select on public.profiles_private to authenticated;
grant update (phone, legal_name) on public.profiles_private to authenticated;
grant select on public.entitlements to authenticated;
grant select on public.operator_prefs to authenticated;
grant update (niches, skills, budget_monthly, hours_per_week) on public.operator_prefs to authenticated;

-- The payment webhook runs with the service role (Phase 2).
grant select, insert, update, delete on public.entitlements to service_role;

-- ---------------------------------------------------------------------------
-- Activity: record that a member was active (called on sign-in and onboarding).
-- Throttled so it costs at most one write per member every 15 minutes.
-- ---------------------------------------------------------------------------
create or replace function public.touch_last_active()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.profiles_public
     set last_active_at = now()
   where id = auth.uid()
     and last_active_at < now() - interval '15 minutes';
$$;
revoke execute on function public.touch_last_active() from public, anon;
grant execute on function public.touch_last_active() to authenticated;

-- ---------------------------------------------------------------------------
-- Onboarding: role, up to 3 niches, then operator preferences and/or a draft
-- listing from a project URL. All or nothing.
-- ---------------------------------------------------------------------------
create or replace function public._title_from_url(p_url text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_host text := lower(substring(p_url from '^https?://([^/:?#]+)'));
  v_label text;
begin
  v_host := regexp_replace(coalesce(v_host, ''), '^www\.', '');
  v_label := split_part(v_host, '.', 1);
  if char_length(v_label) < 3 then
    v_label := v_host;
  end if;
  v_label := left(initcap(replace(v_label, '-', ' ')), 90);
  if char_length(v_label) < 3 then
    v_label := 'Untitled project';
  end if;
  return v_label;
end;
$$;
revoke execute on function public._title_from_url(text) from public, anon, authenticated;

create or replace function public.complete_onboarding(
  p_is_creator boolean,
  p_is_operator boolean,
  p_niches text[],
  p_skills text[] default '{}',
  p_hours_per_week integer default null,
  p_budget_monthly numeric default null,
  p_project_url text default null
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_user();
  v_niches text[] := coalesce(p_niches, '{}');
  v_skills text[];
  v_url text := nullif(trim(coalesce(p_project_url, '')), '');
  v_title text;
  v_slug text;
  v_project_id uuid;
begin
  if exists (select 1 from public.profiles_public p where p.id = v_uid and p.onboarded_at is not null) then
    raise exception 'Onboarding is already complete';
  end if;
  if not coalesce(p_is_creator, false) and not coalesce(p_is_operator, false) then
    raise exception 'Choose at least one role';
  end if;
  if cardinality(v_niches) < 1 or cardinality(v_niches) > 3 then
    raise exception 'Choose between one and three niches';
  end if;
  if not v_niches <@ public.allowed_niches() then
    raise exception 'Choose niches from the list';
  end if;

  update public.profiles_public
     set is_creator = coalesce(p_is_creator, false),
         is_operator = coalesce(p_is_operator, false),
         niches = v_niches,
         onboarded_at = now(),
         last_active_at = now()
   where id = v_uid;

  if p_is_operator then
    select coalesce(array_agg(distinct s), '{}') into v_skills
      from (select left(trim(x), 40) as s from unnest(coalesce(p_skills, '{}')) x) t
     where char_length(s) >= 2;
    if cardinality(v_skills) < 1 then
      raise exception 'Add at least one skill';
    end if;
    if cardinality(v_skills) > 15 then
      raise exception 'Add at most 15 skills';
    end if;
    if p_hours_per_week is null or p_hours_per_week not between 1 and 80 then
      raise exception 'Hours per week must be between 1 and 80';
    end if;
    if p_budget_monthly is null or p_budget_monthly < 0 or p_budget_monthly > 10000000 then
      raise exception 'Enter a monthly budget of 0 or more';
    end if;
    update public.operator_prefs
       set niches = v_niches,
           skills = v_skills,
           hours_per_week = p_hours_per_week,
           budget_monthly = round(p_budget_monthly, 2)
     where user_id = v_uid;
  end if;

  if p_is_creator then
    if v_url is null or v_url !~* '^https?://[^\s/.]+\.[^\s]+$' or char_length(v_url) > 500 then
      raise exception 'Enter your project''s full URL, starting with https://';
    end if;
    v_title := public._title_from_url(v_url);
    v_slug := trim(both '-' from regexp_replace(lower(v_title), '[^a-z0-9]+', '-', 'g'));
    v_slug := left(coalesce(nullif(v_slug, ''), 'project'), 100) || '-' || left(replace(gen_random_uuid()::text, '-', ''), 6);
    insert into public.projects (creator_id, title, slug, website_url, status)
    values (v_uid, v_title, v_slug, v_url, 'draft')
    returning id into v_project_id;
  end if;

  return v_project_id;
end;
$$;
revoke execute on function public.complete_onboarding(boolean, boolean, text[], text[], integer, numeric, text)
  from public, anon;
grant execute on function public.complete_onboarding(boolean, boolean, text[], text[], integer, numeric, text)
  to authenticated;

-- ---------------------------------------------------------------------------
-- Workflow functions that referenced profiles / admin_users, recreated against
-- the new tables. Behaviour is unchanged except: listings now need a category
-- and stage before review, and moderators are found through the JWT role.
-- ---------------------------------------------------------------------------
create or replace function public.submit_project_for_review(p_project_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_user();
  v_project public.projects;
  v_missing text[] := '{}';
begin
  select * into v_project from public.projects where id = p_project_id for update;
  if not found or v_project.creator_id <> v_uid then
    raise exception 'Project not found' using errcode = 'P0002';
  end if;
  if v_project.status not in ('draft', 'changes_requested') then
    raise exception 'Only drafts or listings with requested changes can be submitted';
  end if;

  if v_project.category is null then v_missing := array_append(v_missing, 'category'); end if;
  if v_project.project_stage is null then v_missing := array_append(v_missing, 'project stage'); end if;
  if char_length(coalesce(v_project.tagline, '')) < 10 then v_missing := array_append(v_missing, 'tagline'); end if;
  if char_length(coalesce(v_project.description, '')) < 80 then v_missing := array_append(v_missing, 'description (80+ characters)'); end if;
  if char_length(coalesce(v_project.operating_tasks, '')) < 20 then v_missing := array_append(v_missing, 'operator responsibilities'); end if;
  if not exists (select 1 from public.project_media m where m.project_id = p_project_id and m.media_type = 'image') then
    v_missing := array_append(v_missing, 'at least one screenshot');
  end if;
  if v_project.demo_url is null and not exists (
    select 1 from public.project_media m where m.project_id = p_project_id and m.media_type = 'video'
  ) then
    v_missing := array_append(v_missing, 'a functionality demo (URL or video)');
  end if;
  if not exists (select 1 from public.project_evidence e where e.project_id = p_project_id) then
    v_missing := array_append(v_missing, 'ownership evidence');
  end if;
  if not exists (select 1 from public.lease_terms t where t.project_id = p_project_id) then
    v_missing := array_append(v_missing, 'lease terms');
  end if;

  if cardinality(v_missing) > 0 then
    raise exception 'Listing is incomplete: %', array_to_string(v_missing, ', ')
      using errcode = '23514';
  end if;

  update public.projects
     set status = 'pending_review', submitted_at = now()
   where id = p_project_id;

  insert into public.project_reviews (project_id, actor_id, action)
  values (p_project_id, v_uid, 'submitted');

  perform public._notify(a, 'listing_submitted', 'Listing awaiting review',
    'A listing was submitted for review: ' || v_project.title, '/admin/projects/' || p_project_id)
  from public._admin_ids() a;
end;
$$;

create or replace function public.admin_set_user_suspension(p_user_id uuid, p_suspend boolean, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public._require_admin();
begin
  if p_user_id = v_admin then
    raise exception 'You cannot change your own account status';
  end if;
  if exists (select 1 from public._admin_ids() a where a = p_user_id) then
    raise exception 'Administrator accounts cannot be suspended here';
  end if;
  if p_suspend and char_length(coalesce(trim(p_reason), '')) < 5 then
    raise exception 'Please record a reason for the suspension';
  end if;

  update public.profiles_public
     set suspended_at = case when p_suspend then coalesce(suspended_at, now()) else null end
   where id = p_user_id;
  if not found then
    raise exception 'User not found' using errcode = 'P0002';
  end if;

  if p_suspend then
    -- Take the user's live listings out of the marketplace.
    with paused as (
      update public.projects
         set status = 'paused', paused_by_admin = true
       where creator_id = p_user_id and status = 'published'
      returning id
    )
    insert into public.project_reviews (project_id, actor_id, action, note)
    select id, v_admin, 'paused', 'Account suspended' from paused;
  end if;

  insert into public.admin_audit_log (admin_id, action, target_type, target_id, note)
  values (v_admin, case when p_suspend then 'user.suspend' else 'user.reinstate' end, 'user', p_user_id,
          nullif(trim(p_reason), ''));
end;
$$;

create or replace function public.accept_application(p_application_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_user();
  v_app public.applications;
  v_project public.projects;
  v_terms public.lease_terms;
  v_lease_id uuid;
  v_snapshot jsonb;
begin
  select * into v_app from public.applications where id = p_application_id for update;
  if not found then
    raise exception 'Application not found' using errcode = 'P0002';
  end if;
  -- Lock the project so concurrent acceptances cannot both create open leases.
  select * into v_project from public.projects where id = v_app.project_id for update;
  if v_project.creator_id <> v_uid then
    raise exception 'Application not found' using errcode = 'P0002';
  end if;
  if v_app.status <> 'pending' then
    raise exception 'This application has already been decided';
  end if;
  if exists (select 1 from public.profiles_public p where p.id = v_app.operator_id and p.suspended_at is not null) then
    raise exception 'This operator account is not currently active';
  end if;

  select * into v_terms from public.lease_terms where project_id = v_project.id;

  v_snapshot := jsonb_build_object(
    'project_title', v_project.title,
    'project_slug', v_project.slug,
    'pricing_model', v_terms.pricing_model,
    'amount', v_terms.amount,
    'currency', coalesce(v_terms.currency, 'USD'),
    'payment_interval', v_terms.payment_interval,
    'revenue_share_percent', v_terms.revenue_share_percent,
    'revenue_definition', v_terms.revenue_definition,
    'duration_months', v_app.proposed_duration_months,
    'duration_note', v_app.proposed_duration_note,
    'included_expenses', v_terms.included_expenses,
    'excluded_expenses', v_terms.excluded_expenses,
    'included_services', v_terms.included_services,
    'responsibilities', v_project.operating_tasks,
    'allowed_activities', null,
    'support_arrangements', v_project.handover_support,
    'handover_expectations', v_project.handover_support,
    'renewal_conditions', null,
    'termination_conditions', null,
    'other_conditions', v_terms.conditions
  );

  update public.applications
     set status = 'accepted', decided_at = now()
   where id = p_application_id;

  insert into public.leases (project_id, application_id, creator_id, operator_id, status,
                             duration_months, duration_note)
  values (v_project.id, v_app.id, v_project.creator_id, v_app.operator_id, 'coordinating',
          v_app.proposed_duration_months, v_app.proposed_duration_note)
  returning id into v_lease_id;

  insert into public.lease_agreements (lease_id, version, terms_snapshot, agreement_status, created_by)
  values (v_lease_id, 1, v_snapshot, 'draft', v_uid);

  insert into public.lease_handover_items (lease_id, title, description, sort_order) values
    (v_lease_id, 'Prepare access transfer', 'Agree which accounts the operator needs and grant access through each provider''s own team or role features. Never share passwords here.', 10),
    (v_lease_id, 'Share technical documentation', 'Architecture notes, setup instructions, deployment steps and known issues.', 20),
    (v_lease_id, 'Review hosting and infrastructure', 'Confirm where the product runs, who pays for it and how changes are deployed.', 30),
    (v_lease_id, 'Review third-party services', 'List APIs, licenses, domains and subscriptions, and who is responsible for each.', 40),
    (v_lease_id, 'Agree customer support arrangements', 'Decide who answers users, through which channels and from what date.', 50),
    (v_lease_id, 'Resolve outstanding tasks', 'Bugs, open commitments or migrations that should be handled before or after handover.', 60),
    (v_lease_id, 'Record handover completion notes', 'Summarise what was transferred and anything either party should remember.', 70);

  perform public._lease_event(v_lease_id, v_uid, 'application_accepted',
    'Application accepted for ' || v_project.title || '.');
  perform public._lease_event(v_lease_id, v_uid, 'lease_created',
    'Lease coordination record created with terms version 1 from the listing.');

  perform public._notify(v_app.operator_id, 'application_accepted', 'Application accepted',
    'Your application to operate ' || v_project.title || ' was accepted. A lease workspace is ready.',
    '/leases/' || v_lease_id);

  return v_lease_id;
end;
$$;
