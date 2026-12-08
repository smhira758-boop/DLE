import type {
  ApplicationStatus,
  EvidenceType,
  LeaseStatus,
  MetricKey,
  PaymentInterval,
  PricingModel,
  ProjectCategory,
  ProjectStage,
  ProjectStatus,
  ReportReason,
  ReportStatus,
} from "@/types/domain";

export const CATEGORY_LABELS: Record<ProjectCategory, string> = {
  saas: "SaaS product",
  web_app: "Web application",
  tool: "Tool or utility",
};

export const CATEGORY_DESCRIPTIONS: Record<ProjectCategory, string> = {
  saas: "Subscription software with accounts, billing and a product people return to.",
  web_app: "Functional web applications: directories, platforms and workflow apps.",
  tool: "Calculators, generators and utilities that operate as standalone products.",
};

export const STAGE_LABELS: Record<ProjectStage, string> = {
  functional_prelaunch: "Functional, pre-launch",
  launched_pre_revenue: "Launched, pre-revenue",
  launched_revenue: "Launched, earning revenue",
};

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  draft: "Draft",
  pending_review: "Pending review",
  changes_requested: "Changes requested",
  published: "Published",
  rejected: "Rejected",
  paused: "Paused",
  archived: "Archived",
};

export const PRICING_MODEL_LABELS: Record<PricingModel, string> = {
  fixed: "Fixed rent",
  revenue_share: "Revenue share",
  hybrid: "Hybrid",
};

export const PRICING_MODEL_DESCRIPTIONS: Record<PricingModel, string> = {
  fixed: "An agreed periodic payment for the right to operate the project.",
  revenue_share: "A percentage of clearly defined revenue earned during the lease.",
  hybrid: "A smaller fixed rent combined with a revenue share.",
};

export const INTERVAL_LABELS: Record<PaymentInterval, string> = {
  monthly: "month",
  quarterly: "quarter",
  annually: "year",
};

export const INTERVAL_OPTIONS: Record<PaymentInterval, string> = {
  monthly: "Monthly",
  quarterly: "Quarterly",
  annually: "Annually",
};

export const STANDARD_DURATIONS = [1, 3, 6, 12] as const;

export const METRIC_LABELS: Record<MetricKey, string> = {
  users: "Users",
  monthly_visitors: "Monthly visitors",
  monthly_revenue: "Monthly revenue",
  monthly_expenses: "Monthly expenses",
};

export const MONEY_METRICS: MetricKey[] = ["monthly_revenue", "monthly_expenses"];

export const EVIDENCE_TYPE_LABELS: Record<EvidenceType, string> = {
  domain_registrar: "Domain registrar record",
  hosting_account: "Hosting account",
  code_repository: "Code repository",
  payment_dashboard: "Payment provider dashboard",
  app_store_console: "App store console",
  analytics_account: "Analytics account",
  other: "Other ownership document",
};

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  pending: "Pending",
  accepted: "Accepted",
  declined: "Declined",
  withdrawn: "Withdrawn",
};

export const LEASE_STATUS_LABELS: Record<LeaseStatus, string> = {
  coordinating: "Coordinating terms",
  handover: "Handover in progress",
  active: "Active",
  completed: "Completed",
  terminated: "Terminated",
  cancelled: "Cancelled",
};

export const OPEN_LEASE_STATUSES: LeaseStatus[] = ["coordinating", "handover", "active"];

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  misleading_information: "Misleading information",
  ownership_concern: "Ownership concern",
  suspected_fraud: "Suspected fraud",
  prohibited_content: "Prohibited content",
  other: "Something else",
};

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  open: "Open",
  reviewing: "Reviewing",
  resolved: "Resolved",
  dismissed: "Dismissed",
};

export const TERM_FIELD_LABELS: Record<string, string> = {
  responsibilities: "Operator responsibilities",
  allowed_activities: "Permitted operating activities",
  included_expenses: "Expenses covered by the creator",
  excluded_expenses: "Expenses covered by the operator",
  included_services: "Services included by the creator",
  support_arrangements: "Support arrangements",
  handover_expectations: "Handover expectations",
  renewal_conditions: "Renewal conditions",
  termination_conditions: "Termination conditions",
  other_conditions: "Other conditions",
  revenue_definition: "Revenue definition",
};

/** Drafts created during onboarding have no category or stage until the creator picks one. */
export function categoryLabel(category: ProjectCategory | null) {
  return category ? CATEGORY_LABELS[category] : "Category not set";
}

export function stageLabel(stage: ProjectStage | null) {
  return stage ? STAGE_LABELS[stage] : "Stage not set";
}
