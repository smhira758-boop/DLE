import { beforeAll, describe, expect, it } from "vitest";
import { RESERVED_HANDLES } from "@/lib/validations";
import { createDb, type Db } from "./harness";

let db: Db;
let freeCreator: string;
let basicCreator: string;
let freeOperator: string;
let basicOperator: string;
let expiredOperator: string;
let adminX: string;
let publishedId: string;

async function expectError(promise: Promise<unknown>, pattern?: RegExp) {
  let error: (Error & { code?: string }) | null = null;
  try {
    await promise;
  } catch (e) {
    error = e as Error & { code?: string };
  }
  expect(error, "expected the database to refuse this operation").not.toBeNull();
  if (pattern) expect(error!.message).toMatch(pattern);
  return error!;
}

const setPlan = (userId: string, plan: string, end: string | null = "now() + interval '1 month'") =>
  db.admin(
    `update public.entitlements set plan = $2, status = 'active', current_period_end = ${end ?? "null"} where user_id = $1`,
    [userId, plan],
  );

let slugCounter = 0;
/** A complete listing inserted directly (as the database owner), in the given status. */
async function makeProject(creatorId: string, status: "draft" | "published") {
  slugCounter += 1;
  const [row] = await db.admin<{ id: string }>(
    `insert into public.projects (creator_id, title, slug, tagline, description, category, project_stage, operating_tasks,
       demo_url, status, published_at)
     values ($1, 'Plan Test ' || $2, 'plan-test-' || $2, 'A tagline long enough to pass', $3, 'saas', 'launched_revenue',
       'Answer support and ship small improvements.', 'https://demo.example.test', $4::public.project_status,
       case when $4::text = 'published' then now() end)
     returning id`,
    [creatorId, String(slugCounter), "A description that is comfortably longer than eighty characters so the listing counts as complete.", status],
  );
  await db.admin(`insert into public.project_media (project_id, file_path, media_type) values ($1, $2, 'image')`, [
    row.id,
    `${creatorId}/${row.id}/shot.png`,
  ]);
  await db.admin(
    `insert into public.project_evidence (project_id, storage_path, file_name, evidence_type) values ($1, $2, 'r.pdf', 'domain_registrar')`,
    [row.id, `${creatorId}/${row.id}/r.pdf`],
  );
  await db.admin(
    `insert into public.lease_terms (project_id, pricing_model, amount, currency, payment_interval, available_durations, allows_custom_duration)
     values ($1, 'fixed', 100, 'USD', 'monthly', '{3,6}', false)`,
    [row.id],
  );
  await db.admin(
    `insert into public.project_metrics (project_id, metric, value, currency, evidence_status) values ($1, 'monthly_revenue', 900, 'USD', 'evidence_reviewed')`,
    [row.id],
  );
  return row.id;
}

const applySql = `insert into public.applications (project_id, operator_id, introduction, experience, operating_plan, availability)
  values ($1, $2, 'I run small SaaS products full time.', 'Five years running B2B SaaS support and growth.',
          'Stabilise support, then grow through partnerships.', '15 hours per week') returning id`;

beforeAll(async () => {
  db = await createDb();
  freeCreator = await db.createUser("fc@example.test");
  basicCreator = await db.createUser("bc@example.test");
  freeOperator = await db.createUser("fo@example.test");
  basicOperator = await db.createUser("bo@example.test");
  expiredOperator = await db.createUser("eo@example.test");
  adminX = await db.createUser("admin@example.test");
  await db.grantAdmin(adminX);
  await setPlan(basicCreator, "basic");
  await setPlan(basicOperator, "basic");
  await setPlan(expiredOperator, "basic", "now() - interval '1 day'");
  publishedId = await makeProject(basicCreator, "published");
}, 60_000);

describe("plan lookups", () => {
  it("reports the effective plan and treats an expired plan as free", async () => {
    const plan = async (u: string) => (await db.as<{ p: string }>(u, `select public.current_plan() as p`))[0].p;
    expect(await plan(freeOperator)).toBe("free");
    expect(await plan(basicOperator)).toBe("basic");
    expect(await plan(expiredOperator)).toBe("free");
    const [row] = await db.as<{ b: boolean; p: boolean }>(basicOperator, `select public.has_plan('basic') as b, public.has_plan('pro') as p`);
    expect(row).toEqual({ b: true, p: false });
  });

  it("is not callable anonymously, except the public seat counter", async () => {
    await expectError(db.as(null, `select public.current_plan()`), /permission denied/);
    await expectError(db.as(null, `select public.has_plan('basic')`), /permission denied/);
    const [row] = await db.as<{ n: number }>(null, `select public.pro_seats_left() as n`);
    expect(row.n).toBe(15);
  });
});

describe("free members", () => {
  it("cannot submit a listing for review, but can still create and edit drafts", async () => {
    const draft = await makeProject(freeCreator, "draft");
    await db.as(freeCreator, `update public.projects set tagline = 'An edited tagline for the draft' where id = $1`, [draft]);
    const [own] = await db.as<{ tagline: string }>(freeCreator, `select tagline from public.projects where id = $1`, [draft]);
    expect(own.tagline).toBe("An edited tagline for the draft");
    const error = await expectError(db.as(freeCreator, `select public.submit_project_for_review($1)`, [draft]), /PLAN_REQUIRED:basic/);
    expect(error.code).toBe("42501");
    const inserted = await db.as<{ id: string }>(
      freeCreator,
      `insert into public.projects (creator_id, title, slug) values ($1, 'Fresh draft', 'fresh-draft-free') returning id`,
      [freeCreator],
    );
    expect(inserted).toHaveLength(1);
  });

  it("cannot apply to operate", async () => {
    await expectError(db.as(freeOperator, applySql, [publishedId, freeOperator]), /row-level security/);
    await expectError(db.as(expiredOperator, applySql, [publishedId, expiredOperator]), /row-level security/);
  });

  it("sees which metrics exist and their badges, but not the values", async () => {
    expect(await db.as(freeOperator, `select value from public.project_metrics where project_id = $1`, [publishedId])).toHaveLength(0);
    expect(await db.as(expiredOperator, `select value from public.project_metrics where project_id = $1`, [publishedId])).toHaveLength(0);
    await expectError(db.as(null, `select value from public.project_metrics where project_id = $1`, [publishedId]), /permission denied/);
    const flags = await db.as(null, `select * from public.listing_metric_flags($1)`, [publishedId]);
    expect(flags).toEqual([{ metric: "monthly_revenue", evidence_status: "evidence_reviewed" }]);
  });

  it("can still accept an application they received", async () => {
    const project = await makeProject(freeCreator, "published");
    const [app] = await db.as<{ id: string }>(basicOperator, applySql, [project, basicOperator]);
    const [lease] = await db.as<{ id: string }>(freeCreator, `select public.accept_application($1) as id`, [app.id]);
    expect(lease.id).toBeTruthy();
    // ...and keeps working in that lease.
    await db.as(freeCreator, `select public.add_lease_note($1, 'Kick-off call booked for Monday.')`, [lease.id]);
  });
});

describe("basic members", () => {
  it("can submit, apply and read metric values", async () => {
    const draft = await makeProject(basicCreator, "draft");
    await db.as(basicCreator, `select public.submit_project_for_review($1)`, [draft]);
    const [row] = await db.admin<{ status: string }>(`select status from public.projects where id = $1`, [draft]);
    expect(row.status).toBe("pending_review");

    expect(await db.as(basicOperator, applySql, [publishedId, basicOperator])).toHaveLength(1);
    const values = await db.as<{ value: string }>(basicOperator, `select value from public.project_metrics where project_id = $1`, [publishedId]);
    expect(Number(values[0].value)).toBe(900);
  });
});

describe("plan expiry", () => {
  it("pauses an expired creator's listing and restores it when an admin grants a plan", async () => {
    const creator = await db.createUser("lapsing@example.test");
    await setPlan(creator, "basic");
    const project = await makeProject(creator, "published");
    await setPlan(creator, "basic", "now() - interval '1 hour'");

    await db.asService(`select public.enforce_plan_expiry()`);
    const [paused] = await db.admin<{ status: string; paused_reason: string }>(
      `select status, paused_reason from public.projects where id = $1`,
      [project],
    );
    expect(paused).toEqual({ status: "paused", paused_reason: "plan_expired" });
    const log = await db.admin(`select action from public.project_reviews where project_id = $1 and action = 'paused'`, [project]);
    expect(log).toHaveLength(1);

    // The creator cannot bring it back by hand while on Free.
    await expectError(db.as(creator, `select public.set_project_visibility($1, 'resume')`, [project]), /PLAN_REQUIRED/);

    await db.as(adminX, `select public.admin_set_plan($1, 'basic', 1, 'Paid by bank transfer')`, [creator]);
    const [back] = await db.admin<{ status: string; paused_reason: string | null }>(
      `select status, paused_reason from public.projects where id = $1`,
      [project],
    );
    expect(back).toEqual({ status: "published", paused_reason: null });
    const audit = await db.admin(`select note from public.admin_audit_log where action = 'plan.set' and target_id = $1`, [creator]);
    expect(audit[0].note).toMatch(/basic for 1 months: Paid by bank transfer/);
  });

  it("is not callable by members", async () => {
    await expectError(db.as(basicCreator, `select public.enforce_plan_expiry()`), /permission denied/);
  });
});

describe("admin_set_plan and the Pro seat cap", () => {
  it("refuses non-admins with 42501", async () => {
    const error = await expectError(db.as(basicOperator, `select public.admin_set_plan($1, 'pro', 3, null)`, [basicOperator]));
    expect(error.code).toBe("42501");
  });

  it("refuses the 16th Pro seat", async () => {
    const pros: string[] = [];
    for (let i = 0; i < 16; i += 1) pros.push(await db.createUser(`pro${i}@example.test`));
    for (const u of pros.slice(0, 15)) await db.as(adminX, `select public.admin_set_plan($1, 'pro', 3, null)`, [u]);
    expect((await db.as<{ n: number }>(null, `select public.pro_seats_left() as n`))[0].n).toBe(0);
    await expectError(db.as(adminX, `select public.admin_set_plan($1, 'pro', 3, null)`, [pros[15]]), /PRO_SEATS_FULL/);
    // The cap holds for direct service-role writes (the payment webhook) too.
    await expectError(
      db.asService(`update public.entitlements set plan = 'pro', current_period_end = now() + interval '3 months' where user_id = $1`, [pros[15]]),
      /PRO_SEATS_FULL/,
    );
    // An existing Pro member can be renewed.
    await db.as(adminX, `select public.admin_set_plan($1, 'pro', 3, 'Renewal')`, [pros[0]]);
  });
});

describe("plan requests", () => {
  it("lets members request access and read only their own requests", async () => {
    await db.as(freeOperator, `insert into public.plan_requests (plan, message) values ('basic', 'Early tester')`);
    expect(await db.as(freeOperator, `select plan from public.plan_requests`)).toHaveLength(1);
    expect(await db.as(freeCreator, `select plan from public.plan_requests`)).toHaveLength(0);
    expect(await db.as(adminX, `select plan from public.plan_requests`)).toHaveLength(1);
    await expectError(
      db.as(freeCreator, `insert into public.plan_requests (user_id, plan) values ($1, 'basic')`, [freeOperator]),
      /permission denied/,
    );
  });

  it("allows at most 5 requests a day", async () => {
    const u = await db.createUser("requester@example.test");
    for (let i = 0; i < 5; i += 1) {
      await db.as(u, `insert into public.plan_requests (plan) values ('basic')`);
      await db.admin(`update public.plan_requests set status = 'done' where user_id = $1`, [u]);
    }
    await expectError(db.as(u, `insert into public.plan_requests (plan) values ('basic')`), /RATE_LIMITED/);
  });
});

describe("anonymous access", () => {
  it("cannot read private tables", async () => {
    for (const table of ["profiles_private", "entitlements", "operator_prefs", "plan_requests", "webhook_events", "handle_history"]) {
      await expectError(db.as(null, `select * from public.${table}`), /permission denied/);
    }
    await expectError(db.as(freeOperator, `select * from public.webhook_events`), /permission denied/);
  });

  it("sees only the public profile columns", async () => {
    const rows = await db.as(null, `select id, handle, display_name, niches from public.profiles_public where id = $1`, [freeOperator]);
    expect(rows).toHaveLength(1);
    for (const column of ["last_active_at", "suspended_at", "region", "onboarded_at", "avg_response_hrs"]) {
      await expectError(db.as(null, `select ${column} from public.profiles_public`), /permission denied/);
      await expectError(db.as(freeCreator, `select ${column} from public.profiles_public`), /permission denied/);
    }
    // Members read their own full row, admins everyone's.
    const own = await db.as(freeCreator, `select id, last_active_at from public.my_profile`);
    expect(own).toHaveLength(1);
    expect(own[0].id).toBe(freeCreator);
    expect(await db.as(freeCreator, `select id from public.admin_profiles`)).toHaveLength(0);
    expect((await db.as(adminX, `select id from public.admin_profiles`)).length).toBeGreaterThan(5);
  });

  it("gets nothing for unknown or suspended handles", async () => {
    expect(await db.as(null, `select * from public.get_public_profile('nobody_here')`)).toHaveLength(0);
    const [{ handle }] = await db.admin<{ handle: string }>(`select handle from public.profiles_public where id = $1`, [freeCreator]);
    expect(await db.as(null, `select display_name from public.get_public_profile($1)`, [handle])).toHaveLength(1);
    const suspended = await db.createUser("gone@example.test");
    const [{ handle: goneHandle }] = await db.admin<{ handle: string }>(`select handle from public.profiles_public where id = $1`, [suspended]);
    await db.admin(`update public.profiles_public set suspended_at = now() where id = $1`, [suspended]);
    expect(await db.as(null, `select * from public.get_public_profile($1)`, [goneHandle])).toHaveLength(0);
  });
});

describe("handles", () => {
  it("reserves every handle the app reserves", async () => {
    const rows = await db.admin<{ handle: string; reserved: boolean }>(
      `select h as handle, public.is_reserved_handle(h) as reserved from unnest($1::text[]) as h`,
      [[...RESERVED_HANDLES]],
    );
    expect(rows.filter((r) => !r.reserved).map((r) => r.handle)).toEqual([]);
  });

  it("gives new members user + 8 hex characters of their id", async () => {
    const [row] = await db.admin<{ handle: string; id: string }>(`select handle, id::text from public.profiles_public where id = $1`, [freeOperator]);
    expect(row.handle).toBe(`user${row.id.slice(0, 8)}`);
  });

  it("refuses invalid, reserved and duplicate handles (case-insensitive)", async () => {
    await expectError(db.as(freeOperator, `select public.set_handle('ab')`), /HANDLE_INVALID/);
    await expectError(db.as(freeOperator, `select public.set_handle('bad-handle!')`), /HANDLE_INVALID/);
    for (const reserved of ["admin", "Dashboard", "pricing", "u"]) {
      await expectError(db.as(freeOperator, `select public.set_handle($1)`, [reserved]), /HANDLE_RESERVED|HANDLE_INVALID/);
    }
    await db.as(freeCreator, `select public.set_handle('Taken_Name')`);
    await expectError(db.as(freeOperator, `select public.set_handle('TAKEN_name')`), /HANDLE_TAKEN/);
    // Clients cannot write the column directly.
    await expectError(db.as(freeOperator, `update public.profiles_public set handle = 'sneaky' where id = $1`, [freeOperator]), /permission denied/);
  });

  it("allows one change per 30 days and keeps released handles reserved", async () => {
    const u = await db.createUser("mover@example.test");
    await db.as(u, `select public.set_handle('first_choice')`);
    await expectError(db.as(u, `select public.set_handle('second_choice')`), /HANDLE_TOO_SOON/);

    await db.admin(`update public.profiles_public set handle_changed_at = now() - interval '31 days' where id = $1`, [u]);
    await db.as(u, `select public.set_handle('second_choice')`);
    const other = await db.createUser("squatter@example.test");
    await expectError(db.as(other, `select public.set_handle('first_choice')`), /HANDLE_TAKEN/);
  });

  it("allows at most 3 handle changes in 30 days", async () => {
    const u = await db.createUser("busy@example.test");
    for (const h of ["busy_one", "busy_two", "busy_three"]) {
      await db.admin(`update public.profiles_public set handle_changed_at = null where id = $1`, [u]);
      await db.as(u, `select public.set_handle($1)`, [h]);
    }
    await db.admin(`update public.profiles_public set handle_changed_at = null where id = $1`, [u]);
    await expectError(db.as(u, `select public.set_handle('busy_four')`), /RATE_LIMITED/);
  });
});

describe("rate limits", () => {
  it("refuses the 11th application in a day", async () => {
    const op = await db.createUser("eager@example.test");
    await setPlan(op, "basic");
    const projects: string[] = [];
    for (let i = 0; i < 11; i += 1) projects.push(await makeProject(basicCreator, "published"));
    for (const p of projects.slice(0, 10)) await db.as(op, applySql, [p, op]);
    await expectError(db.as(op, applySql, [projects[10], op]), /RATE_LIMITED/);
  });

  it("refuses the 11th report in a day", async () => {
    const reporter = await db.createUser("reporter@example.test");
    const projects: string[] = [];
    for (let i = 0; i < 11; i += 1) projects.push(await makeProject(basicCreator, "published"));
    const sql = `insert into public.reports (reporter_id, project_id, reason, details) values ($1, $2, 'misleading_information', 'This listing looks misleading.')`;
    for (const p of projects.slice(0, 10)) await db.as(reporter, sql, [reporter, p]);
    await expectError(db.as(reporter, sql, [reporter, projects[10]]), /RATE_LIMITED/);
  });
});
