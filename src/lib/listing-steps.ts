import type { LeaseTerms, Project, ProjectEvidence, ProjectMedia, ProjectMetric } from "@/types/domain";

export const LISTING_STEPS = [
  { key: "basics", label: "Basic information", short: "Basics" },
  { key: "media", label: "Project media", short: "Media" },
  { key: "operations", label: "Operating information", short: "Operations" },
  { key: "performance", label: "Performance", short: "Performance" },
  { key: "evidence", label: "Ownership evidence", short: "Evidence" },
  { key: "terms", label: "Lease terms", short: "Terms" },
  { key: "review", label: "Review and submit", short: "Submit" },
] as const;

export type ListingStepKey = (typeof LISTING_STEPS)[number]["key"];
export type StepState = "complete" | "incomplete" | "optional";

export interface ListingData {
  project: Pick<Project, "title" | "tagline" | "description" | "demo_url" | "operating_tasks">;
  media: Pick<ProjectMedia, "media_type">[];
  metrics: Pick<ProjectMetric, "metric">[];
  evidence: Pick<ProjectEvidence, "id">[];
  terms: Pick<LeaseTerms, "pricing_model"> | null;
}

export function parseStep(value: unknown): ListingStepKey {
  const v = typeof value === "string" ? value : "";
  return (LISTING_STEPS.find((s) => s.key === v)?.key ?? "basics") as ListingStepKey;
}

/** Requirements mirrored from the database's submit_project_for_review checks. */
export function listingRequirements(d: ListingData) {
  return [
    { step: "basics" as const, label: "A tagline of at least 10 characters", met: d.project.tagline.trim().length >= 10 },
    { step: "basics" as const, label: "A description of at least 80 characters", met: d.project.description.trim().length >= 80 },
    { step: "media" as const, label: "At least one screenshot", met: d.media.some((m) => m.media_type === "image") },
    {
      step: "media" as const,
      label: "A functionality demo (URL or video)",
      met: Boolean(d.project.demo_url) || d.media.some((m) => m.media_type === "video"),
    },
    {
      step: "operations" as const,
      label: "Operator responsibilities (20+ characters)",
      met: (d.project.operating_tasks ?? "").trim().length >= 20,
    },
    { step: "evidence" as const, label: "At least one ownership evidence file", met: d.evidence.length > 0 },
    { step: "terms" as const, label: "Lease terms", met: Boolean(d.terms) },
  ];
}

export function stepStates(d: ListingData): Record<ListingStepKey, StepState> {
  const reqs = listingRequirements(d);
  const done = (step: ListingStepKey) => reqs.filter((r) => r.step === step).every((r) => r.met);
  return {
    basics: done("basics") ? "complete" : "incomplete",
    media: done("media") ? "complete" : "incomplete",
    operations: done("operations") ? "complete" : "incomplete",
    performance: d.metrics.length ? "complete" : "optional",
    evidence: done("evidence") ? "complete" : "incomplete",
    terms: done("terms") ? "complete" : "incomplete",
    review: reqs.every((r) => r.met) ? "complete" : "incomplete",
  };
}
