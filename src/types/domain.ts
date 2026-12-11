export type Plan = "free" | "basic" | "pro";
export type EntitlementStatus = "active" | "trialing" | "past_due" | "paused" | "cancelled" | "expired";
export type ProjectCategory = "saas" | "web_app" | "tool";
export type ProjectStage = "functional_prelaunch" | "launched_pre_revenue" | "launched_revenue";
export type ProjectStatus =
  | "draft"
  | "pending_review"
  | "changes_requested"
  | "published"
  | "rejected"
  | "paused"
  | "archived";
export type MediaType = "image" | "video";
export type EvidenceType =
  | "domain_registrar"
  | "hosting_account"
  | "code_repository"
  | "payment_dashboard"
  | "app_store_console"
  | "analytics_account"
  | "other";
export type ReviewStatus = "pending" | "reviewed" | "rejected";
export type PricingModel = "fixed" | "revenue_share" | "hybrid";
export type PaymentInterval = "monthly" | "quarterly" | "annually";
export type MetricKey = "users" | "monthly_visitors" | "monthly_revenue" | "monthly_expenses";
export type MetricEvidence = "creator_reported" | "evidence_reviewed";
export type ApplicationStatus = "pending" | "accepted" | "declined" | "withdrawn";
export type LeaseStatus = "coordinating" | "handover" | "active" | "completed" | "terminated" | "cancelled";
export type AgreementStatus = "draft" | "acknowledged" | "superseded";
export type ReportReason =
  | "misleading_information"
  | "ownership_concern"
  | "suspected_fraud"
  | "prohibited_content"
  | "other";
export type ReportStatus = "open" | "reviewing" | "resolved" | "dismissed";

/**
 * public.profiles_public. Never holds contact details or real names. Anonymous and other
 * members read only PUBLIC_PROFILE_COLUMNS; the member's own full row comes from my_profile.
 */
export interface Profile {
  id: string;
  handle: string;
  handle_changed_at: string | null;
  display_name: string;
  headline: string | null;
  bio: string | null;
  avatar_url: string | null;
  website_url: string | null;
  niches: string[];
  region: string | null;
  is_creator: boolean;
  is_operator: boolean;
  onboarded: boolean;
  onboarded_at: string | null;
  avg_response_hrs: number | null;
  last_active_at: string;
  suspended_at: string | null;
  created_at: string;
  updated_at: string;
}

/** public.profiles_private: readable and writable only by the owner and admins. */
export interface PrivateProfile {
  id: string;
  email: string | null;
  phone: string | null;
  legal_name: string | null;
}

/** public.entitlements: the member's DLE subscription. Written only by the service role. */
export interface Entitlement {
  user_id: string;
  plan: Plan;
  status: EntitlementStatus;
  current_period_end: string | null;
  provider_sub_id: string | null;
}

/** public.operator_prefs: what an operator is looking for. Owner and admins only. */
export interface OperatorPrefs {
  user_id: string;
  niches: string[];
  skills: string[];
  budget_monthly: number | null;
  hours_per_week: number | null;
}

export interface Project {
  id: string;
  creator_id: string;
  title: string;
  slug: string;
  tagline: string;
  description: string;
  /** Null only on drafts created from a pasted URL during onboarding. */
  category: ProjectCategory | null;
  project_stage: ProjectStage | null;
  website_url: string | null;
  demo_url: string | null;
  tech_stack: string[];
  target_audience: string | null;
  operating_tasks: string | null;
  required_skills: string[];
  time_commitment: string | null;
  handover_support: string | null;
  operating_costs: string | null;
  allow_multiple_operators: boolean;
  status: ProjectStatus;
  ownership_evidence_reviewed: boolean;
  paused_by_admin: boolean;
  is_demo: boolean;
  submitted_at: string | null;
  reviewed_at: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectMedia {
  id: string;
  project_id: string;
  file_path: string;
  media_type: MediaType;
  caption: string | null;
  sort_order: number;
  created_at: string;
}

export interface ProjectEvidence {
  id: string;
  project_id: string;
  storage_path: string;
  file_name: string;
  evidence_type: EvidenceType;
  description: string | null;
  review_status: ReviewStatus;
  review_note: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface ProjectMetric {
  id: string;
  project_id: string;
  metric: MetricKey;
  value: number;
  currency: string | null;
  period_note: string | null;
  evidence_status: MetricEvidence;
  reviewed_at: string | null;
}

export interface LeaseTerms {
  id: string;
  project_id: string;
  pricing_model: PricingModel;
  amount: number | null;
  currency: string;
  payment_interval: PaymentInterval | null;
  revenue_share_percent: number | null;
  revenue_definition: string | null;
  available_durations: number[];
  allows_custom_duration: boolean;
  custom_duration_note: string | null;
  included_expenses: string | null;
  excluded_expenses: string | null;
  included_services: string | null;
  conditions: string | null;
}

export interface MarketplaceListing {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  description: string;
  category: ProjectCategory;
  project_stage: ProjectStage;
  ownership_evidence_reviewed: boolean;
  is_demo: boolean;
  published_at: string | null;
  creator_id: string;
  pricing_model: PricingModel;
  amount: number | null;
  currency: string;
  payment_interval: PaymentInterval | null;
  revenue_share_percent: number | null;
  available_durations: number[];
  allows_custom_duration: boolean;
  cover_path: string | null;
}

export interface ProjectReview {
  id: string;
  project_id: string;
  actor_id: string | null;
  action: string;
  note: string | null;
  created_at: string;
}

export interface Application {
  id: string;
  project_id: string;
  operator_id: string;
  introduction: string;
  experience: string;
  operating_plan: string;
  availability: string;
  intended_improvements: string | null;
  message: string | null;
  proposed_duration_months: number | null;
  proposed_duration_note: string | null;
  status: ApplicationStatus;
  decision_note: string | null;
  decided_at: string | null;
  created_at: string;
}

export interface Lease {
  id: string;
  project_id: string;
  application_id: string | null;
  creator_id: string;
  operator_id: string;
  status: LeaseStatus;
  start_date: string | null;
  end_date: string | null;
  duration_months: number | null;
  duration_note: string | null;
  created_at: string;
  updated_at: string;
}

export interface TermsSnapshot {
  project_title?: string;
  project_slug?: string;
  pricing_model?: PricingModel;
  amount?: number | string | null;
  currency?: string;
  payment_interval?: PaymentInterval | null;
  revenue_share_percent?: number | string | null;
  revenue_definition?: string | null;
  duration_months?: number | string | null;
  duration_note?: string | null;
  included_expenses?: string | null;
  excluded_expenses?: string | null;
  included_services?: string | null;
  responsibilities?: string | null;
  allowed_activities?: string | null;
  support_arrangements?: string | null;
  handover_expectations?: string | null;
  renewal_conditions?: string | null;
  termination_conditions?: string | null;
  other_conditions?: string | null;
}

export interface LeaseAgreement {
  id: string;
  lease_id: string;
  version: number;
  terms_snapshot: TermsSnapshot;
  agreement_status: AgreementStatus;
  creator_acknowledged_at: string | null;
  operator_acknowledged_at: string | null;
  created_by: string | null;
  created_at: string;
}

export interface HandoverItem {
  id: string;
  lease_id: string;
  title: string;
  description: string | null;
  sort_order: number;
  completed_at: string | null;
  completed_by: string | null;
  notes: string | null;
}

export interface LeaseEvent {
  id: string;
  lease_id: string;
  actor_id: string | null;
  event_type: string;
  description: string;
  created_at: string;
}

export interface Report {
  id: string;
  reporter_id: string;
  project_id: string;
  reason: ReportReason;
  details: string;
  status: ReportStatus;
  admin_notes: string | null;
  handled_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  message: string;
  link: string | null;
  read_at: string | null;
  created_at: string;
}
