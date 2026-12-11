import { describe, expect, it } from "vitest";
import { homePathFor, isAdminFromAppMetadata } from "@/lib/auth/home";
import { nicheLabel, NICHE_VALUES } from "@/lib/niches";
import { avatarHue, initials, isDefaultDisplayName } from "@/lib/format";
import { displayNameSchema, onboardingSchema, operatorPrefsSchema, privateProfileSchema } from "@/lib/validations";

const onboarded = (is_creator: boolean, is_operator: boolean) => ({
  onboarded_at: "2026-12-08T00:00:00Z",
  is_creator,
  is_operator,
});

describe("admin detection", () => {
  it("trusts only app_metadata.role", () => {
    expect(isAdminFromAppMetadata({ role: "admin" })).toBe(true);
    expect(isAdminFromAppMetadata({ role: "Admin" })).toBe(false);
    expect(isAdminFromAppMetadata({ roles: ["admin"] })).toBe(false);
    expect(isAdminFromAppMetadata({})).toBe(false);
    expect(isAdminFromAppMetadata(undefined)).toBe(false);
  });
});

describe("home path", () => {
  it("sends members who have not onboarded to onboarding, admins included", () => {
    expect(homePathFor({ isAdmin: false, profile: null })).toBe("/onboarding");
    expect(homePathFor({ isAdmin: true, profile: { onboarded_at: null, is_creator: false, is_operator: false } })).toBe(
      "/onboarding",
    );
  });
  it("sends every onboarded member to the one dashboard", () => {
    expect(homePathFor({ isAdmin: true, profile: onboarded(true, false) })).toBe("/dashboard");
    expect(homePathFor({ isAdmin: false, profile: onboarded(false, true) })).toBe("/dashboard");
    expect(homePathFor({ isAdmin: false, profile: onboarded(true, false) })).toBe("/dashboard");
    expect(homePathFor({ isAdmin: false, profile: onboarded(true, true) })).toBe("/dashboard");
  });
});

describe("onboarding validation", () => {
  it("requires a role and one to three niches", () => {
    expect(onboardingSchema.safeParse({ niches: ["saas"], project_url: "https://a.com" }).success).toBe(false);
    expect(onboardingSchema.safeParse({ role: "creator", project_url: "https://a.com" }).success).toBe(false);
    expect(
      onboardingSchema.safeParse({ role: "creator", niches: ["saas", "ai", "media", "finance"], project_url: "https://a.com" })
        .success,
    ).toBe(false);
  });

  it("needs skills, hours and budget from operators", () => {
    const r = onboardingSchema.safeParse({ role: "operator", niches: ["saas"] });
    expect(r.success).toBe(false);
    const fields = r.success ? [] : r.error.issues.map((i) => i.path[0]);
    expect(fields).toEqual(expect.arrayContaining(["skills", "hours_per_week", "budget_monthly"]));
    expect(onboardingSchema.safeParse({ role: "operator", niches: ["saas"], skills: "SEO", hours_per_week: "10.5", budget_monthly: "0" }).success).toBe(false);
  });

  it("needs a full project URL from creators", () => {
    expect(onboardingSchema.safeParse({ role: "creator", niches: ["saas"] }).success).toBe(false);
    expect(onboardingSchema.safeParse({ role: "creator", niches: ["saas"], project_url: "javascript:alert(1)" }).success).toBe(false);
  });

  it("maps to the complete_onboarding arguments and drops fields for the other role", () => {
    const creator = onboardingSchema.parse({
      role: "creator",
      niches: ["saas", "saas"],
      skills: "SEO",
      hours_per_week: "10",
      budget_monthly: "500",
      project_url: "https://ledger.example.com",
    });
    expect(creator).toEqual({
      p_is_creator: true,
      p_is_operator: false,
      p_niches: ["saas"],
      p_skills: [],
      p_hours_per_week: null,
      p_budget_monthly: null,
      p_project_url: "https://ledger.example.com",
    });

    const both = onboardingSchema.parse({
      role: "both",
      niches: ["ai", "media"],
      skills: "SEO, Paid ads, SEO",
      hours_per_week: "12",
      budget_monthly: "1,500",
      project_url: "https://ledger.example.com",
    });
    expect(both).toMatchObject({
      p_is_creator: true,
      p_is_operator: true,
      p_skills: ["SEO", "Paid ads"],
      p_hours_per_week: 12,
      p_budget_monthly: 1500,
    });

    const operator = onboardingSchema.parse({
      role: "operator",
      niches: ["ai"],
      skills: "Support",
      hours_per_week: "5",
      budget_monthly: "0",
      project_url: "https://ignored.example.com",
    });
    expect(operator.p_project_url).toBeNull();
  });
});

describe("private details and operator preferences", () => {
  it("validates phone numbers", () => {
    expect(privateProfileSchema.safeParse({ phone: "+44 (20) 7946-0000" }).success).toBe(true);
    expect(privateProfileSchema.safeParse({ phone: "call me" }).success).toBe(false);
    expect(privateProfileSchema.parse({ phone: "", legal_name: "" })).toEqual({ phone: null, legal_name: null });
  });

  it("limits skills and hours", () => {
    const tooMany = Array.from({ length: 16 }, (_, i) => `skill ${i}`).join(",");
    expect(operatorPrefsSchema.safeParse({ skills: tooMany }).success).toBe(false);
    expect(operatorPrefsSchema.safeParse({ skills: "<script>" }).success).toBe(false);
    expect(operatorPrefsSchema.safeParse({ hours_per_week: "81" }).success).toBe(false);
    expect(operatorPrefsSchema.parse({})).toEqual({ niches: [], skills: [], hours_per_week: null, budget_monthly: null });
  });
});

describe("niches", () => {
  it("has a label for every value", () => {
    for (const value of NICHE_VALUES) expect(nicheLabel(value)).not.toBe(value);
  });
});

describe("display names", () => {
  it("recognises only the generated default", () => {
    expect(isDefaultDisplayName("user_1a2b3c4d")).toBe(true);
    expect(isDefaultDisplayName("user_1A2B3C4D")).toBe(false);
    expect(isDefaultDisplayName("user_1a2b3c4")).toBe(false);
    expect(isDefaultDisplayName("Sam")).toBe(false);
    expect(isDefaultDisplayName(null)).toBe(false);
  });
  it("validates 2 to 40 characters and rejects email addresses", () => {
    expect(displayNameSchema.safeParse({ display_name: "Sam" }).success).toBe(true);
    expect(displayNameSchema.safeParse({ display_name: "S" }).success).toBe(false);
    expect(displayNameSchema.safeParse({ display_name: "x".repeat(41) }).success).toBe(false);
    expect(displayNameSchema.safeParse({ display_name: "sam@mail.com" }).success).toBe(false);
  });
  it("builds avatar initials that are never a bare U", () => {
    expect(initials("Sam Rivera")).toBe("SR");
    expect(initials("builder")).toBe("BU");
    expect(initials("user_1a2b3c4d")).toBe("1A");
    expect(avatarHue("abc")).toBe(avatarHue("abc"));
    expect(avatarHue("abc")).toBeGreaterThanOrEqual(0);
    expect(avatarHue("abc")).toBeLessThan(360);
  });
});
