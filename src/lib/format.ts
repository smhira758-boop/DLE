import { INTERVAL_LABELS } from "@/lib/labels";
import type { PaymentInterval, PricingModel } from "@/types/domain";

export function formatMoney(amount: number | string | null | undefined, currency = "USD") {
  if (amount === null || amount === undefined || amount === "") return "—";
  const value = typeof amount === "string" ? Number(amount) : amount;
  if (!Number.isFinite(value)) return "—";
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: value % 1 === 0 ? 0 : 2,
    }).format(value);
  } catch {
    return `${currency} ${value.toLocaleString("en-US")}`;
  }
}

export function formatNumber(value: number | string | null | undefined) {
  if (value === null || value === undefined || value === "") return "—";
  const n = typeof value === "string" ? Number(value) : value;
  return Number.isFinite(n) ? new Intl.NumberFormat("en-US").format(n) : "—";
}

export function formatPercent(value: number | string | null | undefined) {
  if (value === null || value === undefined || value === "") return "—";
  const n = typeof value === "string" ? Number(value) : value;
  return Number.isFinite(n) ? `${Number(n.toFixed(2))}%` : "—";
}

interface PriceInput {
  pricing_model: PricingModel;
  amount: number | string | null;
  currency: string;
  payment_interval: PaymentInterval | null;
  revenue_share_percent: number | string | null;
}

/** Primary headline price for a listing, e.g. "$100 / month" or "20% revenue share". */
export function formatLeasePrice(t: PriceInput): { primary: string; secondary: string | null } {
  const interval = t.payment_interval ? ` / ${INTERVAL_LABELS[t.payment_interval]}` : "";
  if (t.pricing_model === "fixed") {
    return { primary: `${formatMoney(t.amount, t.currency)}${interval}`, secondary: null };
  }
  if (t.pricing_model === "revenue_share") {
    return { primary: `${formatPercent(t.revenue_share_percent)} of revenue`, secondary: null };
  }
  return {
    primary: `${formatMoney(t.amount, t.currency)}${interval}`,
    secondary: `+ ${formatPercent(t.revenue_share_percent)} of revenue`,
  };
}

export function formatDurations(durations: number[], allowsCustom: boolean) {
  const sorted = [...durations].sort((a, b) => a - b);
  const parts = sorted.map((d) => (d === 12 ? "12 mo" : `${d} mo`));
  if (allowsCustom) parts.push("custom");
  return parts.length ? parts.join(" · ") : "—";
}

export function formatDurationMonths(months: number | string | null | undefined) {
  if (months === null || months === undefined || months === "") return null;
  const n = Number(months);
  if (!Number.isFinite(n)) return null;
  return n === 1 ? "1 month" : `${n} months`;
}

const dateFormatter = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });
const dateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  // Plain dates (YYYY-MM-DD) are calendar dates; do not shift them by timezone.
  const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00`) : new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : dateFormatter.format(d);
}

export function formatDateTime(value: string | null | undefined) {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : dateTimeFormatter.format(d);
}

/** Matches the anonymous name every account starts with, e.g. "user_1a2b3c4d". */
export const DEFAULT_DISPLAY_NAME = /^user_[0-9a-f]{8}$/;

export function isDefaultDisplayName(name: string | null | undefined) {
  return DEFAULT_DISPLAY_NAME.test((name ?? "").trim());
}

/**
 * Up to two initials for an avatar. Default handles use their id characters rather
 * than "U", and one-word names use their first two letters.
 */
export function initials(name: string | null | undefined) {
  const clean = (name || "").trim();
  if (!clean) return "?";
  if (isDefaultDisplayName(clean)) return clean.slice(5, 7).toUpperCase();
  const words = clean.split(/[\s._-]+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
  if (words.length === 0) return "?";
  if (words.length === 1) return [...words[0]!].slice(0, 2).join("").toUpperCase();
  return (words[0]![0]! + words[1]![0]!).toUpperCase();
}

/** A stable avatar hue for a user id (or any string). */
export function avatarHue(seed: string | null | undefined) {
  let hash = 0;
  for (const ch of seed ?? "") hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  return Math.abs(hash) % 360;
}

export function displayName(name: string | null | undefined) {
  return name?.trim() || "Unnamed member";
}

export function slugify(input: string) {
  return input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
}

/** Accept only same-site relative redirect targets. */
export function safeNextPath(next: string | null | undefined, fallback = "/") {
  if (!next || typeof next !== "string") return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
