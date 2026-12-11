import { describe, expect, it } from "vitest";
import { buildCsp } from "@/lib/security/csp";
import { sniffType, stripImageMetadata } from "@/lib/security/file-signature";
import { toUserMessage } from "@/lib/actions";
import {
  PLAN_FEATURES,
  PRO_SEAT_LIMIT,
  atLeast,
  can,
  effectivePlan,
  planHighlights,
  planRequiredFromError,
  requiredPlan,
} from "@/lib/plans";
import { handleSchema } from "@/lib/validations";

const bytes = (...parts: Array<number[] | string>) =>
  Uint8Array.from(parts.flatMap((p) => (typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p)));

describe("file signatures", () => {
  it("recognises the accepted types from their first bytes", () => {
    expect(sniffType(bytes([0x89], "PNG", [0x0d, 0x0a, 0x1a, 0x0a]))).toBe("image/png");
    expect(sniffType(bytes([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(sniffType(bytes("RIFF", [0, 0, 0, 0], "WEBPVP8 "))).toBe("image/webp");
    expect(sniffType(bytes("%PDF-1.7"))).toBe("application/pdf");
    expect(sniffType(bytes([0, 0, 0, 0x20], "ftypisom"))).toBe("video/mp4");
    expect(sniffType(bytes([0x1a, 0x45, 0xdf, 0xa3]))).toBe("video/webm");
  });

  it("rejects disguised files", () => {
    expect(sniffType(bytes("<html><script>alert(1)</script>"))).toBeNull();
    expect(sniffType(bytes("MZ", [0x90, 0, 3, 0]))).toBeNull();
    expect(sniffType(new Uint8Array())).toBeNull();
  });
});

describe("image metadata stripping", () => {
  it("removes EXIF (APP1) from a JPEG and keeps the image data", () => {
    const app0 = [0xff, 0xe0, 0x00, 0x04, 0x4a, 0x46];
    const exif = [0xff, 0xe1, 0x00, 0x08, ...[..."Exif"].map((c) => c.charCodeAt(0)), 0, 0];
    const scan = [0xff, 0xda, 0x00, 0x02, 0x11, 0x22, 0xff, 0xd9];
    const jpeg = bytes([0xff, 0xd8], app0, exif, scan);
    const clean = stripImageMetadata(jpeg, "image/jpeg");
    expect(Array.from(clean)).toEqual([0xff, 0xd8, ...app0, ...scan]);
  });

  it("removes eXIf and text chunks from a PNG", () => {
    const chunk = (type: string, data: number[]) => [0, 0, 0, data.length, ...[...type].map((c) => c.charCodeAt(0)), ...data, 1, 2, 3, 4];
    const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    const ihdr = chunk("IHDR", [1, 2, 3]);
    const idat = chunk("IDAT", [9, 9]);
    const iend = chunk("IEND", []);
    const png = bytes(signature, ihdr, chunk("eXIf", [7, 7, 7]), chunk("tEXt", [65, 0, 66]), idat, iend);
    expect(Array.from(stripImageMetadata(png, "image/png"))).toEqual([...signature, ...ihdr, ...idat, ...iend]);
  });

  it("removes EXIF from a WebP and fixes the sizes and flags", () => {
    const vp8x = bytes("VP8X", [10, 0, 0, 0], [0x0c, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const exif = bytes("EXIF", [2, 0, 0, 0], [1, 2]);
    const body = new Uint8Array([...vp8x, ...exif]);
    const size = body.length + 4;
    const webp = bytes("RIFF", [size, 0, 0, 0], "WEBP", Array.from(body));
    const clean = stripImageMetadata(webp, "image/webp");
    expect(clean.length).toBe(webp.length - exif.length);
    expect(clean[4]).toBe(clean.length - 8);
    expect(clean[20]).toBe(0); // EXIF/XMP flags cleared
  });

  it("returns the same bytes when there is nothing to strip", () => {
    const pdf = bytes("%PDF-1.4");
    expect(stripImageMetadata(pdf, "application/pdf")).toBe(pdf);
  });
});

describe("content security policy", () => {
  it("allows scripts only with the nonce and never eval in production", () => {
    const csp = buildCsp("abc123", { supabaseUrl: "https://example.supabase.co", https: true });
    expect(csp).toContain("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).toContain("connect-src 'self' https://example.supabase.co wss://example.supabase.co");
    expect(csp).toContain("form-action 'self' https://example.supabase.co https://accounts.google.com");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("upgrade-insecure-requests");
  });

  it("adds eval only in development", () => {
    expect(buildCsp("n", { dev: true })).toContain("'unsafe-eval'");
  });
});

describe("plans", () => {
  it("unlocks features cumulatively", () => {
    expect(can("browse", "free")).toBe(true);
    expect(can("apply", "free")).toBe(false);
    expect(can("submit_listing", "basic")).toBe(true);
    expect(can("metric_values", "basic")).toBe(true);
    expect(can("recommendations", "basic")).toBe(false);
    expect(can("recommendations", "pro")).toBe(true);
    expect(PLAN_FEATURES.pro).toEqual(expect.arrayContaining(PLAN_FEATURES.basic));
    expect(requiredPlan("apply")).toBe("basic");
    expect(requiredPlan("priority_review")).toBe("pro");
    expect(atLeast("pro", "basic")).toBe(true);
    expect(planHighlights("pro").includesPrevious).toBe("basic");
    expect(PRO_SEAT_LIMIT).toBe(15);
  });

  it("treats lapsed or inactive plans as free, like public._plan_of()", () => {
    const now = new Date("2026-12-08T12:00:00Z");
    expect(effectivePlan({ plan: "basic", status: "active", current_period_end: "2027-01-01T00:00:00Z" }, now)).toBe("basic");
    expect(effectivePlan({ plan: "basic", status: "active", current_period_end: "2026-12-01T00:00:00Z" }, now)).toBe("free");
    expect(effectivePlan({ plan: "pro", status: "past_due", current_period_end: null }, now)).toBe("free");
    expect(effectivePlan({ plan: "pro", status: "trialing", current_period_end: null }, now)).toBe("pro");
    expect(effectivePlan(null, now)).toBe("free");
  });

  it("maps database errors to upgrade prompts and friendly messages", () => {
    expect(planRequiredFromError({ code: "42501", message: "PLAN_REQUIRED:basic" })).toBe("basic");
    expect(planRequiredFromError({ code: "42501", message: "permission denied" })).toBeNull();
    expect(toUserMessage({ code: "P0001", message: "RATE_LIMITED: You can send up to 10 applications a day." })).toBe(
      "You can send up to 10 applications a day.",
    );
    expect(toUserMessage({ code: "P0001", message: "HANDLE_TAKEN: That handle is taken. Choose another." })).toBe(
      "That handle is taken. Choose another.",
    );
    // Raw Postgres details never reach the user.
    expect(toUserMessage({ code: "XX000", message: 'relation "secret_table" does not exist' })).toBe(
      "Something went wrong. Please try again.",
    );
  });
});

describe("handle validation", () => {
  it("lower-cases, checks the format and refuses reserved names", () => {
    expect(handleSchema.safeParse({ handle: "Sam_Rivera" })).toMatchObject({ success: true, data: { handle: "sam_rivera" } });
    expect(handleSchema.safeParse({ handle: "ab" }).success).toBe(false);
    expect(handleSchema.safeParse({ handle: "has space" }).success).toBe(false);
    expect(handleSchema.safeParse({ handle: "Admin" }).success).toBe(false);
    expect(handleSchema.safeParse({ handle: "a".repeat(25) }).success).toBe(false);
  });
});
