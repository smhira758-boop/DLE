/**
 * Contract between the billing webhook and a payment provider.
 *
 * DLE only sells its own subscriptions. An adapter turns one provider's
 * webhook into a plan change for one DLE user. It never touches lease money.
 */

export type Plan = "free" | "basic" | "pro";
export type EntitlementStatus = "active" | "trialing" | "past_due" | "paused" | "cancelled" | "expired";

/** What a provider event means for DLE, after the adapter has read it. */
export interface EntitlementChange {
  /** DLE auth user id. Adapters read it from metadata DLE attached at checkout. */
  userId: string;
  plan: Plan;
  status: EntitlementStatus;
  /** End of the paid period. Null only for `free`. */
  currentPeriodEnd: Date | null;
  /** The provider's subscription id, stored in entitlements.provider_sub_id. */
  providerSubId: string | null;
}

export interface ParsedEvent {
  /** Provider's unique event id. With the provider name it is the dedupe key. */
  eventId: string;
  /** Provider's event type, kept for logs. */
  type: string;
  /** Raw JSON body, stored in webhook_events.payload. */
  payload: unknown;
  /** Null when the event is valid but irrelevant to plans (it is still recorded). */
  change: EntitlementChange | null;
}

export interface ProviderAdapter {
  /** Short name, stored in webhook_events.provider. */
  readonly name: string;
  /** Header carrying the signature, compared case-insensitively. */
  readonly signatureHeader: string;
  /**
   * Checks the signature over the exact raw body. Must be constant time and
   * must reject stale timestamps when the provider signs one.
   */
  verify(rawBody: string, signature: string, secret: string): Promise<boolean>;
  /** Parses a verified body. Throws on a malformed body. */
  parse(rawBody: string): ParsedEvent;
}

/**
 * Registered providers, keyed by the BILLING_PROVIDER env value. Empty until
 * DLE picks a payment provider: the function then answers 501 to every call.
 */
export const PROVIDER_ADAPTER: Readonly<Record<string, ProviderAdapter>> = Object.freeze({});

export function resolveAdapter(name: string | undefined): ProviderAdapter | null {
  if (!name) return null;
  return PROVIDER_ADAPTER[name] ?? null;
}

const encoder = new TextEncoder();

/** HMAC-SHA256 of `message`, hex encoded. Shared by adapters that sign this way. */
export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(message)));
  return Array.from(mac, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Constant-time string comparison. */
export function timingSafeEqual(a: string, b: string): boolean {
  const left = encoder.encode(a);
  const right = encoder.encode(b);
  let diff = left.length ^ right.length;
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i++) diff |= (left[i] ?? 0) ^ (right[i] ?? 0);
  return diff === 0;
}
