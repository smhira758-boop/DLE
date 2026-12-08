-- Digital Land Economy — core schema
-- Tables, types, constraints and indexes. Security (RLS) lives in the next migration.

create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.account_type as enum ('creator', 'operator');
create type public.project_category as enum ('saas', 'web_app', 'tool');
create type public.project_stage as enum ('functional_prelaunch', 'launched_pre_revenue', 'launched_revenue');
create type public.project_status as enum (
  'draft', 'pending_review', 'changes_requested', 'published', 'rejected', 'paused', 'archived'
);
create type public.media_type as enum ('image', 'video');
create type public.evidence_type as enum (
  'domain_registrar', 'hosting_account', 'code_repository', 'payment_dashboard',
  'app_store_console', 'analytics_account', 'other'
);
create type public.review_status as enum ('pending', 'reviewed', 'rejected');
create type public.pricing_model as enum ('fixed', 'revenue_share', 'hybrid');
create type public.payment_interval as enum ('monthly', 'quarterly', 'annually');
create type public.metric_key as enum ('users', 'monthly_visitors', 'monthly_revenue', 'monthly_expenses');
create type public.metric_evidence as enum ('creator_reported', 'evidence_reviewed');
create type public.application_status as enum ('pending', 'accepted', 'declined', 'withdrawn');
create type public.lease_status as enum ('coordinating', 'handover', 'active', 'completed', 'terminated', 'cancelled');
create type public.agreement_status as enum ('draft', 'acknowledged', 'superseded');
create type public.report_reason as enum (
  'misleading_information', 'ownership_concern', 'suspected_fraud', 'prohibited_content', 'other'
);
create type public.report_status as enum ('open', 'reviewing', 'resolved', 'dismissed');

-- ---------------------------------------------------------------------------
-- Shared trigger: updated_at
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Profiles (public-facing; never stores email, phone or identity documents)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  account_type public.account_type not null default 'operator',
  headline text check (char_length(headline) <= 160),
  bio text check (char_length(bio) <= 2000),
  avatar_url text check (avatar_url is null or avatar_url ~* '^https://'),
  website_url text check (website_url is null or website_url ~* '^https?://'),
  onboarded_at timestamptz,
  suspended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Admin allowlist. No RLS write policy exists for this table: rows can only be
-- added with the service role or the SQL editor (see README).
create table public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  note text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Projects
-- ---------------------------------------------------------------------------
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 3 and 90),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 120),
  tagline text not null default '' check (char_length(tagline) <= 160),
  description text not null default '' check (char_length(description) <= 6000),
  category public.project_category not null,
  project_stage public.project_stage not null,
  website_url text check (website_url is null or website_url ~* '^https?://'),
  demo_url text check (demo_url is null or demo_url ~* '^https?://'),
  tech_stack text[] not null default '{}' check (cardinality(tech_stack) <= 20),
  target_audience text check (char_length(target_audience) <= 1000),
  operating_tasks text check (char_length(operating_tasks) <= 3000),
  required_skills text[] not null default '{}' check (cardinality(required_skills) <= 20),
  time_commitment text check (char_length(time_commitment) <= 200),
  handover_support text check (char_length(handover_support) <= 2000),
  operating_costs text check (char_length(operating_costs) <= 2000),
  allow_multiple_operators boolean not null default false,
  status public.project_status not null default 'draft',
  ownership_evidence_reviewed boolean not null default false,
  paused_by_admin boolean not null default false,
  is_demo boolean not null default false,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index projects_status_published_idx on public.projects (status, published_at desc);
create index projects_creator_idx on public.projects (creator_id, updated_at desc);
create index projects_category_idx on public.projects (category) where status = 'published';
create index projects_title_trgm_idx on public.projects using gin (title extensions.gin_trgm_ops);
create index projects_description_trgm_idx on public.projects using gin (description extensions.gin_trgm_ops);

create trigger projects_updated_at before update on public.projects
  for each row execute function public.set_updated_at();

create table public.project_media (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  file_path text not null unique check (char_length(file_path) <= 400),
  media_type public.media_type not null,
  caption text check (char_length(caption) <= 200),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index project_media_project_idx on public.project_media (project_id, sort_order);

create table public.project_evidence (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  storage_path text not null unique check (char_length(storage_path) <= 400),
  file_name text not null check (char_length(file_name) <= 200),
  evidence_type public.evidence_type not null,
  description text check (char_length(description) <= 1000),
  review_status public.review_status not null default 'pending',
  review_note text check (char_length(review_note) <= 2000),
  reviewer_id uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index project_evidence_project_idx on public.project_evidence (project_id);

create table public.project_metrics (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  metric public.metric_key not null,
  value numeric(14, 2) not null check (value >= 0),
  currency text check (currency is null or currency ~ '^[A-Z]{3}$'),
  period_note text check (char_length(period_note) <= 200),
  evidence_status public.metric_evidence not null default 'creator_reported',
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, metric)
);
create trigger project_metrics_updated_at before update on public.project_metrics
  for each row execute function public.set_updated_at();

create table public.lease_terms (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null unique references public.projects (id) on delete cascade,
  pricing_model public.pricing_model not null,
  amount numeric(12, 2) check (amount is null or amount > 0),
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  payment_interval public.payment_interval,
  revenue_share_percent numeric(5, 2) check (revenue_share_percent is null or (revenue_share_percent > 0 and revenue_share_percent <= 100)),
  revenue_definition text check (char_length(revenue_definition) <= 1500),
  available_durations integer[] not null default '{}' check (available_durations <@ array[1, 3, 6, 12]),
  allows_custom_duration boolean not null default false,
  custom_duration_note text check (char_length(custom_duration_note) <= 300),
  included_expenses text check (char_length(included_expenses) <= 1500),
  excluded_expenses text check (char_length(excluded_expenses) <= 1500),
  included_services text check (char_length(included_services) <= 1500),
  conditions text check (char_length(conditions) <= 3000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint lease_terms_fixed_complete check (
    pricing_model = 'revenue_share' or (amount is not null and payment_interval is not null)
  ),
  constraint lease_terms_share_complete check (
    pricing_model = 'fixed' or (revenue_share_percent is not null and coalesce(revenue_definition, '') <> '')
  ),
  constraint lease_terms_duration_present check (
    cardinality(available_durations) > 0 or allows_custom_duration
  )
);
create index lease_terms_amount_idx on public.lease_terms (amount);
create trigger lease_terms_updated_at before update on public.lease_terms
  for each row execute function public.set_updated_at();

create table public.project_reviews (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null check (action in (
    'submitted', 'withdrawn', 'approved', 'changes_requested', 'rejected',
    'paused', 'unpaused', 'archived', 'creator_paused', 'creator_resumed', 'unpublished'
  )),
  note text check (char_length(note) <= 2000),
  created_at timestamptz not null default now()
);
create index project_reviews_project_idx on public.project_reviews (project_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Operators: saved projects and applications
-- ---------------------------------------------------------------------------
create table public.saved_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, project_id)
);
create index saved_projects_project_idx on public.saved_projects (project_id);

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  operator_id uuid not null references public.profiles (id) on delete cascade,
  introduction text not null check (char_length(introduction) between 20 and 1500),
  experience text not null check (char_length(experience) between 20 and 3000),
  operating_plan text not null check (char_length(operating_plan) between 20 and 4000),
  availability text not null check (char_length(availability) between 2 and 200),
  intended_improvements text check (char_length(intended_improvements) <= 3000),
  message text check (char_length(message) <= 2000),
  proposed_duration_months integer check (proposed_duration_months is null or proposed_duration_months between 1 and 60),
  proposed_duration_note text check (char_length(proposed_duration_note) <= 300),
  status public.application_status not null default 'pending',
  decision_note text check (char_length(decision_note) <= 1500),
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- One live application per operator per project (withdrawn ones may be re-submitted).
create unique index applications_one_live_per_operator
  on public.applications (project_id, operator_id) where status <> 'withdrawn';
create index applications_operator_idx on public.applications (operator_id, created_at desc);
create index applications_project_status_idx on public.applications (project_id, status);
create trigger applications_updated_at before update on public.applications
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Leases (coordination records — not payment instruments or executed contracts)
-- ---------------------------------------------------------------------------
create table public.leases (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete restrict,
  application_id uuid unique references public.applications (id) on delete set null,
  creator_id uuid not null references public.profiles (id) on delete restrict,
  operator_id uuid not null references public.profiles (id) on delete restrict,
  status public.lease_status not null default 'coordinating',
  start_date date,
  end_date date,
  duration_months integer check (duration_months is null or duration_months between 1 and 60),
  duration_note text check (char_length(duration_note) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint leases_distinct_parties check (creator_id <> operator_id),
  constraint leases_dates_ordered check (end_date is null or start_date is null or end_date >= start_date)
);
create index leases_project_idx on public.leases (project_id, status);
create index leases_creator_idx on public.leases (creator_id, updated_at desc);
create index leases_operator_idx on public.leases (operator_id, updated_at desc);
create trigger leases_updated_at before update on public.leases
  for each row execute function public.set_updated_at();

create table public.lease_agreements (
  id uuid primary key default gen_random_uuid(),
  lease_id uuid not null references public.leases (id) on delete cascade,
  version integer not null check (version >= 1),
  terms_snapshot jsonb not null,
  agreement_status public.agreement_status not null default 'draft',
  creator_acknowledged_at timestamptz,
  operator_acknowledged_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (lease_id, version)
);
create unique index lease_agreements_one_current
  on public.lease_agreements (lease_id) where agreement_status <> 'superseded';
create trigger lease_agreements_updated_at before update on public.lease_agreements
  for each row execute function public.set_updated_at();

create table public.lease_handover_items (
  id uuid primary key default gen_random_uuid(),
  lease_id uuid not null references public.leases (id) on delete cascade,
  title text not null check (char_length(title) between 2 and 140),
  description text check (char_length(description) <= 600),
  sort_order integer not null default 0,
  completed_at timestamptz,
  completed_by uuid references public.profiles (id) on delete set null,
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index lease_handover_items_lease_idx on public.lease_handover_items (lease_id, sort_order);
create trigger lease_handover_items_updated_at before update on public.lease_handover_items
  for each row execute function public.set_updated_at();

create table public.lease_events (
  id uuid primary key default gen_random_uuid(),
  lease_id uuid not null references public.leases (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  event_type text not null check (event_type in (
    'application_accepted', 'lease_created', 'terms_updated', 'terms_acknowledged',
    'terms_fully_acknowledged', 'dates_updated', 'handover_started', 'handover_item_completed',
    'handover_item_reopened', 'handover_item_added', 'handover_checklist_completed',
    'handover_completed', 'status_updated', 'note_added'
  )),
  description text not null check (char_length(description) <= 2000),
  created_at timestamptz not null default now()
);
create index lease_events_lease_idx on public.lease_events (lease_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Trust & safety
-- ---------------------------------------------------------------------------
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  reason public.report_reason not null,
  details text not null check (char_length(details) between 10 and 3000),
  status public.report_status not null default 'open',
  admin_notes text check (char_length(admin_notes) <= 4000),
  handled_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index reports_one_open_per_reporter
  on public.reports (reporter_id, project_id) where status in ('open', 'reviewing');
create index reports_status_idx on public.reports (status, created_at desc);
create trigger reports_updated_at before update on public.reports
  for each row execute function public.set_updated_at();

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (char_length(type) <= 60),
  title text not null check (char_length(title) <= 160),
  message text not null check (char_length(message) <= 600),
  link text check (link is null or link ~ '^/'),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

create table public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references public.profiles (id) on delete set null,
  action text not null,
  target_type text not null,
  target_id uuid,
  note text,
  created_at timestamptz not null default now()
);
create index admin_audit_log_created_idx on public.admin_audit_log (created_at desc);

-- ---------------------------------------------------------------------------
-- Marketplace read model (respects RLS of underlying tables)
-- ---------------------------------------------------------------------------
create view public.marketplace_listings with (security_invoker = true) as
select
  p.id,
  p.slug,
  p.title,
  p.tagline,
  p.description,
  p.category,
  p.project_stage,
  p.ownership_evidence_reviewed,
  p.is_demo,
  p.published_at,
  p.created_at,
  p.creator_id,
  t.pricing_model,
  t.amount,
  t.currency,
  t.payment_interval,
  t.revenue_share_percent,
  t.available_durations,
  t.allows_custom_duration,
  (
    select m.file_path from public.project_media m
    where m.project_id = p.id and m.media_type = 'image'
    order by m.sort_order, m.created_at
    limit 1
  ) as cover_path
from public.projects p
join public.lease_terms t on t.project_id = p.id
where p.status = 'published';
