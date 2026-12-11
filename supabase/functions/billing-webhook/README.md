# billing-webhook

Receives subscription events from a payment provider and updates `public.entitlements`.
It is **not deployed**. Until a provider adapter is registered, every request gets `501 billing_provider_not_configured`.

DLE only bills for its own Basic and Pro plans. This function never handles lease payments between creators and operators.

## Flow

1. `POST` only. Bodies over 256 KB are refused.
2. The adapter named by `BILLING_PROVIDER` checks the signature header against `BILLING_WEBHOOK_SECRET` over the raw body. A missing or bad signature gets `401`.
3. The event is stored in `public.webhook_events`, keyed on `(provider, event_id)`. A replay of an already processed event returns `200` with `duplicate: true` and changes nothing.
4. If the event maps to a plan change, the user's `entitlements` row is upserted, then `enforce_plan_expiry(user_id)` pauses or resumes their listings right away.
5. `processed_at` is set and the function returns `200`.

A change refused by a database rule, such as `PRO_SEATS_FULL` when all 15 Pro seats are taken, returns `200` so the provider stops retrying. The event stays with `processed_at` null so an admin can refund or grant manually from `/admin/plans`.

## Adding a provider

1. Write an object that implements `ProviderAdapter` in `adapter.ts`:
   - `verify` must compare in constant time. `timingSafeEqual` and `hmacSha256Hex` are provided.
   - `parse` returns the event id, its type and, for subscription events, an `EntitlementChange`. Read the DLE user id from metadata you attach at checkout. Never trust an email address for this.
2. Register it in `PROVIDER_ADAPTER` under its name.
3. Set the secrets and deploy:

```sh
supabase secrets set BILLING_PROVIDER=<name> BILLING_WEBHOOK_SECRET=<signing secret>
supabase functions deploy billing-webhook --no-verify-jwt
```

`--no-verify-jwt` is needed because providers do not send a Supabase JWT. The signature check takes its place.
`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are injected by Supabase; never put the service role key anywhere else.

## Local check

```sh
supabase functions serve billing-webhook --no-verify-jwt
curl -i -X POST http://localhost:54321/functions/v1/billing-webhook -d '{}'
# HTTP/1.1 501  {"error":"billing_provider_not_configured"}
```
