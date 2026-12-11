// Supabase Edge Function (Deno). Not deployed: see README.md.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { resolveAdapter, type EntitlementChange } from "./adapter.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BODY_BYTES = 256 * 1024;

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

function validChange(change: EntitlementChange): boolean {
  if (!UUID.test(change.userId)) return false;
  if (change.plan !== "free" && !(change.currentPeriodEnd instanceof Date)) return false;
  if (change.currentPeriodEnd && Number.isNaN(change.currentPeriodEnd.getTime())) return false;
  return true;
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return json(405, { error: "method_not_allowed" });

  const adapter = resolveAdapter(Deno.env.get("BILLING_PROVIDER"));
  const secret = Deno.env.get("BILLING_WEBHOOK_SECRET");
  if (!adapter || !secret) return json(501, { error: "billing_provider_not_configured" });

  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (declaredLength > MAX_BODY_BYTES) return json(413, { error: "payload_too_large" });
  const rawBody = await request.text();
  if (rawBody.length > MAX_BODY_BYTES) return json(413, { error: "payload_too_large" });

  const signature = request.headers.get(adapter.signatureHeader);
  if (!signature || !(await adapter.verify(rawBody, signature, secret))) {
    return json(401, { error: "invalid_signature" });
  }

  let event;
  try {
    event = adapter.parse(rawBody);
  } catch (error) {
    console.error("[billing-webhook] unparseable event", error);
    return json(400, { error: "malformed_event" });
  }

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Dedupe on (provider, event_id). A replay of a processed event is a no-op.
  const { data: inserted, error: insertError } = await supabase
    .from("webhook_events")
    .upsert(
      { provider: adapter.name, event_id: event.eventId, payload: event.payload },
      { onConflict: "provider,event_id", ignoreDuplicates: true },
    )
    .select("event_id");
  if (insertError) {
    console.error("[billing-webhook] could not record event", insertError);
    return json(500, { error: "storage_failed" });
  }
  if (!inserted?.length) {
    const { data: existing } = await supabase
      .from("webhook_events")
      .select("processed_at")
      .eq("provider", adapter.name)
      .eq("event_id", event.eventId)
      .maybeSingle();
    if (existing?.processed_at) return json(200, { received: true, duplicate: true });
  }

  const change = event.change;
  if (change) {
    if (!validChange(change)) {
      console.error("[billing-webhook] event maps to an invalid change", event.type, event.eventId);
      return json(200, { received: true, applied: false });
    }
    const { error: upsertError } = await supabase.from("entitlements").upsert(
      {
        user_id: change.userId,
        plan: change.plan,
        status: change.status,
        current_period_end: change.currentPeriodEnd?.toISOString() ?? null,
        provider_sub_id: change.providerSubId,
      },
      { onConflict: "user_id" },
    );
    if (upsertError) {
      // PRO_SEATS_FULL and similar rule violations will not succeed on retry.
      // The event stays unprocessed for an admin to resolve (refund or grant).
      console.error("[billing-webhook] entitlement update refused", event.eventId, upsertError.message);
      const retryable = !upsertError.code || upsertError.code.startsWith("08") || upsertError.code === "57P01";
      return json(retryable ? 500 : 200, { received: true, applied: false });
    }
    const { error: enforceError } = await supabase.rpc("enforce_plan_expiry", { p_user_id: change.userId });
    if (enforceError) console.error("[billing-webhook] enforce_plan_expiry failed", enforceError.message);
  }

  await supabase
    .from("webhook_events")
    .update({ processed_at: new Date().toISOString() })
    .eq("provider", adapter.name)
    .eq("event_id", event.eventId);

  return json(200, { received: true, applied: Boolean(change) });
});
