-- Digital Land Economy — workflow functions.
-- Every function re-checks who is calling. Clients cannot perform these state
-- changes any other way (see guard triggers in the security migration).

-- ---------------------------------------------------------------------------
-- Internal helpers (not exposed to clients)
-- ---------------------------------------------------------------------------
create or replace function public._notify(
  p_user_id uuid, p_type text, p_title text, p_message text, p_link text
) returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, type, title, message, link)
  values (p_user_id, p_type, left(p_title, 160), left(p_message, 600), p_link);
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
  if exists (select 1 from public.profiles p where p.id = v_uid and p.suspended_at is not null) then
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
  if v_uid is null or not exists (select 1 from public.admin_users a where a.user_id = v_uid) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  return v_uid;
end;
$$;

create or replace function public._lease_event(
  p_lease_id uuid, p_actor uuid, p_type text, p_description text
) returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.lease_events (lease_id, actor_id, event_type, description)
  values (p_lease_id, p_actor, p_type, left(p_description, 2000));
$$;

-- ---------------------------------------------------------------------------
-- Creator: submit, withdraw, pause, resume, unpublish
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

  perform public._notify(a.user_id, 'listing_submitted', 'Listing awaiting review',
    'A listing was submitted for review: ' || v_project.title, '/admin/projects/' || p_project_id)
  from public.admin_users a;
end;
$$;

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

  if p_action = 'pause' and v_project.status = 'published' then
    v_next := 'paused'; v_log := 'creator_paused';
  elsif p_action = 'resume' and v_project.status = 'paused' and not v_project.paused_by_admin then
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
-- Admin: moderation
-- ---------------------------------------------------------------------------
create or replace function public.admin_review_project(p_project_id uuid, p_action text, p_note text default null)
returns public.project_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public._require_admin();
  v_project public.projects;
  v_next public.project_status;
  v_log text;
  v_title text;
  v_msg text;
begin
  select * into v_project from public.projects where id = p_project_id for update;
  if not found then
    raise exception 'Project not found' using errcode = 'P0002';
  end if;

  if p_action in ('request_changes', 'reject') and char_length(coalesce(trim(p_note), '')) < 5 then
    raise exception 'Please include a note for the creator';
  end if;

  if p_action = 'approve' and v_project.status = 'pending_review' then
    if not exists (
      select 1 from public.project_evidence e
      where e.project_id = p_project_id and e.review_status = 'reviewed'
    ) then
      raise exception 'Mark at least one ownership evidence item as reviewed before approving';
    end if;
    v_next := 'published'; v_log := 'approved';
    v_title := 'Your listing is live';
    v_msg := v_project.title || ' was approved and is now visible in the marketplace.';
  elsif p_action = 'request_changes' and v_project.status = 'pending_review' then
    v_next := 'changes_requested'; v_log := 'changes_requested';
    v_title := 'Changes requested';
    v_msg := 'A reviewer asked for changes to ' || v_project.title || '.';
  elsif p_action = 'reject' and v_project.status = 'pending_review' then
    v_next := 'rejected'; v_log := 'rejected';
    v_title := 'Listing not approved';
    v_msg := v_project.title || ' was not approved. See the reviewer note for details.';
  elsif p_action = 'pause' and v_project.status = 'published' then
    v_next := 'paused'; v_log := 'paused';
    v_title := 'Listing paused by moderation';
    v_msg := v_project.title || ' was paused by the moderation team.';
  elsif p_action = 'unpause' and v_project.status = 'paused' then
    v_next := 'published'; v_log := 'unpaused';
    v_title := 'Listing visible again';
    v_msg := v_project.title || ' is visible in the marketplace again.';
  elsif p_action = 'archive' and v_project.status <> 'archived' then
    v_next := 'archived'; v_log := 'archived';
    v_title := 'Listing archived';
    v_msg := v_project.title || ' was archived by the moderation team.';
  else
    raise exception 'Action % is not available for a listing in status %', p_action, v_project.status;
  end if;

  update public.projects
     set status = v_next,
         reviewed_at = case when p_action in ('approve', 'request_changes', 'reject') then now() else reviewed_at end,
         published_at = case when p_action = 'approve' then coalesce(published_at, now()) else published_at end,
         ownership_evidence_reviewed = case when p_action = 'approve' then true else ownership_evidence_reviewed end,
         paused_by_admin = case when p_action = 'pause' then true when p_action = 'unpause' then false else paused_by_admin end
   where id = p_project_id;

  insert into public.project_reviews (project_id, actor_id, action, note)
  values (p_project_id, v_admin, v_log, nullif(trim(p_note), ''));
  insert into public.admin_audit_log (admin_id, action, target_type, target_id, note)
  values (v_admin, 'project.' || p_action, 'project', p_project_id, nullif(trim(p_note), ''));

  perform public._notify(v_project.creator_id, 'listing_' || v_log, v_title, v_msg,
    '/creator/projects/' || p_project_id);
  return v_next;
end;
$$;

create or replace function public.admin_review_evidence(p_evidence_id uuid, p_status public.review_status, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public._require_admin();
  v_project_id uuid;
begin
  update public.project_evidence
     set review_status = p_status,
         review_note = nullif(trim(p_note), ''),
         reviewer_id = case when p_status = 'pending' then null else v_admin end,
         reviewed_at = case when p_status = 'pending' then null else now() end
   where id = p_evidence_id
  returning project_id into v_project_id;
  if v_project_id is null then
    raise exception 'Evidence not found' using errcode = 'P0002';
  end if;
  insert into public.admin_audit_log (admin_id, action, target_type, target_id, note)
  values (v_admin, 'evidence.' || p_status, 'project_evidence', p_evidence_id, nullif(trim(p_note), ''));
end;
$$;

create or replace function public.admin_set_metric_evidence(p_metric_id uuid, p_status public.metric_evidence)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public._require_admin();
begin
  update public.project_metrics
     set evidence_status = p_status,
         reviewed_by = case when p_status = 'evidence_reviewed' then v_admin else null end,
         reviewed_at = case when p_status = 'evidence_reviewed' then now() else null end
   where id = p_metric_id;
  if not found then
    raise exception 'Metric not found' using errcode = 'P0002';
  end if;
  insert into public.admin_audit_log (admin_id, action, target_type, target_id)
  values (v_admin, 'metric.' || p_status, 'project_metric', p_metric_id);
end;
$$;

create or replace function public.admin_update_report(p_report_id uuid, p_status public.report_status, p_admin_notes text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public._require_admin();
begin
  update public.reports
     set status = p_status,
         admin_notes = coalesce(nullif(trim(p_admin_notes), ''), admin_notes),
         handled_by = v_admin
   where id = p_report_id;
  if not found then
    raise exception 'Report not found' using errcode = 'P0002';
  end if;
  insert into public.admin_audit_log (admin_id, action, target_type, target_id, note)
  values (v_admin, 'report.' || p_status, 'report', p_report_id, nullif(trim(p_admin_notes), ''));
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
  if exists (select 1 from public.admin_users a where a.user_id = p_user_id) then
    raise exception 'Administrator accounts cannot be suspended here';
  end if;
  if p_suspend and char_length(coalesce(trim(p_reason), '')) < 5 then
    raise exception 'Please record a reason for the suspension';
  end if;

  update public.profiles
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

-- ---------------------------------------------------------------------------
-- Applications
-- ---------------------------------------------------------------------------
create or replace function public.notify_on_application()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_project public.projects;
begin
  select * into v_project from public.projects where id = new.project_id;
  perform public._notify(v_project.creator_id, 'application_received', 'New operator application',
    'Someone applied to operate ' || v_project.title || '.', '/creator/applications?project=' || new.project_id);
  return new;
end;
$$;
create trigger applications_notify after insert on public.applications
  for each row execute function public.notify_on_application();

create or replace function public.withdraw_application(p_application_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_user();
begin
  update public.applications
     set status = 'withdrawn', decided_at = now()
   where id = p_application_id and operator_id = v_uid and status = 'pending';
  if not found then
    raise exception 'Only your own pending applications can be withdrawn';
  end if;
end;
$$;

create or replace function public.decline_application(p_application_id uuid, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_user();
  v_app public.applications;
  v_project public.projects;
begin
  select * into v_app from public.applications where id = p_application_id for update;
  if not found then
    raise exception 'Application not found' using errcode = 'P0002';
  end if;
  select * into v_project from public.projects where id = v_app.project_id;
  if v_project.creator_id <> v_uid then
    raise exception 'Application not found' using errcode = 'P0002';
  end if;
  if v_app.status <> 'pending' then
    raise exception 'This application has already been decided';
  end if;

  update public.applications
     set status = 'declined', decided_at = now(), decision_note = nullif(trim(p_note), '')
   where id = p_application_id;

  perform public._notify(v_app.operator_id, 'application_declined', 'Application update',
    'Your application to operate ' || v_project.title || ' was not accepted.', '/operator/applications');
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
  if exists (select 1 from public.profiles p where p.id = v_app.operator_id and p.suspended_at is not null) then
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

-- ---------------------------------------------------------------------------
-- Lease workspace
-- ---------------------------------------------------------------------------
create or replace function public._require_lease_party(p_lease_id uuid, p_allow_closed boolean default false)
returns public.leases
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_user();
  v_lease public.leases;
begin
  select * into v_lease from public.leases where id = p_lease_id for update;
  if not found or v_uid not in (v_lease.creator_id, v_lease.operator_id) then
    raise exception 'Lease not found' using errcode = 'P0002';
  end if;
  if not p_allow_closed and v_lease.status in ('completed', 'terminated', 'cancelled') then
    raise exception 'This lease record is closed';
  end if;
  return v_lease;
end;
$$;

create or replace function public._other_party(p_lease public.leases, p_uid uuid)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case when p_uid = p_lease.creator_id then p_lease.operator_id else p_lease.creator_id end;
$$;

create or replace function public.update_lease_terms(p_lease_id uuid, p_terms jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lease public.leases := public._require_lease_party(p_lease_id);
  v_uid uuid := auth.uid();
  v_current public.lease_agreements;
  v_allowed text[] := array[
    'pricing_model', 'amount', 'currency', 'payment_interval', 'revenue_share_percent',
    'revenue_definition', 'duration_months', 'duration_note', 'included_expenses', 'excluded_expenses',
    'included_services', 'responsibilities', 'allowed_activities', 'support_arrangements',
    'handover_expectations', 'renewal_conditions', 'termination_conditions', 'other_conditions'
  ];
  v_key text;
  v_clean jsonb := '{}';
  v_next jsonb;
  v_version integer;
begin
  if jsonb_typeof(p_terms) <> 'object' then
    raise exception 'Terms must be an object';
  end if;
  for v_key in select jsonb_object_keys(p_terms) loop
    if not v_key = any (v_allowed) then
      raise exception 'Unknown term: %', v_key;
    end if;
    if jsonb_typeof(p_terms -> v_key) = 'string' and char_length(p_terms ->> v_key) > 3000 then
      raise exception 'Term % is too long', v_key;
    end if;
    v_clean := v_clean || jsonb_build_object(v_key, p_terms -> v_key);
  end loop;

  if v_clean ? 'pricing_model' and (v_clean ->> 'pricing_model') not in ('fixed', 'revenue_share', 'hybrid') then
    raise exception 'Invalid pricing model';
  end if;

  select * into v_current from public.lease_agreements
   where lease_id = p_lease_id and agreement_status <> 'superseded' for update;

  v_next := coalesce(v_current.terms_snapshot, '{}'::jsonb) || v_clean;
  if v_current.terms_snapshot is not null and v_next = v_current.terms_snapshot then
    return v_current.version;
  end if;

  update public.lease_agreements set agreement_status = 'superseded' where id = v_current.id;
  v_version := coalesce(v_current.version, 0) + 1;
  insert into public.lease_agreements (lease_id, version, terms_snapshot, agreement_status, created_by)
  values (p_lease_id, v_version, v_next, 'draft', v_uid);

  if v_clean ? 'duration_months' or v_clean ? 'duration_note' then
    update public.leases
       set duration_months = nullif(v_next ->> 'duration_months', '')::integer,
           duration_note = v_next ->> 'duration_note'
     where id = p_lease_id;
  end if;

  perform public._lease_event(p_lease_id, v_uid, 'terms_updated',
    'Terms record updated to version ' || v_version || '. Both parties need to acknowledge it again.');
  perform public._notify(public._other_party(v_lease, v_uid), 'lease_terms_updated', 'Lease terms updated',
    'The terms record for ' || coalesce(v_next ->> 'project_title', 'your lease') || ' changed.', '/leases/' || p_lease_id);
  return v_version;
end;
$$;

create or replace function public.acknowledge_lease_terms(p_lease_id uuid, p_version integer)
returns public.agreement_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lease public.leases := public._require_lease_party(p_lease_id);
  v_uid uuid := auth.uid();
  v_current public.lease_agreements;
begin
  select * into v_current from public.lease_agreements
   where lease_id = p_lease_id and agreement_status <> 'superseded' for update;
  if v_current.version <> p_version then
    raise exception 'The terms changed since you loaded them. Please review the latest version.';
  end if;

  if v_uid = v_lease.creator_id then
    update public.lease_agreements set creator_acknowledged_at = coalesce(creator_acknowledged_at, now())
     where id = v_current.id returning * into v_current;
  else
    update public.lease_agreements set operator_acknowledged_at = coalesce(operator_acknowledged_at, now())
     where id = v_current.id returning * into v_current;
  end if;

  perform public._lease_event(p_lease_id, v_uid, 'terms_acknowledged',
    'Acknowledged terms record version ' || v_current.version || '.');

  if v_current.creator_acknowledged_at is not null and v_current.operator_acknowledged_at is not null
     and v_current.agreement_status = 'draft' then
    update public.lease_agreements set agreement_status = 'acknowledged' where id = v_current.id;
    perform public._lease_event(p_lease_id, v_uid, 'terms_fully_acknowledged',
      'Both parties acknowledged terms record version ' || v_current.version || '.');
    perform public._notify(public._other_party(v_lease, v_uid), 'lease_terms_acknowledged',
      'Terms acknowledged by both parties', 'Both parties have acknowledged the current terms record.',
      '/leases/' || p_lease_id);
    return 'acknowledged';
  end if;

  perform public._notify(public._other_party(v_lease, v_uid), 'lease_terms_acknowledged',
    'Terms acknowledged', 'The other party acknowledged the current terms record.', '/leases/' || p_lease_id);
  return v_current.agreement_status;
end;
$$;

create or replace function public.update_lease_dates(p_lease_id uuid, p_start date, p_end date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lease public.leases := public._require_lease_party(p_lease_id);
begin
  if p_start is not null and p_end is not null and p_end < p_start then
    raise exception 'The end date must be on or after the start date';
  end if;
  update public.leases set start_date = p_start, end_date = p_end where id = p_lease_id;
  perform public._lease_event(p_lease_id, auth.uid(), 'dates_updated',
    'Intended dates set to ' || coalesce(to_char(p_start, 'YYYY-MM-DD'), 'not set') || ' to '
    || coalesce(to_char(p_end, 'YYYY-MM-DD'), 'not set') || '.');
  perform public._notify(public._other_party(v_lease, auth.uid()), 'lease_dates_updated',
    'Lease dates updated', 'The intended lease dates changed.', '/leases/' || p_lease_id);
end;
$$;

create or replace function public.update_lease_status(p_lease_id uuid, p_status public.lease_status, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lease public.leases := public._require_lease_party(p_lease_id);
  v_uid uuid := auth.uid();
  v_ack boolean;
  v_type text := 'status_updated';
  v_desc text;
begin
  if not (
    (v_lease.status = 'coordinating' and p_status in ('handover', 'cancelled'))
    or (v_lease.status = 'handover' and p_status in ('active', 'cancelled'))
    or (v_lease.status = 'active' and p_status in ('completed', 'terminated'))
  ) then
    raise exception 'A lease in status % cannot move to %', v_lease.status, p_status;
  end if;

  select exists (
    select 1 from public.lease_agreements a
    where a.lease_id = p_lease_id and a.agreement_status = 'acknowledged'
  ) into v_ack;
  if p_status in ('handover', 'active') and not v_ack then
    raise exception 'Both parties must acknowledge the current terms record first';
  end if;

  update public.leases
     set status = p_status,
         start_date = case when p_status = 'active' then coalesce(start_date, current_date) else start_date end
   where id = p_lease_id;

  if p_status = 'handover' then
    v_type := 'handover_started';
    v_desc := 'Handover started.';
  elsif p_status = 'active' then
    v_type := 'handover_completed';
    v_desc := 'Handover marked complete. The lease record is now active.';
  else
    v_desc := 'Lease status changed from ' || v_lease.status || ' to ' || p_status || '.';
  end if;
  if char_length(coalesce(trim(p_note), '')) > 0 then
    v_desc := v_desc || ' Note: ' || trim(p_note);
  end if;

  perform public._lease_event(p_lease_id, v_uid, v_type, v_desc);
  perform public._notify(public._other_party(v_lease, v_uid), 'lease_status_updated', 'Lease status updated',
    'A lease record moved to ' || p_status || '.', '/leases/' || p_lease_id);
end;
$$;

create or replace function public.set_handover_item(p_item_id uuid, p_completed boolean, p_notes text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item public.lease_handover_items;
  v_lease public.leases;
  v_uid uuid;
begin
  select * into v_item from public.lease_handover_items where id = p_item_id;
  if not found then
    raise exception 'Checklist item not found' using errcode = 'P0002';
  end if;
  v_lease := public._require_lease_party(v_item.lease_id);
  v_uid := auth.uid();

  update public.lease_handover_items
     set completed_at = case when p_completed then coalesce(completed_at, now()) else null end,
         completed_by = case when p_completed then coalesce(completed_by, v_uid) else null end,
         notes = case when p_notes is null then notes else nullif(trim(p_notes), '') end
   where id = p_item_id;

  if p_completed and v_item.completed_at is null then
    perform public._lease_event(v_item.lease_id, v_uid, 'handover_item_completed',
      'Checklist item completed: ' || v_item.title || '.');
    if not exists (
      select 1 from public.lease_handover_items i where i.lease_id = v_item.lease_id and i.completed_at is null
    ) then
      perform public._lease_event(v_item.lease_id, v_uid, 'handover_checklist_completed',
        'Every handover checklist item is complete.');
    end if;
  elsif not p_completed and v_item.completed_at is not null then
    perform public._lease_event(v_item.lease_id, v_uid, 'handover_item_reopened',
      'Checklist item reopened: ' || v_item.title || '.');
  end if;
end;
$$;

create or replace function public.add_handover_item(p_lease_id uuid, p_title text, p_description text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lease public.leases := public._require_lease_party(p_lease_id);
  v_id uuid;
begin
  insert into public.lease_handover_items (lease_id, title, description, sort_order)
  values (p_lease_id, trim(p_title), nullif(trim(p_description), ''),
          coalesce((select max(sort_order) from public.lease_handover_items where lease_id = p_lease_id), 0) + 10)
  returning id into v_id;
  perform public._lease_event(p_lease_id, auth.uid(), 'handover_item_added',
    'Checklist item added: ' || trim(p_title) || '.');
  return v_id;
end;
$$;

create or replace function public.add_lease_note(p_lease_id uuid, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lease public.leases := public._require_lease_party(p_lease_id, true);
begin
  if char_length(coalesce(trim(p_note), '')) < 2 then
    raise exception 'Note is empty';
  end if;
  perform public._lease_event(p_lease_id, auth.uid(), 'note_added', trim(p_note));
  perform public._notify(public._other_party(v_lease, auth.uid()), 'lease_note', 'New note on a lease record',
    left(trim(p_note), 140), '/leases/' || p_lease_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------------
create or replace function public.mark_notifications_read(p_ids uuid[] default null)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.notifications
     set read_at = now()
   where user_id = auth.uid()
     and read_at is null
     and (p_ids is null or id = any (p_ids));
$$;

-- ---------------------------------------------------------------------------
-- Execute permissions: internal helpers stay private; workflow functions are
-- for signed-in users only (each one checks the caller again).
-- ---------------------------------------------------------------------------
revoke execute on function public._notify(uuid, text, text, text, text) from public, anon, authenticated;
revoke execute on function public._require_user() from public, anon, authenticated;
revoke execute on function public._require_admin() from public, anon, authenticated;
revoke execute on function public._lease_event(uuid, uuid, text, text) from public, anon, authenticated;
revoke execute on function public._require_lease_party(uuid, boolean) from public, anon, authenticated;
revoke execute on function public._other_party(public.leases, uuid) from public, anon, authenticated;
revoke execute on function public.notify_on_application() from public, anon, authenticated;

revoke execute on function public.submit_project_for_review(uuid) from public, anon;
revoke execute on function public.set_project_visibility(uuid, text) from public, anon;
revoke execute on function public.admin_review_project(uuid, text, text) from public, anon;
revoke execute on function public.admin_review_evidence(uuid, public.review_status, text) from public, anon;
revoke execute on function public.admin_set_metric_evidence(uuid, public.metric_evidence) from public, anon;
revoke execute on function public.admin_update_report(uuid, public.report_status, text) from public, anon;
revoke execute on function public.admin_set_user_suspension(uuid, boolean, text) from public, anon;
revoke execute on function public.withdraw_application(uuid) from public, anon;
revoke execute on function public.decline_application(uuid, text) from public, anon;
revoke execute on function public.accept_application(uuid) from public, anon;
revoke execute on function public.update_lease_terms(uuid, jsonb) from public, anon;
revoke execute on function public.acknowledge_lease_terms(uuid, integer) from public, anon;
revoke execute on function public.update_lease_dates(uuid, date, date) from public, anon;
revoke execute on function public.update_lease_status(uuid, public.lease_status, text) from public, anon;
revoke execute on function public.set_handover_item(uuid, boolean, text) from public, anon;
revoke execute on function public.add_handover_item(uuid, text, text) from public, anon;
revoke execute on function public.add_lease_note(uuid, text) from public, anon;
revoke execute on function public.mark_notifications_read(uuid[]) from public, anon;

grant execute on function
  public.submit_project_for_review(uuid),
  public.set_project_visibility(uuid, text),
  public.admin_review_project(uuid, text, text),
  public.admin_review_evidence(uuid, public.review_status, text),
  public.admin_set_metric_evidence(uuid, public.metric_evidence),
  public.admin_update_report(uuid, public.report_status, text),
  public.admin_set_user_suspension(uuid, boolean, text),
  public.withdraw_application(uuid),
  public.decline_application(uuid, text),
  public.accept_application(uuid),
  public.update_lease_terms(uuid, jsonb),
  public.acknowledge_lease_terms(uuid, integer),
  public.update_lease_dates(uuid, date, date),
  public.update_lease_status(uuid, public.lease_status, text),
  public.set_handover_item(uuid, boolean, text),
  public.add_handover_item(uuid, text, text),
  public.add_lease_note(uuid, text),
  public.mark_notifications_read(uuid[])
to authenticated;
