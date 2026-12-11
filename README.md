# DLE

A marketplace for leasing and operating digital projects. Creators list SaaS products, web apps and tools they own; operators apply to lease and run them; both parties coordinate terms and handover in a shared lease workspace.

> **Discover. Lease. Operate. Grow.** The platform records coordination. It does **not** collect payments, hold funds, provide escrow or execute contracts, and it never promises income or returns.

The brand name is a working name: set `NEXT_PUBLIC_BRAND_NAME` (see `src/config/site.ts`).

## Stack

Next.js 16 (App Router, `proxy.ts`), TypeScript, Tailwind CSS v4, Supabase (Postgres, Auth, Storage), Zod, Lucide, Sonner. Tests run with Vitest and use PGlite (Postgres compiled to WASM) to execute the real migrations and RLS policies.

## Project layout

```
src/app/(site)        public pages: home, marketplace, projects/[slug], apply, pricing, u/[handle], info and legal pages
src/app/(workspace)   dashboard, creator, operator, leases/[id], admin (incl. plans), settings, notifications, onboarding
src/app/auth          sign-in, sign-up, password reset, email confirm and sign-out routes
src/app/actions       server actions (every one validates input and runs as the signed-in user)
src/lib               supabase clients, session helpers, queries, plans, validation, formatting, storage rules
src/lib/security      CSP builder, upload signature checks and image metadata stripping
supabase/migrations   schema, RLS & guard triggers, workflow functions, storage buckets & policies
supabase/functions    billing-webhook edge function (not deployed; see its README)
supabase/seed.sql     LOCAL demo data only (every row labelled "DEMO DATA — NOT A REAL LISTING")
tests/db              database security and journey tests (PGlite)
tests/unit            validation, formatting and parsing tests
```

## Brand

The identity is kept in three places so it can change after final name clearance:

- `src/config/site.ts`:
  - `siteConfig`: the name (or `NEXT_PUBLIC_BRAND_NAME`), tagline and principle;
  - `brandCopy`: the headline and the creator and operator lines;
  - `brandAssets`: the logo file paths.
- `public/brand/`: the "dle" mark as transparent PNGs in navy, cream and white, the navy tile, and the full lockups. Replace the files and keep their names.
- `src/app/globals.css`: the colour tokens.
  - Brand colours: Amalfi, Citrus, Sea Breeze, Cream, and the logo navy `#0F3473`.
  - Neutrals: `#FCFBF7` background, `#172033` foreground, `#667085` muted, `#E7E5DF` border.

The tab and home-screen icons are generated from the tile: `src/app/icon.png` and `src/app/apple-icon.png`.

## Security model

- **RLS on every table.** Public visitors can read published listings only. Owners edit only their own drafts. Applications are visible only to the applicant, the receiving creator and admins. Lease workspaces are visible only to the two parties and admins.
- **Guard triggers** stop clients changing protected columns (status, review flags, demo flag, suspension). State changes happen only through `SECURITY DEFINER` functions that re-check the caller: submit for review, moderation, accept or decline applications, lease terms, acknowledgements, status and handover.
- **Accounts.** Each sign-up gets four rows, created by one trigger in the same transaction as the auth user, so no account is ever half created. The four rows are `profiles_public` (an anonymous display name and handle `userxxxxxxxx`, roles, niches; readable by anyone), `profiles_private` (email, phone, legal name; owner and admins only), `entitlements` (DLE plan; the owner can read it, only the service role writes it) and `operator_prefs` (owner and admins only).
- **Admins** come only from the JWT claim `app_metadata.role = 'admin'`. `app_metadata` can be changed only with the service role, never by the user, so sign-up data cannot grant admin rights. The database checks the same claim in `public.is_admin()`.
- **Storage:** `project-media` is public-read, with writes limited to the owner's folder of an editable project. `project-evidence` is **private**, readable only by its uploader and admins through 5-minute signed URLs. Both buckets enforce MIME types and size limits, and the server verifies every upload before recording it.
- **Plans** (`src/lib/plans.ts`, mirrored in `20261208000400_plans.sql`) are enforced in Postgres, not only in the UI. Free members can browse, save and draft. Basic ($29/month) unlocks submitting listings, applying, metric values and the lease workspace. Pro ($99 per 3 months, capped at 15 seats by a trigger) adds recommendations, priority review and a badge. Accepting or declining applications, an existing lease and deleting your account are always free. An hourly pg_cron job (`enforce_plan_expiry`) pauses published listings when a plan ends and resumes them on renewal.
- **Public profiles** live at `/u/<handle>`. Visitors can read only the public columns of `profiles_public` (column grants); members read their own full row through the `my_profile` view, admins through `admin_profiles`. Handles can change once per 30 days, and old handles stay reserved for 30 days.
- **Rate limits** in Postgres: 10 applications, 10 reports and 5 plan requests per day; 3 handle changes per 30 days.
- **Headers:** a nonce-based CSP (no `unsafe-eval` in production), HSTS, `X-Frame-Options: DENY`, nosniff, Referrer-Policy and Permissions-Policy. Uploads are checked by magic bytes, and image metadata (EXIF, GPS) is stripped.
- The service-role key is **not used** anywhere in the Next.js app. `npm run build` fails if it ever appears in the browser bundle. The only code that uses it is the `billing-webhook` edge function, server-side, to write `entitlements`.

## Local development

```bash
npm install
npm run dev
```

Create a `.env` file in the project root (it is git-ignored) with these keys:

```bash
NEXT_PUBLIC_SITE_URL=http://localhost:3000        # no trailing slash
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon or publishable key>
NEXT_PUBLIC_BRAND_NAME=DLE
NEXT_PUBLIC_CONTACT_EMAIL=
NEXT_PUBLIC_SHOW_DEMO_DATA=false                  # true only with local demo data
NEXT_PUBLIC_GOOGLE_AUTH=false                     # true once Google is enabled in Supabase
```

The app never uses the Supabase service-role key: do not add it here, and never with a `NEXT_PUBLIC_` prefix.

### Test database on the free Supabase plan (no Docker needed)

1. Create a free project at supabase.com. Use a separate project for testing, not your production one.
2. In SQL Editor → New query, paste and run `supabase/setup/1-schema.sql`. That file is all the migrations in one file; regenerate it with `npm run db:bundle` after changing a migration.
3. Optionally run `supabase/setup/2-demo-data.sql` to add three fictional DEMO DATA listings, and set `NEXT_PUBLIC_SHOW_DEMO_DATA=true`.
4. For faster testing, turn off Authentication → Sign In / Providers → Email → "Confirm email". The free plan sends only a few auth emails per hour.
5. Put the Project URL and anon key in `.env`, then run `npm run db:check` to verify the tables, storage buckets and auth (including Google).

Alternatively, with Docker you can run the database locally: `npx supabase start`, then `npx supabase db reset`, which applies the migrations and `seed.sql`. Set `NEXT_PUBLIC_SHOW_DEMO_DATA=true` locally to see the demo listings.

### Changing the schema

Every schema change is a new file in `supabase/migrations/`, committed to git. Never edit a migration that has already been applied.

```bash
npx supabase migration new <name>   # creates supabase/migrations/<timestamp>_<name>.sql
npm run db:types                    # regenerate src/types/database.ts (typed Supabase clients)
npm run db:bundle                   # regenerate the SQL-editor bundle in supabase/setup/
npm test                            # applies every migration to an in-memory Postgres and checks RLS
npx supabase db push                # apply to the linked project (after `npx supabase link`)
```

A test fails if `src/types/database.ts` is out of date.

### Quality checks

```bash
npm run typecheck   # next typegen + tsc
npm run lint
npm test            # RLS, accounts, workflows, storage policies, seed, generated types, validation
npm run build       # on low-memory machines: NEXT_BUILD_CPUS=1 npm run build
```

## Deployment checklist (Supabase + Vercel)

1. **Create a Supabase project.** Then either `npx supabase link --project-ref <ref>` and `npx supabase db push`, or run `supabase/setup/1-schema.sql` in the SQL editor. **Do not run `seed.sql` in production.**
2. **Check storage:** the buckets `project-media` (public) and `project-evidence` (private) exist, with the policies from `20261127000400_storage.sql`.
3. **Auth:** under Authentication → URL configuration, set the Site URL to your production domain, and add `https://<domain>/auth/confirm` (plus preview URLs if needed) to the redirect allow list. Keep email confirmation enabled. Configure custom SMTP before launch, because the default sender is rate-limited.
   **Google sign-in (optional):** the Google client secret lives only in Supabase.
   - In Google Cloud Console, open APIs & Services → Credentials → your OAuth client (type "Web application").
     - Under *Authorised JavaScript origins*, add your site URL (and `http://localhost:3000` for development).
     - Under *Authorised redirect URIs*, add `https://<project-ref>.supabase.co/auth/v1/callback`.
   - In Supabase, open Authentication → Sign In / Providers → Google, enable it, and paste the Client ID and Client Secret.
   - On the Google OAuth consent screen, set the app name, support email and logo, then publish the app so it is not limited to test users.
   - Set `NEXT_PUBLIC_GOOGLE_AUTH=true` in Vercel (and in `.env` for development). New Google users land on onboarding. Google's name for them is stored privately and is never shown to other members.
   - Never commit the downloaded `client_secret_*.json` file. It is already in `.gitignore`.
4. **Enable pg_cron** (Database → Extensions) before applying `20261208000400_plans.sql`, so the hourly plan-expiry job is scheduled. Members with no paid plan cannot keep listings published, so grant plans (including your own) at `/admin/plans`. Until a payment provider is connected, members request a plan at `/pricing/request` and an admin grants it there.
5. **Grant the first admin** in the SQL editor, after that person has signed up. The change takes effect when they next sign in, because the role travels in their login token:
   ```sql
   update auth.users
      set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role": "admin"}'
    where email = 'admin@yourdomain.com';
   ```
   To remove admin rights, run the same update with `raw_app_meta_data - 'role'`.
6. **Vercel:** import the repository and set `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_BRAND_NAME`, `NEXT_PUBLIC_CONTACT_EMAIL`, `NEXT_PUBLIC_SHOW_DEMO_DATA=false`, and `NEXT_PUBLIC_GOOGLE_AUTH` (`true` once Google is set up). Deploy.
7. **Smoke test production:** sign up, onboard as a creator by pasting a project URL, finish the draft listing and submit it with evidence, approve it as admin, apply as a second account, accept, and complete the lease workflow.
8. **Before public launch:** replace the draft Terms and Privacy pages (`/legal/*`) with professionally reviewed versions, and set a real contact address.

## Out of scope for this release (by design)

Collecting lease payments, payouts, escrow, e-signatures, messaging beyond lease notes, transactional email beyond Supabase Auth emails, and featured listings. DLE plans are granted by an admin for now; online checkout plugs into `supabase/functions/billing-webhook` once a payment provider is chosen.
