-- TEST PROJECTS ONLY. Never run this in your production project.
-- Adds three fictional listings labelled DEMO DATA. Show them with NEXT_PUBLIC_SHOW_DEMO_DATA=true.

-- LOCAL DEVELOPMENT ONLY. Supabase runs this file on `supabase db reset`;
-- it is NOT applied by `supabase db push`, so it never reaches production.
--
-- Every record below is fictional, flagged is_demo = true and labelled
-- "DEMO DATA — NOT A REAL LISTING". The app also hides is_demo listings unless
-- NEXT_PUBLIC_SHOW_DEMO_DATA=true.

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
values
  ('00000000-0000-4000-8000-00000000d001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'demo-creator-1@example.invalid', '{"full_name":"Demo Creator One"}', now(), now()),
  ('00000000-0000-4000-8000-00000000d002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'demo-creator-2@example.invalid', '{"full_name":"Demo Creator Two"}', now(), now())
on conflict (id) do nothing;

update public.profiles_public
   set display_name = case id when '00000000-0000-4000-8000-00000000d001' then 'Demo Creator One' else 'Demo Creator Two' end,
       is_creator = true,
       headline = 'Demo account — not a real person',
       bio = 'DEMO DATA. This profile exists only to illustrate the marketplace during local development.',
       onboarded_at = now()
 where id in ('00000000-0000-4000-8000-00000000d001', '00000000-0000-4000-8000-00000000d002');

insert into public.projects (
  id, creator_id, title, slug, tagline, description, category, project_stage, website_url, demo_url,
  tech_stack, target_audience, operating_tasks, required_skills, time_commitment, handover_support,
  operating_costs, status, ownership_evidence_reviewed, is_demo, submitted_at, reviewed_at, published_at
) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-00000000d001',
   'Ledgerly', 'demo-ledgerly',
   'DEMO DATA — NOT A REAL LISTING. Recurring invoices for independent designers.',
   'DEMO DATA — NOT A REAL LISTING. A fictional invoicing app used to preview the marketplace. It describes recurring invoices, payment reminders and a simple client portal so you can see how a SaaS listing is presented.',
   'saas', 'launched_revenue', null, 'https://example.com/demo',
   '{Next.js,PostgreSQL,Stripe}', 'Freelance designers and small studios',
   'Answer support email, triage bugs, run monthly product updates and manage marketing experiments.',
   '{Customer support,Product marketing,Basic TypeScript}', '10–15 hours per week',
   'Two onboarding calls and four weeks of async questions.',
   'Hosting and email delivery are paid by the operator (about USD 40/month in this fictional example).',
   'published', true, true, now() - interval '9 days', now() - interval '8 days', now() - interval '8 days'),
  ('00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-00000000d001',
   'Rankboard', 'demo-rankboard',
   'DEMO DATA — NOT A REAL LISTING. A searchable directory of remote-friendly agencies.',
   'DEMO DATA — NOT A REAL LISTING. A fictional directory web application with search, filters and submission moderation, included to show how a functional web app listing looks.',
   'web_app', 'launched_pre_revenue', null, 'https://example.com/demo',
   '{Remix,SQLite}', 'Companies hiring agencies',
   'Moderate new submissions weekly, refresh listings and explore sponsorship revenue.',
   '{Content operations,SEO}', '5–8 hours per week',
   'Written runbook and one handover call.', 'Hosting is included by the creator.',
   'published', true, true, now() - interval '5 days', now() - interval '4 days', now() - interval '4 days'),
  ('00000000-0000-4000-8000-0000000000a3', '00000000-0000-4000-8000-00000000d002',
   'Quoteform', 'demo-quoteform',
   'DEMO DATA — NOT A REAL LISTING. A price-quote calculator for print shops.',
   'DEMO DATA — NOT A REAL LISTING. A fictional calculator tool that lets print shops embed a quote form. It is pre-launch and functional, and it illustrates the tool category.',
   'tool', 'functional_prelaunch', null, 'https://example.com/demo',
   '{Vue,Supabase}', 'Independent print shops',
   'Launch the product, recruit first customers and collect feedback.',
   '{Sales,Customer onboarding}', 'Flexible',
   'Recorded walkthrough of the codebase.', 'Operator covers all running costs.',
   'published', true, true, now() - interval '2 days', now() - interval '1 day', now() - interval '1 day')
on conflict (id) do nothing;

insert into public.lease_terms (project_id, pricing_model, amount, currency, payment_interval,
  revenue_share_percent, revenue_definition, available_durations, allows_custom_duration,
  custom_duration_note, included_expenses, excluded_expenses, included_services, conditions)
values
  ('00000000-0000-4000-8000-0000000000a1', 'fixed', 100, 'USD', 'monthly', null, null,
   '{3,6,12}', true, 'Longer terms can be discussed.', 'Domain renewal', 'Hosting, email delivery, advertising',
   'Bug fixes for critical issues during the first month', 'Fictional example terms.'),
  ('00000000-0000-4000-8000-0000000000a2', 'hybrid', 40, 'USD', 'monthly', 15,
   'Gross sponsorship revenue collected during the lease, before taxes.',
   '{6,12}', false, null, 'Hosting', 'Advertising', 'Monthly check-in call', 'Fictional example terms.'),
  ('00000000-0000-4000-8000-0000000000a3', 'revenue_share', null, 'USD', null, 20,
   'Subscription revenue received from customers during the lease.',
   '{12}', true, 'Open to an initial 3-month trial period.', null, 'All operating costs', null, 'Fictional example terms.')
on conflict (project_id) do nothing;

insert into public.project_metrics (project_id, metric, value, currency, period_note) values
  ('00000000-0000-4000-8000-0000000000a1', 'users', 140, null, 'Fictional figure'),
  ('00000000-0000-4000-8000-0000000000a1', 'monthly_revenue', 900, 'USD', 'Fictional figure'),
  ('00000000-0000-4000-8000-0000000000a2', 'monthly_visitors', 3200, null, 'Fictional figure')
on conflict (project_id, metric) do nothing;
