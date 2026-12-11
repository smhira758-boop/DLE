-- DLE — plans: what each subscription unlocks, enforced by the database.
--
--   free   browse, save, draft listings, see which metrics a listing has (not the values)
--   basic  submit listings for review, apply to operate, see metric values
--   pro    basic + concierge matches, priority review, Pro badge (at most 15 active seats)
--
-- The UI only hints at these rules; the functions and policies below refuse anything
-- a member has not paid for. Keep in step with src/lib/plans.ts.
--
-- Never blocked by plan: deciding applications you received, working in an existing
-- lease, reading your own data and notifications.
--
-- Payments are not wired up yet. Entitlements are written by admin_set_plan() (manual
-- grants) and, later, by the billing webhook running with the service role.

-- ---------------------------------------------------------------------------
-- Plan lookups
-- ---------------------------------------------------------------------------
create or replace function public.pro_seat_limit()
returns integer
language sql
immutable
set search_path = ''
as $$
  select 15;
$$;
grant execute on function public.pro_seat_limit() to anon, authenticated;

-- The plan a member effectively has right now. A paid plan counts only while it is
-- active or trialing and its period has not ended; anything else is 'free'.
create or replace function public._plan_of(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select e.plan
      from public.entitlements e
     where e.user_id = p_user_id
       and e.status in ('active', 'trialing')
       and (e.current_period_end is null or e.current_period_end > now())
  ), 'free');
$$;
revoke execute on function public._plan_of(uuid) from public, anon, authenticated;

create or replace function public.current_plan()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select public._plan_of(auth.uid());
$$;
revoke execute on function public.current_plan() from public, anon;
grant execute on function public.current_plan() to authenticated;

create or replace function public.has_plan(p_min text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case p_min
    when 'free' then true
    when 'basic' then public._plan_of(auth.uid()) in ('basic', 'pro')
    when 'pro' then public._plan_of(auth.uid()) = 'pro'
    else false
  end;
$$;
revoke execute on function public.has_plan(text) from public, anon;
grant execute on function public.has_plan(text) to authenticated;

-- Public counter for the pricing page.
create or replace function public.pro_seats_left()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select greatest(0, public.pro_seat_limit() - count(*))::integer
    from public.entitlements e
   where e.plan = 'pro'
     and e.status in ('active', 'trialing')
     and (e.current_period_end is null or e.current_period_end > now());
$$;
revoke execute on function public.pro_seats_left() from public;
grant execute on function public.pro_seats_left() to anon, authenticated;

-- Pro badges: which of these members currently hold Pro. The badge is public anyway.
create or replace function public.pro_user_ids(p_user_ids uuid[])
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select u from unnest(p_user_ids[1:200]) u where public._plan_of(u) = 'pro';
$$;
revoke execute on function public.pro_user_ids(uuid[]) from public;
grant execute on function public.pro_user_ids(uuid[]) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Pro seat cap, enforced on every write (admin grants and the webhook alike).
-- ---------------------------------------------------------------------------
create or replace function public.guard_pro_seats()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_new_active boolean := new.plan = 'pro' and new.status in ('active', 'trialing')
    and (new.current_period_end is null or new.current_period_end > now());
  v_old_active boolean := tg_op = 'UPDATE' and old.plan = 'pro' and old.status in ('active', 'trialing')
    and (old.current_period_end is null or old.current_period_end > now());
begin
  if v_new_active and not v_old_active then
    -- Serialise seat checks so two grants cannot both take the last seat.
    perform pg_advisory_xact_lock(hashtext('dle.pro_seats'));
    if (
      select count(*)
        from public.entitlements e
       where e.user_id <> new.user_id
         and e.plan = 'pro'
         and e.status in ('active', 'trialing')
         and (e.current_period_end is null or e.current_period_end > now())
    ) >= public.pro_seat_limit() then
      raise exception 'PRO_SEATS_FULL: All % Pro seats are taken.', public.pro_seat_limit()
        using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.guard_pro_seats() from public;
create trigger entitlements_pro_seats before insert or update on public.entitlements
  for each row execute function public.guard_pro_seats();

-- ---------------------------------------------------------------------------
-- Projects: a listing paused because its creator's plan ended.
-- ---------------------------------------------------------------------------
alter table public.projects
  add column paused_reason text check (paused_reason is null or paused_reason in ('plan_expired'));

-- The reason only makes sense while the listing is paused.
create or replace function public.clear_paused_reason()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status <> 'paused' then
    new.paused_reason := null;
  end if;
  return new;
end;
$$;
revoke execute on function public.clear_paused_reason() from public;
create trigger projects_paused_reason before update on public.projects
  for each row execute function public.clear_paused_reason();

-- Clients can no longer set paused_reason either.
create or replace function public.guard_project_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not public.is_client_context() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.status := 'draft';
    new.ownership_evidence_reviewed := false;
    new.paused_by_admin := false;
    new.paused_reason := null;
    new.is_demo := false;
    new.submitted_at := null;
    new.reviewed_at := null;
    new.published_at := null;
    return new;
  end if;

  -- UPDATE
  if new.creator_id is distinct from old.creator_id
     or new.slug is distinct from old.slug
     or new.status is distinct from old.status
     or new.ownership_evidence_reviewed is distinct from old.ownership_evidence_reviewed
     or new.paused_by_admin is distinct from old.paused_by_admin
     or new.paused_reason is distinct from old.paused_reason
     or new.is_demo is distinct from old.is_demo
     or new.submitted_at is distinct from old.submitted_at
     or new.reviewed_at is distinct from old.reviewed_at
     or new.published_at is distinct from old.published_at
     or new.created_at is distinct from old.created_at then
    raise exception 'Protected project fields can only change through the review workflow'
      using errcode = '42501';
  end if;

  if old.status not in ('draft', 'changes_requested') then
    raise exception 'This listing cannot be edited in its current status (%)', old.status
      using errcode = '42501';
  end if;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Submitting a listing for review needs Basic.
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
  if not public.has_plan('basic') then
    raise exception 'PLAN_REQUIRED:basic' using errcode = '42501';
  end if;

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

-- Creators can pause and resume their own listings, but resuming needs Basic, and a
-- listing paused because the plan ended comes back only when the plan does.
create or replace function public.set_project_visibility(p_project_id uuid, p_action text)
returns public.project_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_user();
  v_project public.projects;
  v_next public.project_status;
  v_log text;
begin
  select * into v_project from public.projects where id = p_project_id for update;
  if not found or v_project.creator_id <> v_uid then
    raise exception 'Project not found' using errcode = 'P0002';
  end if;

  if p_action = 'resume' and v_project.status = 'paused' and not public.has_plan('basic') then
    raise exception 'PLAN_REQUIRED:basic' using errcode = '42501';
  end if;

  if p_action = 'pause' and v_project.status = 'published' then
    v_next := 'paused'; v_log := 'creator_paused';
  elsif p_action = 'resume' and v_project.status = 'paused' and not v_project.paused_by_admin
        and v_project.paused_reason is null then
    v_next := 'published'; v_log := 'creator_resumed';
  elsif p_action = 'unpublish' and v_project.status in ('published', 'paused') and not v_project.paused_by_admin then
    v_next := 'draft'; v_log := 'unpublished';
  elsif p_action = 'withdraw' and v_project.status = 'pending_review' then
    v_next := 'draft'; v_log := 'withdrawn';
  else
    raise exception 'That change is not available for this listing right now';
  end if;

  update public.projects
     set status = v_next,
         ownership_evidence_reviewed = case when v_next = 'draft' then false else ownership_evidence_reviewed end
   where id = p_project_id;
  insert into public.project_reviews (project_id, actor_id, action) values (p_project_id, v_uid, v_log);
  return v_next;
end;
$$;

-- ---------------------------------------------------------------------------
-- Applying to operate needs Basic.
-- ---------------------------------------------------------------------------
drop policy applications_insert_own on public.applications;
create policy applications_insert_own on public.applications for insert to authenticated
  with check (
    operator_id = auth.uid()
    and not public.is_suspended()
    and public.has_plan('basic')
    and exists (
      select 1 from public.projects p
      where p.id = project_id and p.status = 'published' and p.creator_id <> auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- Metric values: the owner, admins, operators already in a deal for the project,
-- and Basic members for published listings. Everyone else sees only which metrics
-- exist and whether they were reviewed (listing_metric_flags).
-- ---------------------------------------------------------------------------
create or replace function public.can_read_metric_values(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.projects p
     where p.id = p_project_id
       and (
         p.creator_id = auth.uid()
         or public.is_admin()
         or exists (
           select 1 from public.applications a
            where a.project_id = p.id and a.operator_id = auth.uid() and a.status in ('pending', 'accepted')
         )
         or exists (select 1 from public.leases l where l.project_id = p.id and l.operator_id = auth.uid())
         or (p.status = 'published' and public.has_plan('basic'))
       )
  );
$$;
revoke execute on function public.can_read_metric_values(uuid) from public, anon;
grant execute on function public.can_read_metric_values(uuid) to authenticated;

drop policy project_metrics_read on public.project_metrics;
create policy project_metrics_read on public.project_metrics for select to authenticated
  using (public.can_read_metric_values(project_id));
revoke select on public.project_metrics from anon;

create or replace function public.listing_metric_flags(p_project_id uuid)
returns table (metric public.metric_key, evidence_status public.metric_evidence)
language sql
stable
security definer
set search_path = ''
as $$
  select m.metric, m.evidence_status
    from public.project_metrics m
    join public.projects p on p.id = m.project_id
   where m.project_id = p_project_id
     and p.status = 'published'
   order by m.metric;
$$;
revoke execute on function public.listing_metric_flags(uuid) from public;
grant execute on function public.listing_metric_flags(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Lapsed plans: published listings of creators without Basic are paused, and come
-- back automatically once the plan is active again. Leases and received applications
-- are never touched. Demo listings and admin-paused listings are left alone.
-- ---------------------------------------------------------------------------
create or replace function public.enforce_plan_expiry(p_user_id uuid default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row record;
  v_changed integer := 0;
begin
  for v_row in
    update public.projects p
       set status = 'paused', paused_reason = 'plan_expired'
     where p.status = 'published'
       and not p.is_demo
       and (p_user_id is null or p.creator_id = p_user_id)
       and public._plan_of(p.creator_id) = 'free'
    returning p.id, p.creator_id, p.title
  loop
    insert into public.project_reviews (project_id, actor_id, action, note)
    values (v_row.id, null, 'paused', 'Paused automatically: the creator''s plan ended.');
    perform public._notify(v_row.creator_id, 'listing_paused_plan', 'Listing paused: your plan ended',
      v_row.title || ' is hidden from the marketplace until your plan is active again.', '/pricing');
    v_changed := v_changed + 1;
  end loop;

  for v_row in
    update public.projects p
       set status = 'published', paused_reason = null
     where p.status = 'paused'
       and p.paused_reason = 'plan_expired'
       and not p.paused_by_admin
       and (p_user_id is null or p.creator_id = p_user_id)
       and public._plan_of(p.creator_id) <> 'free'
       and not exists (
         select 1 from public.profiles_public pp where pp.id = p.creator_id and pp.suspended_at is not null
       )
    returning p.id, p.creator_id, p.title
  loop
    insert into public.project_reviews (project_id, actor_id, action, note)
    values (v_row.id, null, 'unpaused', 'Visible again: the creator''s plan is active.');
    perform public._notify(v_row.creator_id, 'listing_resumed_plan', 'Listing visible again',
      v_row.title || ' is back in the marketplace.', '/dashboard');
    v_changed := v_changed + 1;
  end loop;

  return v_changed;
end;
$$;
revoke execute on function public.enforce_plan_expiry(uuid) from public, anon, authenticated;
grant execute on function public.enforce_plan_expiry(uuid) to service_role;

-- Run hourly where pg_cron is available (it is on Supabase; enable it under
-- Database -> Extensions if this block is skipped).
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('dle-enforce-plan-expiry', '7 * * * *', 'select public.enforce_plan_expiry()');
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Plan requests: until a payment provider exists, members ask for access and an
-- admin grants it by hand.
-- ---------------------------------------------------------------------------
create table public.plan_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plan text not null check (plan in ('basic', 'pro')),
  message text check (message is null or char_length(message) <= 1000),
  status text not null default 'open' check (status in ('open', 'done')),
  created_at timestamptz not null default now()
);
create index plan_requests_status_idx on public.plan_requests (status, created_at desc);
create index plan_requests_user_idx on public.plan_requests (user_id, created_at desc);
create unique index plan_requests_one_open on public.plan_requests (user_id, plan) where status = 'open';

alter table public.plan_requests enable row level security;
create policy plan_requests_insert_own on public.plan_requests for insert to authenticated
  with check (user_id = auth.uid() and status = 'open' and not public.is_suspended());
create policy plan_requests_read on public.plan_requests for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

revoke all on public.plan_requests from anon, authenticated;
grant select on public.plan_requests to authenticated;
grant insert (plan, message) on public.plan_requests to authenticated;

create or replace function public.admin_close_plan_request(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public._require_admin();
begin
  update public.plan_requests set status = 'done' where id = p_request_id and status = 'open';
  if not found then
    raise exception 'Request not found or already closed' using errcode = 'P0002';
  end if;
  insert into public.admin_audit_log (admin_id, action, target_type, target_id)
  values (v_admin, 'plan_request.close', 'plan_request', p_request_id);
end;
$$;
revoke execute on function public.admin_close_plan_request(uuid) from public, anon;
grant execute on function public.admin_close_plan_request(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Manual grants (early testers, manual payments).
-- ---------------------------------------------------------------------------
create or replace function public.admin_set_plan(p_user_id uuid, p_plan text, p_months integer, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public._require_admin();
  v_end timestamptz;
begin
  if p_plan not in ('free', 'basic', 'pro') then
    raise exception 'Choose free, basic or pro';
  end if;
  if p_plan <> 'free' and (p_months is null or p_months not between 1 and 36) then
    raise exception 'Choose between 1 and 36 months';
  end if;
  if not exists (select 1 from public.profiles_public p where p.id = p_user_id) then
    raise exception 'User not found' using errcode = 'P0002';
  end if;
  if p_plan = 'pro' and public._plan_of(p_user_id) <> 'pro' and public.pro_seats_left() <= 0 then
    raise exception 'PRO_SEATS_FULL: All % Pro seats are taken.', public.pro_seat_limit();
  end if;

  v_end := case when p_plan = 'free' then null else now() + make_interval(months => p_months) end;

  insert into public.entitlements (user_id, plan, status, current_period_end, provider_sub_id)
  values (p_user_id, p_plan, 'active', v_end, null)
  on conflict (user_id) do update
    set plan = excluded.plan,
        status = 'active',
        current_period_end = excluded.current_period_end,
        provider_sub_id = null;

  update public.plan_requests
     set status = 'done'
   where user_id = p_user_id and status = 'open' and (p_plan = 'pro' or plan = p_plan);

  insert into public.admin_audit_log (admin_id, action, target_type, target_id, note)
  values (v_admin, 'plan.set', 'user', p_user_id,
          left(p_plan || case when p_plan = 'free' then '' else ' for ' || p_months || ' months' end
               || coalesce(': ' || nullif(trim(p_note), ''), ''), 2000));

  perform public._notify(p_user_id, 'plan_changed',
    case when p_plan = 'free' then 'Your plan is now Free' else 'Your ' || initcap(p_plan) || ' plan is active' end,
    case when p_plan = 'free' then 'Paid features are switched off. Your data and leases are unchanged.'
         else 'Active until ' || to_char(v_end, 'FMDD Mon YYYY') || '.' end,
    '/settings');

  perform public.enforce_plan_expiry(p_user_id);
end;
$$;
revoke execute on function public.admin_set_plan(uuid, text, integer, text) from public, anon;
grant execute on function public.admin_set_plan(uuid, text, integer, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Payment webhook inbox. Written only by the billing-webhook Edge Function (service
-- role); the primary key de-duplicates provider retries.
-- ---------------------------------------------------------------------------
create table public.webhook_events (
  provider text not null check (char_length(provider) between 1 and 40),
  event_id text not null check (char_length(event_id) between 1 and 200),
  received_at timestamptz not null default now(),
  payload jsonb not null,
  processed_at timestamptz,
  primary key (provider, event_id)
);
alter table public.webhook_events enable row level security;
revoke all on public.webhook_events from anon, authenticated;
grant select, insert, update on public.webhook_events to service_role;
