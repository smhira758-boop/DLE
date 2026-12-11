import { beforeAll, describe, expect, it } from "vitest";
import { createDb, type Db } from "./harness";

let db: Db;
let creatorA: string;
let creatorB: string;
let operatorO: string;
let operatorP: string;
let adminX: string;
let projectId: string;
let applicationO: string;
let applicationP: string;
let leaseId: string;

const mediaPath = () => `${creatorA}/${projectId}/screen-1.png`;
const evidencePath = () => `${creatorA}/${projectId}/registrar.pdf`;

async function expectError(promise: Promise<unknown>, pattern?: RegExp) {
  let error: Error | null = null;
  try {
    await promise;
  } catch (e) {
    error = e as Error;
  }
  expect(error, "expected the database to refuse this operation").not.toBeNull();
  if (pattern) expect(error!.message).toMatch(pattern);
}

beforeAll(async () => {
  db = await createDb();
  creatorA = await db.createUser("a@example.test", { full_name: "Ada Creator" });
  creatorB = await db.createUser("b@example.test", { full_name: "Ben Creator" });
  operatorO = await db.createUser("o@example.test", { full_name: "Olu Operator" });
  operatorP = await db.createUser("p@example.test", { full_name: "Pia Operator" });
  adminX = await db.createUser("x@example.test", { full_name: "Admin" });
  await db.grantAdmin(adminX);
  await db.admin(`update public.profiles_public set is_creator = true, onboarded_at = now() where id in ($1, $2)`, [creatorA, creatorB]);
  await db.admin(`update public.profiles_public set is_operator = true, onboarded_at = now() where id in ($1, $2)`, [operatorO, operatorP]);
  // Listing and applying need Basic (see plans.test.ts for the Free-plan rules).
  await db.admin(
    `update public.entitlements set plan = 'basic', status = 'active', current_period_end = now() + interval '1 month' where user_id in ($1, $2, $3, $4)`,
    [creatorA, creatorB, operatorO, operatorP],
  );
}, 60_000);

describe("accounts and admin privileges", () => {
  it("never turns sign-up metadata into admin rights", async () => {
    const sneaky = await db.createUser("sneaky@example.test", { account_type: "admin", is_admin: true, role: "admin" });
    const isAdmin = await db.as<{ is_admin: boolean }>(sneaky, `select public.is_admin() as is_admin`);
    expect(isAdmin[0].is_admin).toBe(false);
  });

  it("grants admin only through app_metadata.role in the JWT", async () => {
    const rows = await db.as<{ is_admin: boolean }>(adminX, `select public.is_admin() as is_admin`);
    expect(rows[0].is_admin).toBe(true);
    // There is no table a user could write to in order to become an admin.
    const tables = await db.admin(`select 1 from pg_tables where schemaname = 'public' and tablename = 'admin_users'`);
    expect(tables).toHaveLength(0);
  });

  it("blocks users from un-suspending themselves or editing protected profile fields", async () => {
    await expectError(
      db.as(operatorO, `update public.profiles_public set suspended_at = null, created_at = now() where id = $1`, [operatorO]),
      /permission denied|cannot be changed/,
    );
    for (const column of ["avg_response_hrs = 1", "last_active_at = now()", "onboarded_at = null"]) {
      await expectError(
        db.as(operatorO, `update public.profiles_public set ${column} where id = $1`, [operatorO]),
        /permission denied|cannot be changed/,
      );
    }
  });

  it("does not let a user edit someone else's profile", async () => {
    await db.as(operatorO, `update public.profiles_public set display_name = 'Hacked' where id = $1`, [creatorA]);
    const rows = await db.admin(`select display_name from public.profiles_public where id = $1`, [creatorA]);
    expect(rows[0].display_name).not.toBe("Hacked");
  });
});

describe("creator listing journey", () => {
  it("forces new projects into draft and strips protected flags", async () => {
    const rows = await db.as<{ id: string; status: string; is_demo: boolean; ownership_evidence_reviewed: boolean }>(
      creatorA,
      `insert into public.projects (creator_id, title, slug, tagline, description, category, project_stage,
         operating_tasks, status, is_demo, ownership_evidence_reviewed)
       values ($1, 'Invoice Pilot', 'invoice-pilot-1a2b', 'Invoicing for freelance designers',
         $2, 'saas', 'launched_revenue', 'Handle support, ship small improvements and run marketing.',
         'published', true, true)
       returning id, status, is_demo, ownership_evidence_reviewed`,
      [creatorA, "A focused invoicing application for freelance designers with recurring invoices and reminders."],
    );
    projectId = rows[0].id;
    expect(rows[0]).toMatchObject({ status: "draft", is_demo: false, ownership_evidence_reviewed: false });
  });

  it("refuses to create a project for another user", async () => {
    await expectError(
      db.as(operatorO, `insert into public.projects (creator_id, title, slug, category, project_stage)
                        values ($1, 'Fake', 'fake-x1', 'saas', 'functional_prelaunch')`, [creatorA]),
      /row-level security/,
    );
  });

  it("refuses direct status changes", async () => {
    await expectError(
      db.as(creatorA, `update public.projects set status = 'published' where id = $1`, [projectId]),
      /review workflow/,
    );
  });

  it("refuses to submit an incomplete listing and lists what is missing", async () => {
    await expectError(
      db.as(creatorA, `select public.submit_project_for_review($1)`, [projectId]),
      /screenshot.*demo.*ownership evidence.*lease terms/,
    );
  });

  it("stores media, private evidence, metrics and lease terms", async () => {
    await db.as(creatorA, `insert into public.project_media (project_id, file_path, media_type) values ($1, $2, 'image')`, [
      projectId,
      mediaPath(),
    ]);
    await db.as(creatorA, `update public.projects set demo_url = 'https://demo.example.test' where id = $1`, [projectId]);
    await db.as(
      creatorA,
      `insert into public.project_evidence (project_id, storage_path, file_name, evidence_type, review_status)
       values ($1, $2, 'registrar.pdf', 'domain_registrar', 'reviewed')`,
      [projectId, evidencePath()],
    );
    const metric = await db.as(
      creatorA,
      `insert into public.project_metrics (project_id, metric, value, currency, evidence_status)
       values ($1, 'monthly_revenue', 1200, 'USD', 'evidence_reviewed') returning evidence_status`,
      [projectId],
    );
    expect(metric[0].evidence_status).toBe("creator_reported");
    const evidence = await db.as(creatorA, `select review_status from public.project_evidence where project_id = $1`, [projectId]);
    expect(evidence[0].review_status).toBe("pending");

    await db.as(
      creatorA,
      `insert into public.lease_terms (project_id, pricing_model, amount, currency, payment_interval, available_durations, allows_custom_duration)
       values ($1, 'fixed', 100, 'USD', 'monthly', '{3,6,12}', true)`,
      [projectId],
    );
  });

  it("enforces lease-term completeness per pricing model", async () => {
    await expectError(
      db.as(creatorA, `update public.lease_terms set pricing_model = 'revenue_share' where project_id = $1`, [projectId]),
      /lease_terms_share_complete/,
    );
  });

  it("refuses media rows pointing at someone else's folder", async () => {
    await expectError(
      db.as(creatorA, `insert into public.project_media (project_id, file_path, media_type) values ($1, $2, 'image')`, [
        projectId,
        `${creatorB}/${projectId}/x.png`,
      ]),
      /row-level security/,
    );
  });

  it("submits for review and keeps the listing hidden from the public", async () => {
    await db.as(creatorA, `select public.submit_project_for_review($1)`, [projectId]);
    const own = await db.as(creatorA, `select status from public.projects where id = $1`, [projectId]);
    expect(own[0].status).toBe("pending_review");

    expect(await db.as(null, `select id from public.projects where id = $1`, [projectId])).toHaveLength(0);
    expect(await db.as(null, `select id from public.marketplace_listings where id = $1`, [projectId])).toHaveLength(0);
    expect(await db.as(operatorO, `select id from public.projects where id = $1`, [projectId])).toHaveLength(0);
  });

  it("locks the listing while it is under review", async () => {
    await expectError(
      db.as(creatorA, `update public.projects set title = 'Changed' where id = $1`, [projectId]),
      /cannot be edited/,
    );
    await expectError(
      db.as(creatorA, `insert into public.project_media (project_id, file_path, media_type) values ($1, $2, 'image')`, [
        projectId,
        `${creatorA}/${projectId}/late.png`,
      ]),
      /row-level security/,
    );
  });

  it("only admins can moderate", async () => {
    await expectError(db.as(creatorA, `select public.admin_review_project($1, 'approve')`, [projectId]), /Administrator/);
    await expectError(db.as(operatorO, `select public.admin_review_project($1, 'approve')`, [projectId]), /Administrator/);
    await expectError(db.as(null, `select public.admin_review_project($1, 'approve')`, [projectId]), /permission denied/);
  });

  it("requires reviewed ownership evidence before approval", async () => {
    await expectError(db.as(adminX, `select public.admin_review_project($1, 'approve')`, [projectId]), /evidence/);
    const ev = await db.as<{ id: string }>(adminX, `select id from public.project_evidence where project_id = $1`, [projectId]);
    await db.as(adminX, `select public.admin_review_evidence($1, 'reviewed', 'Registrar record matches domain')`, [ev[0].id]);
    await db.as(adminX, `select public.admin_review_project($1, 'approve', 'Looks good')`, [projectId]);

    const row = await db.as(null, `select title, amount, ownership_evidence_reviewed from public.marketplace_listings where id = $1`, [projectId]);
    expect(row[0]).toMatchObject({ title: "Invoice Pilot", ownership_evidence_reviewed: true });
    expect(Number(row[0].amount)).toBe(100);

    const notes = await db.as(creatorA, `select type from public.notifications where user_id = $1`, [creatorA]);
    expect(notes.map((n) => n.type)).toContain("listing_approved");
  });

  it("does not mark metrics as reviewed when ownership is reviewed", async () => {
    const m = await db.as(null, `select evidence_status from public.listing_metric_flags($1)`, [projectId]);
    expect(m[0].evidence_status).toBe("creator_reported");
  });

  it("keeps ownership evidence private", async () => {
    await expectError(db.as(null, `select * from public.project_evidence`), /permission denied/);
    expect(await db.as(operatorO, `select * from public.project_evidence`)).toHaveLength(0);
    expect(await db.as(creatorB, `select * from public.project_evidence`)).toHaveLength(0);
    expect(await db.as(creatorA, `select * from public.project_evidence`)).toHaveLength(1);
    expect(await db.as(adminX, `select * from public.project_evidence`)).toHaveLength(1);
  });

  it("prevents another creator from editing the project", async () => {
    await db.as(creatorB, `update public.projects set title = 'Stolen' where id = $1`, [projectId]);
    await db.as(creatorB, `update public.lease_terms set amount = 1 where project_id = $1`, [projectId]);
    const row = await db.admin(`select p.title, t.amount from public.projects p join public.lease_terms t on t.project_id = p.id where p.id = $1`, [projectId]);
    expect(row[0].title).toBe("Invoice Pilot");
    expect(Number(row[0].amount)).toBe(100);
    await expectError(db.as(creatorB, `select public.set_project_visibility($1, 'pause')`, [projectId]), /not found/);
  });

  it("prevents the owner from editing a published listing without unpublishing", async () => {
    await expectError(
      db.as(creatorA, `update public.lease_terms set amount = 1 where project_id = $1 returning id`, [projectId]).then((r) => {
        if (r.length === 0) throw new Error("row-level security: no rows updated");
      }),
      /row-level security/,
    );
  });
});

describe("operator journey", () => {
  it("lets operators save and remove projects privately", async () => {
    await db.as(operatorO, `insert into public.saved_projects (user_id, project_id) values ($1, $2)`, [operatorO, projectId]);
    expect(await db.as(operatorO, `select * from public.saved_projects`)).toHaveLength(1);
    expect(await db.as(operatorP, `select * from public.saved_projects`)).toHaveLength(0);
    await expectError(
      db.as(operatorP, `insert into public.saved_projects (user_id, project_id) values ($1, $2)`, [operatorO, projectId]),
      /row-level security/,
    );
  });

  it("accepts an application and blocks duplicates", async () => {
    const sql = `insert into public.applications (project_id, operator_id, introduction, experience, operating_plan, availability, proposed_duration_months, status)
                 values ($1, $2, 'I run small SaaS products full time.', 'Five years running B2B SaaS support and growth.',
                         'Stabilise support, then grow through partnerships with design communities.', '15 hours per week', 6, 'accepted')
                 returning id, status`;
    const rows = await db.as<{ id: string; status: string }>(operatorO, sql, [projectId, operatorO]);
    applicationO = rows[0].id;
    expect(rows[0].status).toBe("pending");
    await expectError(db.as(operatorO, sql, [projectId, operatorO]), /duplicate key|applications_one_live/);

    const rowsP = await db.as<{ id: string }>(operatorP, sql, [projectId, operatorP]);
    applicationP = rowsP[0].id;
  });

  it("does not let creators apply to their own project or apply on someone's behalf", async () => {
    const sql = `insert into public.applications (project_id, operator_id, introduction, experience, operating_plan, availability)
                 values ($1, $2, 'Introduction text here.', 'Experience text that is long.', 'Operating plan text long enough.', '10h')`;
    await expectError(db.as(creatorA, sql, [projectId, creatorA]), /row-level security/);
    await expectError(db.as(operatorP, sql, [projectId, operatorO]), /row-level security/);
  });

  it("keeps applications visible only to the applicant, the creator and admins", async () => {
    expect(await db.as(operatorO, `select id from public.applications`)).toHaveLength(1);
    expect(await db.as(operatorP, `select id from public.applications where id = $1`, [applicationO])).toHaveLength(0);
    expect(await db.as(creatorB, `select id from public.applications`)).toHaveLength(0);
    expect(await db.as(creatorA, `select id from public.applications`)).toHaveLength(2);
    await expectError(db.as(null, `select id from public.applications`), /permission denied/);
  });

  it("does not allow direct application status changes", async () => {
    await expectError(
      db.as(operatorO, `update public.applications set status = 'accepted' where id = $1`, [applicationO]),
      /permission denied/,
    );
    await expectError(db.as(creatorA, `select public.withdraw_application($1)`, [applicationO]), /own pending/);
  });

  it("only the receiving creator can accept", async () => {
    await expectError(db.as(operatorO, `select public.accept_application($1)`, [applicationO]), /not found/);
    await expectError(db.as(creatorB, `select public.accept_application($1)`, [applicationO]), /not found/);
    const rows = await db.as<{ lease: string }>(creatorA, `select public.accept_application($1) as lease`, [applicationO]);
    leaseId = rows[0].lease;
    expect(leaseId).toBeTruthy();
  });

  it("prevents a second open lease for a single-operator project", async () => {
    await expectError(db.as(creatorA, `select public.accept_application($1)`, [applicationP]), /open lease/);
    const app = await db.as(creatorA, `select status from public.applications where id = $1`, [applicationP]);
    expect(app[0].status).toBe("pending");
  });

  it("shows the operator their accepted application", async () => {
    const rows = await db.as(operatorO, `select status from public.applications where id = $1`, [applicationO]);
    expect(rows[0].status).toBe("accepted");
    const notes = await db.as(operatorO, `select type, link from public.notifications`);
    expect(notes.find((n) => n.type === "application_accepted")?.link).toBe(`/leases/${leaseId}`);
  });
});

describe("lease workspace", () => {
  it("is visible only to the two parties and admins", async () => {
    expect(await db.as(creatorA, `select id from public.leases where id = $1`, [leaseId])).toHaveLength(1);
    expect(await db.as(operatorO, `select id from public.leases where id = $1`, [leaseId])).toHaveLength(1);
    expect(await db.as(adminX, `select id from public.leases where id = $1`, [leaseId])).toHaveLength(1);
    expect(await db.as(operatorP, `select id from public.leases`)).toHaveLength(0);
    expect(await db.as(creatorB, `select id from public.lease_events`)).toHaveLength(0);
    expect(await db.as(operatorP, `select id from public.lease_agreements`)).toHaveLength(0);
    await expectError(db.as(null, `select id from public.leases`), /permission denied/);
  });

  it("snapshots the listing terms so later listing edits cannot change them", async () => {
    const snap = await db.as<{ terms_snapshot: Record<string, unknown> }>(
      operatorO,
      `select terms_snapshot from public.lease_agreements where lease_id = $1 and version = 1`,
      [leaseId],
    );
    expect(snap[0].terms_snapshot).toMatchObject({ pricing_model: "fixed", currency: "USD", duration_months: 6 });

    await db.as(creatorA, `select public.set_project_visibility($1, 'unpublish')`, [projectId]);
    await db.as(creatorA, `update public.lease_terms set amount = 250 where project_id = $1`, [projectId]);
    const again = await db.as<{ terms_snapshot: { amount: number } }>(
      operatorO,
      `select terms_snapshot from public.lease_agreements where lease_id = $1 and version = 1`,
      [leaseId],
    );
    expect(Number(again[0].terms_snapshot.amount)).toBe(100);
    expect(await db.as(operatorO, `select id from public.projects where id = $1`, [projectId])).toHaveLength(1);
  });

  it("rejects unknown term keys and non-party updates", async () => {
    await expectError(db.as(operatorO, `select public.update_lease_terms($1, '{"owner":"me"}'::jsonb)`, [leaseId]), /Unknown term/);
    await expectError(
      db.as(operatorP, `select public.update_lease_terms($1, '{"renewal_conditions":"x"}'::jsonb)`, [leaseId]),
      /not found/,
    );
    await expectError(db.as(operatorO, `update public.leases set status = 'active' where id = $1`, [leaseId]), /permission denied/);
  });

  it("versions terms and requires both acknowledgements before handover", async () => {
    const v = await db.as<{ v: number }>(
      operatorO,
      `select public.update_lease_terms($1, '{"renewal_conditions":"Renew by mutual agreement 30 days before end.","allowed_activities":"Marketing, pricing tests, feature work"}'::jsonb) as v`,
      [leaseId],
    );
    expect(v[0].v).toBe(2);
    await expectError(db.as(creatorA, `select public.update_lease_status($1, 'handover')`, [leaseId]), /acknowledge/);
    await expectError(db.as(creatorA, `select public.acknowledge_lease_terms($1, 1)`, [leaseId]), /changed since/);
    await db.as(creatorA, `select public.acknowledge_lease_terms($1, 2)`, [leaseId]);
    const status = await db.as<{ s: string }>(operatorO, `select public.acknowledge_lease_terms($1, 2) as s`, [leaseId]);
    expect(status[0].s).toBe("acknowledged");
    await db.as(creatorA, `select public.update_lease_status($1, 'handover')`, [leaseId]);
  });

  it("tracks the handover checklist and timeline with actors", async () => {
    const items = await db.as<{ id: string }>(operatorO, `select id from public.lease_handover_items where lease_id = $1 order by sort_order`, [leaseId]);
    expect(items.length).toBe(7);
    for (const item of items) {
      await db.as(creatorA, `select public.set_handover_item($1, true, null)`, [item.id]);
    }
    await expectError(db.as(operatorP, `select public.set_handover_item($1, false, null)`, [items[0].id]), /not found/);
    await db.as(operatorO, `select public.update_lease_status($1, 'active', 'All set')`, [leaseId]);
    await expectError(db.as(operatorO, `select public.update_lease_status($1, 'handover')`, [leaseId]), /cannot move/);

    const events = await db.as<{ event_type: string; actor_id: string | null }>(
      operatorO,
      `select event_type, actor_id from public.lease_events where lease_id = $1 order by created_at`,
      [leaseId],
    );
    const types = events.map((e) => e.event_type);
    for (const t of [
      "application_accepted",
      "lease_created",
      "terms_updated",
      "terms_fully_acknowledged",
      "handover_started",
      "handover_checklist_completed",
      "handover_completed",
    ]) {
      expect(types).toContain(t);
    }
    expect(events.every((e) => e.actor_id)).toBe(true);
    const lease = await db.as(operatorO, `select status, start_date from public.leases where id = $1`, [leaseId]);
    expect(lease[0].status).toBe("active");
    expect(lease[0].start_date).toBeTruthy();
  });
});

describe("storage policies", () => {
  it("lets owners upload evidence only into their own folder of an editable project", async () => {
    // Project was unpublished to draft in the lease test, so it is editable again.
    await db.as(creatorA, `insert into storage.objects (bucket_id, name, owner) values ('project-evidence', $1, $2)`, [
      evidencePath(),
      creatorA,
    ]);
    await expectError(
      db.as(operatorO, `insert into storage.objects (bucket_id, name, owner) values ('project-evidence', $1, $2)`, [
        `${creatorA}/${projectId}/evil.pdf`,
        operatorO,
      ]),
      /row-level security/,
    );
    await expectError(
      db.as(operatorO, `insert into storage.objects (bucket_id, name, owner) values ('project-media', $1, $2)`, [
        `${operatorO}/${projectId}/evil.png`,
        operatorO,
      ]),
      /row-level security/,
    );
    await expectError(
      db.as(creatorA, `insert into storage.objects (bucket_id, name, owner) values ('project-media', $1, $2)`, [
        `${creatorA}/not-a-uuid/x.png`,
        creatorA,
      ]),
      /row-level security/,
    );
  });

  it("never exposes private evidence files to the public or other users", async () => {
    expect(await db.as(null, `select name from storage.objects where bucket_id = 'project-evidence'`)).toHaveLength(0);
    expect(await db.as(operatorO, `select name from storage.objects where bucket_id = 'project-evidence'`)).toHaveLength(0);
    expect(await db.as(creatorB, `select name from storage.objects where bucket_id = 'project-evidence'`)).toHaveLength(0);
    expect(await db.as(creatorA, `select name from storage.objects where bucket_id = 'project-evidence'`)).toHaveLength(1);
    expect(await db.as(adminX, `select name from storage.objects where bucket_id = 'project-evidence'`)).toHaveLength(1);
  });

  it("configures bucket privacy and limits", async () => {
    const buckets = await db.admin(`select id, public, file_size_limit from storage.buckets order by id`);
    expect(buckets).toEqual([
      { id: "project-evidence", public: false, file_size_limit: 10485760 },
      { id: "project-media", public: true, file_size_limit: 52428800 },
    ]);
  });
});

describe("reports, notifications and moderation", () => {
  let reportId: string;
  let projectB: string;

  it("lets signed-in users report published listings, readable by admins only", async () => {
    const p = await db.as<{ id: string }>(
      creatorB,
      `insert into public.projects (creator_id, title, slug, category, project_stage) values ($1, 'Tiny Tool', 'tiny-tool-9z', 'tool', 'functional_prelaunch') returning id`,
      [creatorB],
    );
    projectB = p[0].id;
    await db.admin(`update public.projects set status = 'published' where id = $1`, [projectB]);

    const rows = await db.as<{ id: string; status: string }>(
      operatorO,
      `insert into public.reports (reporter_id, project_id, reason, details, status) values ($1, $2, 'misleading_information', 'The demo does not match the description.', 'resolved') returning id, status`,
      [operatorO, projectB],
    ).catch(async () => {
      // RETURNING requires SELECT rights the reporter does not have; insert then look up as admin.
      await db.as(
        operatorO,
        `insert into public.reports (reporter_id, project_id, reason, details, status) values ($1, $2, 'misleading_information', 'The demo does not match the description.', 'resolved')`,
        [operatorO, projectB],
      );
      return db.admin<{ id: string; status: string }>(`select id, status from public.reports where reporter_id = $1`, [operatorO]);
    });
    reportId = rows[0].id;
    expect(rows[0].status).toBe("open");
    expect(await db.as(operatorO, `select * from public.reports`)).toHaveLength(0);
    expect(await db.as(creatorB, `select * from public.reports`)).toHaveLength(0);
    expect(await db.as(adminX, `select * from public.reports`)).toHaveLength(1);
    await db.as(adminX, `select public.admin_update_report($1, 'reviewing', 'Checking demo')`, [reportId]);
    await expectError(db.as(operatorO, `select public.admin_update_report($1, 'dismissed', null)`, [reportId]), /Administrator/);
  });

  it("keeps notifications private and lets users mark only their own as read", async () => {
    const mine = await db.as(operatorO, `select user_id from public.notifications`);
    expect(mine.every((n) => n.user_id === operatorO)).toBe(true);
    await db.as(operatorP, `select public.mark_notifications_read(null)`);
    const unread = await db.admin(`select count(*)::int as c from public.notifications where user_id = $1 and read_at is null`, [operatorO]);
    expect(unread[0].c).toBeGreaterThan(0);
    await expectError(db.as(operatorO, `insert into public.notifications (user_id, type, title, message) values ($1, 'x', 'x', 'x')`, [operatorP]), /permission denied/);
  });

  it("suspends users, pauses their listings and blocks new activity", async () => {
    await expectError(db.as(adminX, `select public.admin_set_user_suspension($1, true, null)`, [creatorB]), /reason/);
    await expectError(db.as(adminX, `select public.admin_set_user_suspension($1, true, 'self')`, [adminX]), /own account/);
    await db.as(adminX, `select public.admin_set_user_suspension($1, true, 'Repeated misleading listings')`, [creatorB]);
    const p = await db.admin(`select status, paused_by_admin from public.projects where id = $1`, [projectB]);
    expect(p[0]).toMatchObject({ status: "paused", paused_by_admin: true });
    await expectError(
      db.as(creatorB, `insert into public.projects (creator_id, title, slug, category, project_stage) values ($1, 'Again', 'again-1q', 'tool', 'functional_prelaunch')`, [creatorB]),
      /row-level security/,
    );
    await expectError(db.as(creatorB, `select public.set_project_visibility($1, 'resume')`, [projectB]), /suspended/);
  });
});
