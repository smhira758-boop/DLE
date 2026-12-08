-- Digital Land Economy — authorization helpers, guard triggers, RLS and grants.
--
-- Model:
--   * Clients (roles anon / authenticated) read and write through RLS.
--   * Guard triggers stop clients from changing protected columns directly
--     (status, review flags, admin fields). Those changes only happen inside
--     SECURITY DEFINER workflow functions (next migration), which check the
--     caller themselves. Inside those functions current_user is the owner,
--     which is how the guards tell trusted code paths apart.
--   * Admin rights come only from public.admin_users, which has no write policy.

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.is_client_context()
returns boolean
language sql
stable
set search_path = ''
as $$
  select current_user in ('anon', 'authenticated');
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admin_users a where a.user_id = auth.uid());
$$;

create or replace function public.is_suspended()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.suspended_at is not null
  );
$$;

create or replace function public.is_project_owner(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.projects p where p.id = p_project_id and p.creator_id = auth.uid()
  );
$$;

create or replace function public.project_is_editable(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.projects p
    where p.id = p_project_id
      and p.creator_id = auth.uid()
      and p.status in ('draft', 'changes_requested')
  ) and not public.is_suspended();
$$;

-- Can the current user see this project at all (public, owner, admin, or a
-- party who applied to / leases it)?
create or replace function public.can_view_project(p_project_id uuid)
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
        p.status = 'published'
        or p.creator_id = auth.uid()
        or public.is_admin()
        or exists (select 1 from public.applications a where a.project_id = p.id and a.operator_id = auth.uid())
        or exists (select 1 from public.leases l where l.project_id = p.id and l.operator_id = auth.uid())
      )
  );
$$;

create or replace function public.is_lease_party(p_lease_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.leases l
    where l.id = p_lease_id and auth.uid() in (l.creator_id, l.operator_id)
  );
$$;

-- Safely extract the project id from a storage path "<user_id>/<project_id>/<file>".
create or replace function public.storage_path_project(p_name text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_part text := split_part(p_name, '/', 2);
begin
  if v_part ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    return v_part::uuid;
  end if;
  return null;
end;
$$;

-- ---------------------------------------------------------------------------
-- New auth user -> profile. Account type comes from sign-up metadata, but only
-- the two public types are accepted. Admin rights are NEVER derived from metadata.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_type text := coalesce(new.raw_user_meta_data ->> 'account_type', 'operator');
begin
  if v_type not in ('creator', 'operator') then
    v_type := 'operator';
  end if;
  insert into public.profiles (id, full_name, account_type)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120),
    v_type::public.account_type
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Guard triggers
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
       or new.created_at is distinct from old.created_at then
      raise exception 'These profile fields cannot be changed' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_update();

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
create trigger projects_guard before insert or update on public.projects
  for each row execute function public.guard_project_write();

create or replace function public.guard_metric_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_client_context() then
    -- Anything a creator writes is, by definition, creator reported.
    new.evidence_status := 'creator_reported';
    new.reviewed_by := null;
    new.reviewed_at := null;
  end if;
  return new;
end;
$$;
create trigger project_metrics_guard before insert or update on public.project_metrics
  for each row execute function public.guard_metric_write();

create or replace function public.guard_evidence_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_client_context() then
    new.review_status := 'pending';
    new.review_note := null;
    new.reviewer_id := null;
    new.reviewed_at := null;
  end if;
  return new;
end;
$$;
create trigger project_evidence_guard before insert on public.project_evidence
  for each row execute function public.guard_evidence_insert();

create or replace function public.guard_application_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_client_context() then
    new.status := 'pending';
    new.decision_note := null;
    new.decided_at := null;
  end if;
  return new;
end;
$$;
create trigger applications_guard before insert on public.applications
  for each row execute function public.guard_application_insert();

create or replace function public.guard_report_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_client_context() then
    new.status := 'open';
    new.admin_notes := null;
    new.handled_by := null;
  end if;
  return new;
end;
$$;
create trigger reports_guard before insert on public.reports
  for each row execute function public.guard_report_insert();

-- Only one open lease per project unless the project explicitly allows several.
-- Locks the project row so concurrent acceptances serialize.
create or replace function public.guard_lease_conflict()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_multi boolean;
begin
  if new.status not in ('coordinating', 'handover', 'active') then
    return new;
  end if;
  select p.allow_multiple_operators into v_multi
    from public.projects p where p.id = new.project_id for update;
  if not coalesce(v_multi, false) and exists (
    select 1 from public.leases l
    where l.project_id = new.project_id
      and l.id <> new.id
      and l.status in ('coordinating', 'handover', 'active')
  ) then
    raise exception 'This project already has an open lease record' using errcode = '23505';
  end if;
  return new;
end;
$$;
create trigger leases_conflict_guard before insert or update of status on public.leases
  for each row execute function public.guard_lease_conflict();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.admin_users enable row level security;
alter table public.projects enable row level security;
alter table public.project_media enable row level security;
alter table public.project_evidence enable row level security;
alter table public.project_metrics enable row level security;
alter table public.lease_terms enable row level security;
alter table public.project_reviews enable row level security;
alter table public.saved_projects enable row level security;
alter table public.applications enable row level security;
alter table public.leases enable row level security;
alter table public.lease_agreements enable row level security;
alter table public.lease_handover_items enable row level security;
alter table public.lease_events enable row level security;
alter table public.reports enable row level security;
alter table public.notifications enable row level security;
alter table public.admin_audit_log enable row level security;

-- profiles: public directory fields only (no email/contact data lives here)
create policy profiles_read on public.profiles for select to anon, authenticated using (true);
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- admin_users: a user may only learn whether they themselves are an admin;
-- administrators can see the whole allowlist. Nobody can write to it via the API.
create policy admin_users_read on public.admin_users for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- projects
create policy projects_read on public.projects for select to anon, authenticated
  using (status = 'published' or creator_id = auth.uid() or public.can_view_project(id));
create policy projects_insert_own on public.projects for insert to authenticated
  with check (creator_id = auth.uid() and not public.is_suspended());
create policy projects_update_own on public.projects for update to authenticated
  using (creator_id = auth.uid() and not public.is_suspended())
  with check (creator_id = auth.uid());
create policy projects_delete_draft on public.projects for delete to authenticated
  using (creator_id = auth.uid() and status = 'draft' and submitted_at is null);

-- project media (rows; files are protected by storage policies)
create policy project_media_read on public.project_media for select to anon, authenticated
  using (public.can_view_project(project_id));
create policy project_media_insert on public.project_media for insert to authenticated
  with check (
    public.project_is_editable(project_id)
    and split_part(file_path, '/', 1) = auth.uid()::text
    and public.storage_path_project(file_path) = project_id
  );
create policy project_media_update on public.project_media for update to authenticated
  using (public.project_is_editable(project_id))
  with check (public.project_is_editable(project_id) and split_part(file_path, '/', 1) = auth.uid()::text
    and public.storage_path_project(file_path) = project_id);
create policy project_media_delete on public.project_media for delete to authenticated
  using (public.project_is_editable(project_id));

-- private ownership evidence: owner and admins only
create policy project_evidence_read on public.project_evidence for select to authenticated
  using (public.is_project_owner(project_id) or public.is_admin());
create policy project_evidence_insert on public.project_evidence for insert to authenticated
  with check (
    public.project_is_editable(project_id)
    and split_part(storage_path, '/', 1) = auth.uid()::text
    and public.storage_path_project(storage_path) = project_id
  );
create policy project_evidence_delete on public.project_evidence for delete to authenticated
  using (public.project_is_editable(project_id) and review_status = 'pending');

-- metrics
create policy project_metrics_read on public.project_metrics for select to anon, authenticated
  using (public.can_view_project(project_id));
create policy project_metrics_insert on public.project_metrics for insert to authenticated
  with check (public.project_is_editable(project_id));
create policy project_metrics_update on public.project_metrics for update to authenticated
  using (public.project_is_editable(project_id)) with check (public.project_is_editable(project_id));
create policy project_metrics_delete on public.project_metrics for delete to authenticated
  using (public.project_is_editable(project_id));

-- lease terms (listing terms)
create policy lease_terms_read on public.lease_terms for select to anon, authenticated
  using (public.can_view_project(project_id));
create policy lease_terms_insert on public.lease_terms for insert to authenticated
  with check (public.project_is_editable(project_id));
create policy lease_terms_update on public.lease_terms for update to authenticated
  using (public.project_is_editable(project_id)) with check (public.project_is_editable(project_id));
create policy lease_terms_delete on public.lease_terms for delete to authenticated
  using (public.project_is_editable(project_id));

-- moderation history: visible to the listing owner and admins
create policy project_reviews_read on public.project_reviews for select to authenticated
  using (public.is_project_owner(project_id) or public.is_admin());

-- saved projects
create policy saved_projects_read_own on public.saved_projects for select to authenticated
  using (user_id = auth.uid());
create policy saved_projects_insert_own on public.saved_projects for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.projects p where p.id = project_id and p.status = 'published')
  );
create policy saved_projects_delete_own on public.saved_projects for delete to authenticated
  using (user_id = auth.uid());

-- applications: the applicant, the receiving creator and admins can read.
-- Status changes only happen through workflow functions.
create policy applications_read on public.applications for select to authenticated
  using (operator_id = auth.uid() or public.is_project_owner(project_id) or public.is_admin());
create policy applications_insert_own on public.applications for insert to authenticated
  with check (
    operator_id = auth.uid()
    and not public.is_suspended()
    and exists (
      select 1 from public.projects p
      where p.id = project_id and p.status = 'published' and p.creator_id <> auth.uid()
    )
  );

-- leases and their records: the two parties and admins only, read-only from clients
create policy leases_read on public.leases for select to authenticated
  using (auth.uid() in (creator_id, operator_id) or public.is_admin());
create policy lease_agreements_read on public.lease_agreements for select to authenticated
  using (public.is_lease_party(lease_id) or public.is_admin());
create policy lease_handover_items_read on public.lease_handover_items for select to authenticated
  using (public.is_lease_party(lease_id) or public.is_admin());
create policy lease_events_read on public.lease_events for select to authenticated
  using (public.is_lease_party(lease_id) or public.is_admin());

-- reports: anyone signed in may file one; only admins read them
create policy reports_insert_own on public.reports for insert to authenticated
  with check (
    reporter_id = auth.uid()
    and exists (select 1 from public.projects p where p.id = project_id and p.status = 'published')
  );
create policy reports_admin_read on public.reports for select to authenticated
  using (public.is_admin());

-- notifications: own only (marking read goes through a function)
create policy notifications_read_own on public.notifications for select to authenticated
  using (user_id = auth.uid());

-- audit log: admins only
create policy admin_audit_log_read on public.admin_audit_log for select to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------------
-- Grants. Start from nothing, then grant exactly what the policies above need.
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;

grant select on public.profiles, public.projects, public.project_media, public.project_metrics,
  public.lease_terms, public.marketplace_listings to anon, authenticated;

grant update (full_name, account_type, headline, bio, avatar_url, website_url, onboarded_at)
  on public.profiles to authenticated;
grant select on public.admin_users to authenticated;
grant insert, update, delete on public.projects to authenticated;
grant insert, update, delete on public.project_media to authenticated;
grant select, insert, delete on public.project_evidence to authenticated;
grant insert, update, delete on public.project_metrics to authenticated;
grant insert, update, delete on public.lease_terms to authenticated;
grant select on public.project_reviews to authenticated;
grant select, insert, delete on public.saved_projects to authenticated;
grant select, insert on public.applications to authenticated;
grant select on public.leases, public.lease_agreements, public.lease_handover_items,
  public.lease_events to authenticated;
grant select, insert on public.reports to authenticated;
grant select on public.notifications to authenticated;
grant select on public.admin_audit_log to authenticated;

-- Helper functions are callable by policies; keep them off the anonymous API
-- surface where they would leak nothing anyway, but be explicit.
revoke execute on function public.is_admin() from public;
revoke execute on function public.is_suspended() from public;
revoke execute on function public.is_project_owner(uuid) from public;
revoke execute on function public.project_is_editable(uuid) from public;
revoke execute on function public.can_view_project(uuid) from public;
revoke execute on function public.is_lease_party(uuid) from public;
revoke execute on function public.handle_new_user() from public;
revoke execute on function public.guard_lease_conflict() from public;
grant execute on function public.is_admin(), public.is_suspended(), public.is_project_owner(uuid),
  public.project_is_editable(uuid), public.can_view_project(uuid), public.is_lease_party(uuid)
  to anon, authenticated;
