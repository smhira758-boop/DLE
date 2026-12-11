import { z } from "zod";
import { MAX_NICHES, NICHE_VALUES } from "@/lib/niches";

// ---------------------------------------------------------------------------
// Helpers for FormData
// ---------------------------------------------------------------------------
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters`)
    .optional()
    .transform((v) => (v ? v : null));

const requiredText = (min: number, max: number, label: string) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(min, min <= 1 ? `${label} is required` : `${label} needs at least ${min} characters`)
    .max(max, `${label} must be under ${max} characters`);

const optionalUrl = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || /^https?:\/\/[^\s.]+\.[^\s]+$/i.test(v), "Enter a full URL starting with https://");

const listFromText = (maxItems: number, maxLength: number) =>
  z
    .string()
    .optional()
    .transform((v) =>
      (v ?? "")
        .split(/[,\n]/)
        .map((s) => s.trim())
        .filter(Boolean),
    )
    .refine((arr) => arr.length <= maxItems, `Add at most ${maxItems} items`)
    .refine((arr) => arr.every((s) => s.length <= maxLength), `Each item must be under ${maxLength} characters`);

const optionalNumber = (opts: { min?: number; max?: number; label: string }) =>
  z
    .string()
    .trim()
    .optional()
    .transform((v, ctx) => {
      if (!v) return null;
      const n = Number(v.replace(/,/g, ""));
      if (!Number.isFinite(n)) {
        ctx.addIssue({ code: "custom", message: `${opts.label} must be a number` });
        return z.NEVER;
      }
      if (opts.min !== undefined && n < opts.min) {
        ctx.addIssue({ code: "custom", message: `${opts.label} must be at least ${opts.min}` });
        return z.NEVER;
      }
      if (opts.max !== undefined && n > opts.max) {
        ctx.addIssue({ code: "custom", message: `${opts.label} must be at most ${opts.max}` });
        return z.NEVER;
      }
      return Math.round(n * 100) / 100;
    });

const checkbox = z
  .union([z.literal("on"), z.literal("true"), z.literal("1"), z.literal("")])
  .optional()
  .transform((v) => v === "on" || v === "true" || v === "1");

const currency = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/, "Use a 3-letter currency code such as USD");

export function formDataToObject(formData: FormData) {
  const out: Record<string, string | string[]> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value !== "string") continue;
    if (key.endsWith("[]")) {
      const k = key.slice(0, -2);
      out[k] = [...((out[k] as string[]) ?? []), value];
    } else {
      out[key] = value;
    }
  }
  return out;
}

export type FieldErrors = Record<string, string>;

export function flattenErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------
export const categorySchema = z.enum(["saas", "web_app", "tool"], { error: "Choose a category" });
export const stageSchema = z.enum(["functional_prelaunch", "launched_pre_revenue", "launched_revenue"], {
  error: "Choose the project stage",
});
export const pricingModelSchema = z.enum(["fixed", "revenue_share", "hybrid"], { error: "Choose a pricing model" });
export const intervalSchema = z.enum(["monthly", "quarterly", "annually"], { error: "Choose a payment interval" });
export const evidenceTypeSchema = z.enum(
  ["domain_registrar", "hosting_account", "code_repository", "payment_dashboard", "app_store_console", "analytics_account", "other"],
  { error: "Choose the type of evidence" },
);
export const reportReasonSchema = z.enum(
  ["misleading_information", "ownership_concern", "suspected_fraud", "prohibited_content", "other"],
  { error: "Choose a reason" },
);

// ---------------------------------------------------------------------------
// Auth & profile
// ---------------------------------------------------------------------------
/** The name given here is stored privately (profiles_private.legal_name), never shown publicly. */
export const signUpSchema = z.object({
  full_name: requiredText(2, 120, "Your name"),
  email: z.email("Enter a valid email address").trim().toLowerCase(),
  password: z.string().min(8, "Use at least 8 characters").max(72, "Use at most 72 characters"),
});

export const signInSchema = z.object({
  email: z.email("Enter a valid email address").trim().toLowerCase(),
  password: z.string().min(1, "Enter your password"),
});

export const emailSchema = z.object({
  email: z.email("Enter a valid email address").trim().toLowerCase(),
});

export const newPasswordSchema = z
  .object({
    password: z.string().min(8, "Use at least 8 characters").max(72, "Use at most 72 characters"),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords do not match" });

const nichesField = (min: number) =>
  z
    .array(z.enum(NICHE_VALUES, { error: "Choose niches from the list" }))
    .optional()
    .transform((arr) => [...new Set(arr ?? [])])
    .refine((arr) => arr.length >= min, min === 1 ? "Choose at least one niche" : `Choose at least ${min} niches`)
    .refine((arr) => arr.length <= MAX_NICHES, `Choose up to ${MAX_NICHES} niches`);

const skillsField = listFromText(15, 40)
  .transform((arr) => [...new Set(arr)])
  .refine((arr) => arr.every((s) => s.length >= 2), "Each skill needs at least 2 characters")
  .refine((arr) => arr.every((s) => !/[<>]/.test(s)), "Skills cannot contain < or >");

const hoursField = optionalNumber({ min: 1, max: 80, label: "Hours per week" }).refine(
  (v) => v === null || Number.isInteger(v),
  "Use whole hours",
);
const budgetField = optionalNumber({ min: 0, max: 10_000_000, label: "Monthly budget" });

/** Public display name: a handle or first name. Shown to everyone. */
const displayNameField = requiredText(2, 40, "Display name").refine(
  (v) => !v.includes("@"),
  "Use a handle or first name, not an email address",
);

export const displayNameSchema = z.object({ display_name: displayNameField });

/** Public profile (profiles_public). Shown to everyone, so no real names or contact details. */
export const profileSchema = z
  .object({
    display_name: displayNameField,
    headline: optionalText(160),
    bio: optionalText(2000),
    website_url: optionalUrl,
    region: optionalText(80),
    niches: nichesField(0),
    is_creator: checkbox,
    is_operator: checkbox,
  })
  .refine((v) => v.is_creator || v.is_operator, { path: ["is_creator"], message: "Choose at least one role" });

/** Private details (profiles_private). Visible only to the member and administrators. */
export const privateProfileSchema = z.object({
  legal_name: optionalText(120),
  phone: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || /^\+?[0-9 ()-]{6,24}$/.test(v), "Use digits, spaces and an optional leading +"),
});

export const operatorPrefsSchema = z.object({
  niches: nichesField(0),
  skills: skillsField,
  hours_per_week: hoursField,
  budget_monthly: budgetField,
});

export const onboardingRoleSchema = z.enum(["creator", "operator", "both"], { error: "Choose how you will use DLE" });

/** The three onboarding steps, submitted together to public.complete_onboarding(). */
export const onboardingSchema = z
  .object({
    role: onboardingRoleSchema,
    niches: nichesField(1),
    skills: skillsField,
    hours_per_week: hoursField,
    budget_monthly: budgetField,
    project_url: optionalUrl,
  })
  .superRefine((v, ctx) => {
    const operator = v.role !== "creator";
    const creator = v.role !== "operator";
    if (operator && v.skills.length === 0)
      ctx.addIssue({ code: "custom", path: ["skills"], message: "Add at least one skill" });
    if (operator && v.hours_per_week === null)
      ctx.addIssue({ code: "custom", path: ["hours_per_week"], message: "Enter the hours you can give each week" });
    if (operator && v.budget_monthly === null)
      ctx.addIssue({ code: "custom", path: ["budget_monthly"], message: "Enter a monthly budget (0 is fine)" });
    if (creator && !v.project_url)
      ctx.addIssue({ code: "custom", path: ["project_url"], message: "Paste your project's URL" });
  })
  .transform((v) => ({
    p_is_creator: v.role !== "operator",
    p_is_operator: v.role !== "creator",
    p_niches: v.niches,
    p_skills: v.role === "creator" ? [] : v.skills,
    p_hours_per_week: v.role === "creator" ? null : v.hours_per_week,
    p_budget_monthly: v.role === "creator" ? null : v.budget_monthly,
    p_project_url: v.role === "operator" ? null : v.project_url,
  }));

// ---------------------------------------------------------------------------
// Listings
// ---------------------------------------------------------------------------
export const projectBasicsSchema = z.object({
  title: requiredText(3, 90, "Project title"),
  tagline: requiredText(10, 160, "Tagline"),
  description: requiredText(80, 6000, "Description"),
  category: categorySchema,
  project_stage: stageSchema,
  website_url: optionalUrl,
});

export const projectMediaSchema = z.object({
  demo_url: optionalUrl,
});

export const projectOperationsSchema = z.object({
  tech_stack: listFromText(20, 40),
  target_audience: optionalText(1000),
  operating_tasks: requiredText(20, 3000, "Operator responsibilities"),
  required_skills: listFromText(20, 60),
  time_commitment: optionalText(200),
  handover_support: optionalText(2000),
  operating_costs: optionalText(2000),
  allow_multiple_operators: checkbox,
});

export const projectMetricsSchema = z.object({
  users: optionalNumber({ min: 0, max: 1e12, label: "Users" }),
  monthly_visitors: optionalNumber({ min: 0, max: 1e12, label: "Monthly visitors" }),
  monthly_revenue: optionalNumber({ min: 0, max: 1e11, label: "Monthly revenue" }),
  monthly_expenses: optionalNumber({ min: 0, max: 1e11, label: "Monthly expenses" }),
  currency: currency.default("USD"),
  period_note: optionalText(200),
});

export const evidenceRegisterSchema = z.object({
  evidence_type: evidenceTypeSchema,
  description: optionalText(1000),
});

export const leaseTermsSchema = z
  .object({
    pricing_model: pricingModelSchema,
    amount: optionalNumber({ min: 0.01, max: 1e9, label: "Rent amount" }),
    currency,
    payment_interval: z
      .string()
      .optional()
      .transform((v) => (v ? v : null))
      .pipe(intervalSchema.nullable()),
    revenue_share_percent: optionalNumber({ min: 0.01, max: 100, label: "Revenue share" }),
    revenue_definition: optionalText(1500),
    available_durations: z
      .array(z.enum(["1", "3", "6", "12"]))
      .optional()
      .transform((arr) => [...new Set((arr ?? []).map(Number))].sort((a, b) => a - b)),
    allows_custom_duration: checkbox,
    custom_duration_note: optionalText(300),
    included_expenses: optionalText(1500),
    excluded_expenses: optionalText(1500),
    included_services: optionalText(1500),
    conditions: optionalText(3000),
  })
  .superRefine((v, ctx) => {
    const needsFixed = v.pricing_model === "fixed" || v.pricing_model === "hybrid";
    const needsShare = v.pricing_model === "revenue_share" || v.pricing_model === "hybrid";
    if (needsFixed && v.amount === null) ctx.addIssue({ code: "custom", path: ["amount"], message: "Enter the rent amount" });
    if (needsFixed && !v.payment_interval)
      ctx.addIssue({ code: "custom", path: ["payment_interval"], message: "Choose how often rent is paid" });
    if (needsShare && v.revenue_share_percent === null)
      ctx.addIssue({ code: "custom", path: ["revenue_share_percent"], message: "Enter the revenue share percentage" });
    if (needsShare && !v.revenue_definition)
      ctx.addIssue({
        code: "custom",
        path: ["revenue_definition"],
        message: "Define exactly which revenue the share applies to",
      });
    if (v.available_durations.length === 0 && !v.allows_custom_duration)
      ctx.addIssue({
        code: "custom",
        path: ["available_durations"],
        message: "Choose at least one duration or allow custom durations",
      });
  })
  .transform((v) => ({
    ...v,
    amount: v.pricing_model === "revenue_share" ? null : v.amount,
    payment_interval: v.pricing_model === "revenue_share" ? null : v.payment_interval,
    revenue_share_percent: v.pricing_model === "fixed" ? null : v.revenue_share_percent,
    revenue_definition: v.pricing_model === "fixed" ? null : v.revenue_definition,
    custom_duration_note: v.allows_custom_duration ? v.custom_duration_note : null,
  }));

// ---------------------------------------------------------------------------
// Applications
// ---------------------------------------------------------------------------
export const applicationSchema = z
  .object({
    introduction: requiredText(20, 1500, "Introduction"),
    experience: requiredText(20, 3000, "Relevant experience"),
    operating_plan: requiredText(20, 4000, "Operating plan"),
    availability: requiredText(2, 200, "Time commitment"),
    intended_improvements: optionalText(3000),
    message: optionalText(2000),
    proposed_duration: z.enum(["1", "3", "6", "12", "custom"], { error: "Choose a lease duration" }),
    proposed_duration_note: optionalText(300),
  })
  .superRefine((v, ctx) => {
    if (v.proposed_duration === "custom" && !v.proposed_duration_note) {
      ctx.addIssue({ code: "custom", path: ["proposed_duration_note"], message: "Describe the duration you have in mind" });
    }
  })
  .transform(({ proposed_duration, ...rest }) => ({
    ...rest,
    proposed_duration_months: proposed_duration === "custom" ? null : Number(proposed_duration),
  }));

// ---------------------------------------------------------------------------
// Lease workspace
// ---------------------------------------------------------------------------
export const leaseTermsUpdateSchema = z
  .object({
    pricing_model: pricingModelSchema,
    amount: optionalNumber({ min: 0.01, max: 1e9, label: "Rent amount" }),
    currency,
    payment_interval: z
      .string()
      .optional()
      .transform((v) => (v ? v : null))
      .pipe(intervalSchema.nullable()),
    revenue_share_percent: optionalNumber({ min: 0.01, max: 100, label: "Revenue share" }),
    revenue_definition: optionalText(1500),
    duration_months: optionalNumber({ min: 1, max: 60, label: "Duration" }),
    duration_note: optionalText(300),
    responsibilities: optionalText(3000),
    allowed_activities: optionalText(3000),
    included_expenses: optionalText(1500),
    excluded_expenses: optionalText(1500),
    included_services: optionalText(1500),
    support_arrangements: optionalText(3000),
    handover_expectations: optionalText(3000),
    renewal_conditions: optionalText(3000),
    termination_conditions: optionalText(3000),
    other_conditions: optionalText(3000),
  })
  .superRefine((v, ctx) => {
    if (v.pricing_model !== "revenue_share" && v.amount === null)
      ctx.addIssue({ code: "custom", path: ["amount"], message: "Enter the rent amount" });
    if (v.pricing_model !== "revenue_share" && !v.payment_interval)
      ctx.addIssue({ code: "custom", path: ["payment_interval"], message: "Choose a payment interval" });
    if (v.pricing_model !== "fixed" && v.revenue_share_percent === null)
      ctx.addIssue({ code: "custom", path: ["revenue_share_percent"], message: "Enter the revenue share" });
    if (v.duration_months !== null && !Number.isInteger(v.duration_months))
      ctx.addIssue({ code: "custom", path: ["duration_months"], message: "Use whole months" });
  });

export const leaseDatesSchema = z
  .object({
    start_date: z
      .string()
      .optional()
      .transform((v) => (v ? v : null))
      .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), "Use a valid date"),
    end_date: z
      .string()
      .optional()
      .transform((v) => (v ? v : null))
      .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), "Use a valid date"),
  })
  .refine((v) => !v.start_date || !v.end_date || v.end_date >= v.start_date, {
    path: ["end_date"],
    message: "The end date must be on or after the start date",
  });

export const leaseNoteSchema = z.object({ note: requiredText(2, 2000, "Note") });
export const handoverItemSchema = z.object({
  title: requiredText(2, 140, "Title"),
  description: optionalText(600),
});

// ---------------------------------------------------------------------------
// Trust & safety
// ---------------------------------------------------------------------------
export const reportSchema = z.object({
  reason: reportReasonSchema,
  details: requiredText(10, 3000, "Details"),
});

export const uuidSchema = z.uuid("Invalid identifier");

// ---------------------------------------------------------------------------
// Plans and handles
// ---------------------------------------------------------------------------
export const RESERVED_HANDLES = [
  "admin", "api", "auth", "dashboard", "settings", "pricing", "explore", "login", "signup",
  "dle", "support", "help", "about", "terms", "privacy", "u", "p", "www", "mail", "root",
  "system", "null", "undefined",
] as const;

export const handleSchema = z.object({
  handle: z
    .string({ error: "Handle is required" })
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,24}$/, "Use 3 to 24 lowercase letters, numbers or underscores")
    .refine((v) => !(RESERVED_HANDLES as readonly string[]).includes(v), "That handle is reserved. Choose another."),
});

export const planRequestSchema = z.object({
  plan: z.enum(["basic", "pro"], { error: "Choose Basic or Pro" }),
  message: optionalText(1000),
});

export const adminSetPlanSchema = z
  .object({
    user_id: z.uuid("Choose a member"),
    plan: z.enum(["free", "basic", "pro"], { error: "Choose a plan" }),
    months: z.coerce.number().int().min(1, "At least 1 month").max(36, "At most 36 months").optional(),
    note: optionalText(500),
  })
  .refine((v) => v.plan === "free" || v.months !== undefined, { path: ["months"], message: "Choose how many months" });
