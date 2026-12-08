import { describe, expect, it } from "vitest";
import { formatDurations, formatLeasePrice, formatMoney, safeNextPath, slugify } from "@/lib/format";
import { listingRequirements, parseStep, stepStates } from "@/lib/listing-steps";
import { filtersToSearchParams, parseMarketplaceParams, sanitizeSearch } from "@/lib/queries/marketplace-params";
import { buildObjectPath, parseObjectPath, validateFile } from "@/lib/storage";
import { applicationSchema, leaseTermsSchema, profileSchema, projectBasicsSchema, signUpSchema } from "@/lib/validations";

describe("marketplace params", () => {
  it("parses valid filters and ignores invalid ones", () => {
    const f = parseMarketplaceParams({ q: "invoice", category: "saas", model: "nope", duration: "6", min: "200", max: "50", sort: "price_asc", page: "3" });
    expect(f).toMatchObject({ q: "invoice", category: "saas", model: null, duration: "6", min: 50, max: 200, sort: "price_asc", page: 3 });
  });
  it("defaults safely", () => {
    expect(parseMarketplaceParams({ page: "-4", sort: "drop table" })).toMatchObject({ page: 1, sort: "newest", q: "" });
  });
  it("strips PostgREST and LIKE syntax from search", () => {
    expect(sanitizeSearch("a,b)or(id.eq.1%_*\\")).toBe("a b or id.eq.1");
    expect(sanitizeSearch("x".repeat(200))).toHaveLength(80);
  });
  it("round-trips to a query string", () => {
    const f = parseMarketplaceParams({ q: "crm", model: "hybrid", page: "2" });
    expect(filtersToSearchParams(f).toString()).toBe("q=crm&model=hybrid&page=2");
  });
});

describe("formatting", () => {
  it("formats lease prices per model", () => {
    expect(formatLeasePrice({ pricing_model: "fixed", amount: 100, currency: "USD", payment_interval: "monthly", revenue_share_percent: null }).primary).toBe("$100 / month");
    expect(formatLeasePrice({ pricing_model: "revenue_share", amount: null, currency: "USD", payment_interval: null, revenue_share_percent: 20 }).primary).toBe("20% of revenue");
    const hybrid = formatLeasePrice({ pricing_model: "hybrid", amount: "40", currency: "EUR", payment_interval: "monthly", revenue_share_percent: "15" });
    expect(hybrid.primary).toBe("€40 / month");
    expect(hybrid.secondary).toBe("+ 15% of revenue");
  });
  it("formats money and durations", () => {
    expect(formatMoney(null)).toBe("—");
    expect(formatMoney(1234.5, "USD")).toBe("$1,234.50");
    expect(formatDurations([12, 3], true)).toBe("3 mo · 12 mo · custom");
  });
  it("only allows same-site redirects", () => {
    expect(safeNextPath("/creator")).toBe("/creator");
    expect(safeNextPath("//evil.com")).toBe("/");
    expect(safeNextPath("https://evil.com")).toBe("/");
    expect(safeNextPath("/\\evil.com")).toBe("/");
  });
  it("slugifies titles", () => {
    expect(slugify("  Café Invoices: Pro! ")).toBe("cafe-invoices-pro");
  });
});

describe("validation", () => {
  it("never carries a role or admin flag through sign-up", () => {
    const r = signUpSchema.safeParse({ full_name: "Ada", email: "a@b.co", password: "longenough", role: "admin", is_admin: "true" });
    expect(r.success).toBe(true);
    expect(Object.keys(r.success ? r.data : {}).sort()).toEqual(["email", "full_name", "password"]);
  });
  it("validates the public profile", () => {
    expect(profileSchema.safeParse({ display_name: "Ada", is_creator: "on" }).success).toBe(true);
    expect(profileSchema.safeParse({ display_name: "Ada" }).success).toBe(false); // no role
    expect(profileSchema.safeParse({ display_name: "A", is_operator: "on" }).success).toBe(false);
    expect(profileSchema.safeParse({ display_name: "x".repeat(41), is_operator: "on" }).success).toBe(false);
    expect(
      profileSchema.safeParse({ display_name: "Ada", is_operator: "on", niches: ["saas", "ai", "media", "finance"] }).success,
    ).toBe(false);
    expect(profileSchema.safeParse({ display_name: "Ada", is_operator: "on", niches: ["gambling"] }).success).toBe(false);
  });
  it("requires a useful description and full URLs", () => {
    const r = projectBasicsSchema.safeParse({ title: "Ok", tagline: "short", description: "too short", category: "saas", project_stage: "launched_revenue", website_url: "javascript:alert(1)" });
    expect(r.success).toBe(false);
    const keys = r.success ? [] : r.error.issues.map((i) => i.path[0]);
    expect(keys).toEqual(expect.arrayContaining(["title", "tagline", "description", "website_url"]));
  });
  it("validates lease terms per pricing model", () => {
    const base = { currency: "usd", "available_durations": ["6", "6", "12"] };
    expect(leaseTermsSchema.safeParse({ ...base, pricing_model: "fixed" }).success).toBe(false);
    const fixed = leaseTermsSchema.safeParse({ ...base, pricing_model: "fixed", amount: "100", payment_interval: "monthly", revenue_share_percent: "30" });
    expect(fixed.success && fixed.data).toMatchObject({ currency: "USD", amount: 100, revenue_share_percent: null, available_durations: [6, 12] });
    expect(leaseTermsSchema.safeParse({ ...base, pricing_model: "revenue_share", revenue_share_percent: "20" }).success).toBe(false);
    expect(leaseTermsSchema.safeParse({ currency: "USD", pricing_model: "revenue_share", revenue_share_percent: "20", revenue_definition: "Subscriptions" }).success).toBe(false);
  });
  it("maps application durations", () => {
    const base = { introduction: "x".repeat(25), experience: "y".repeat(25), operating_plan: "z".repeat(25), availability: "10h" };
    const r = applicationSchema.safeParse({ ...base, proposed_duration: "6" });
    expect(r.success && r.data.proposed_duration_months).toBe(6);
    expect(applicationSchema.safeParse({ ...base, proposed_duration: "custom" }).success).toBe(false);
  });
});

describe("storage paths and files", () => {
  const user = "11111111-1111-4111-8111-111111111111";
  const project = "22222222-2222-4222-8222-222222222222";
  it("builds and parses owner-scoped paths", () => {
    const path = buildObjectPath(user, project, "image/png");
    expect(parseObjectPath(path)).toMatchObject({ userId: user, projectId: project });
    expect(parseObjectPath(`${user}/../${project}/x.png`)).toBeNull();
    expect(parseObjectPath(`${user}/${project}/evil.exe`)).toBeNull();
  });
  it("validates type and size", () => {
    expect(validateFile("image", { type: "image/png", size: 1000 })).toBeNull();
    expect(validateFile("image", { type: "image/svg+xml", size: 1000 })).toMatch(/Unsupported/);
    expect(validateFile("evidence", { type: "application/pdf", size: 11 * 1024 * 1024 })).toMatch(/too large/);
  });
});

describe("listing steps", () => {
  it("mirrors the database submission requirements", () => {
    const data = {
      project: { title: "T", tagline: "A good tagline", description: "d".repeat(90), demo_url: null, operating_tasks: "short" },
      media: [{ media_type: "image" as const }],
      metrics: [],
      evidence: [],
      terms: null,
    };
    const missing = listingRequirements(data).filter((r) => !r.met).map((r) => r.step);
    expect(missing).toEqual(["media", "operations", "evidence", "terms"]);
    expect(stepStates(data)).toMatchObject({ basics: "complete", performance: "optional", review: "incomplete" });
    expect(parseStep("terms")).toBe("terms");
    expect(parseStep("../etc")).toBe("basics");
  });
});
