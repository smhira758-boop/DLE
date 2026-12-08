import { beforeAll, describe, expect, it } from "vitest";
import { NICHE_VALUES } from "../../src/lib/niches";
import { createDb, type Db } from "./harness";

let db: Db;
let alice: string;
let bob: string;
let adminX: string;

async function expectError(promise: Promise<unknown>, pattern?: RegExp) {
  let error: Error | null = null;
  try {
    await promise;
  } catch (e) {
    error = e as Error;
  }
  expect(error, "expected the statement to fail").not.toBeNull();
  if (pattern) expect(error!.message).toMatch(pattern);
}

const onboard = (
  userId: string,
  args: {
    creator?: boolean;
    operator?: boolean;
    niches?: string[];
    skills?: string[];
    hours?: number | null;
    budget?: number | null;
    url?: string | null;
  },
) =>
  db.as<{ id: string | null }>(
    userId,
    `select public.complete_onboarding($1, $2, $3, $4, $5, $6, $7) as id`,
    [
      args.creator ?? false,
      args.operator ?? false,
      args.niches ?? ["saas"],
      args.skills ?? [],
      args.hours ?? null,
      args.budget ?? null,
      args.url ?? null,
    ],
  );

beforeAll(async () => {
  db = await createDb();
  alice = await db.createUser("alice@example.test", { full_name: "Alice Private" });
  bob = await db.createUser("bob@example.test", { name: "Bob From Google" });
  adminX = await db.createUser("admin@example.test");
  await db.grantAdmin(adminX);
}, 60_000);

describe("new account trigger", () => {
  it("creates all four per-user rows with an anonymous display name", async () => {
    const [pub] = await db.admin<{ display_name: string; onboarded: boolean; is_creator: boolean; is_operator: boolean }>(
      `select display_name, onboarded, is_creator, is_operator from public.profiles_public where id = $1`,
      [alice],
    );
    expect(pub.display_name).toBe(`user_${alice.slice(0, 8)}`);
    expect(pub).toMatchObject({ onboarded: false, is_creator: false, is_operator: false });

    const [priv] = await db.admin(`select email, legal_name from public.profiles_private where id = $1`, [alice]);
    expect(priv).toMatchObject({ email: "alice@example.test", legal_name: "Alice Private" });

    const [ent] = await db.admin(`select plan, status from public.entitlements where user_id = $1`, [alice]);
    expect(ent).toMatchObject({ plan: "free", status: "active" });

    expect(await db.admin(`select 1 from public.operator_prefs where user_id = $1`, [alice])).toHaveLength(1);
  });

  it("takes the private name from Google's `name` claim and never publishes it", async () => {
    const [priv] = await db.admin(`select legal_name from public.profiles_private where id = $1`, [bob]);
    expect(priv.legal_name).toBe("Bob From Google");
    const [pub] = await db.as<{ display_name: string }>(null, `select display_name from public.profiles_public where id = $1`, [bob]);
    expect(pub.display_name).not.toContain("Bob");
  });

  it("creates nothing when any part of sign-up fails", async () => {
    await db.admin(`alter table public.operator_prefs add constraint test_block check (user_id is null) not valid`);
    try {
      await expectError(db.createUser("half@example.test"), /test_block/);
    } finally {
      await db.admin(`alter table public.operator_prefs drop constraint test_block`);
    }
    const leftovers = await db.admin(
      `select (select count(*) from auth.users where email = 'half@example.test')::int as users,
              (select count(*) from public.profiles_private where email = 'half@example.test')::int as private`,
    );
    expect(leftovers[0]).toEqual({ users: 0, private: 0 });
  });

  it("keeps the private email in sync with auth", async () => {
    const id = await db.createUser("old@example.test");
    await db.admin(`update auth.users set email = 'new@example.test' where id = $1`, [id]);
    const [priv] = await db.admin(`select email from public.profiles_private where id = $1`, [id]);
    expect(priv.email).toBe("new@example.test");
  });
});

describe("profiles_private", () => {
  it("is readable only by its owner and admins", async () => {
    expect(await db.as(alice, `select id from public.profiles_private`)).toEqual([{ id: alice }]);
    expect(await db.as(bob, `select * from public.profiles_private where id = $1`, [alice])).toHaveLength(0);
    await expectError(db.as(null, `select * from public.profiles_private`), /permission denied/);
    const seen = await db.as(adminX, `select id from public.profiles_private where id = $1`, [alice]);
    expect(seen).toHaveLength(1);
  });

  it("is writable only by its owner and admins, and never the email", async () => {
    await db.as(bob, `update public.profiles_private set legal_name = 'Hijacked' where id = $1`, [alice]);
    await db.as(alice, `update public.profiles_private set phone = '+44 20 7946 0000' where id = $1`, [alice]);
    await db.as(adminX, `update public.profiles_private set legal_name = 'Alice Verified' where id = $1`, [alice]);
    const [row] = await db.admin(`select legal_name, phone from public.profiles_private where id = $1`, [alice]);
    expect(row).toEqual({ legal_name: "Alice Verified", phone: "+44 20 7946 0000" });
    await expectError(
      db.as(alice, `update public.profiles_private set email = 'x@example.test' where id = $1`, [alice]),
      /permission denied/,
    );
    await expectError(db.as(alice, `delete from public.profiles_private where id = $1`, [alice]), /permission denied/);
  });
});

describe("entitlements", () => {
  it("lets users read only their own row", async () => {
    expect(await db.as(alice, `select user_id from public.entitlements`)).toEqual([{ user_id: alice }]);
    await expectError(db.as(null, `select * from public.entitlements`), /permission denied/);
  });

  it("cannot be written by any client, admins included", async () => {
    for (const user of [alice, adminX]) {
      await expectError(
        db.as(user, `update public.entitlements set plan = 'pro' where user_id = $1`, [user]),
        /permission denied/,
      );
      await expectError(
        db.as(user, `insert into public.entitlements (user_id, plan, status) values ($1, 'pro', 'active')`, [bob]),
        /permission denied/,
      );
    }
  });

  it("is written by the service role", async () => {
    await db.asService(
      `update public.entitlements set plan = 'basic', status = 'active', provider_sub_id = 'sub_test_1',
              current_period_end = now() + interval '30 days' where user_id = $1`,
      [alice],
    );
    const [row] = await db.as(alice, `select plan, provider_sub_id from public.entitlements`);
    expect(row).toEqual({ plan: "basic", provider_sub_id: "sub_test_1" });
  });
});

describe("operator_prefs", () => {
  it("is private to its owner and admins", async () => {
    expect(await db.as(bob, `select * from public.operator_prefs where user_id = $1`, [alice])).toHaveLength(0);
    await expectError(db.as(null, `select * from public.operator_prefs`), /permission denied/);
    expect(await db.as(adminX, `select 1 from public.operator_prefs where user_id = $1`, [alice])).toHaveLength(1);
  });

  it("is editable only by its owner, within limits", async () => {
    await db.as(bob, `update public.operator_prefs set hours_per_week = 5 where user_id = $1`, [alice]);
    const [row] = await db.admin(`select hours_per_week from public.operator_prefs where user_id = $1`, [alice]);
    expect(row.hours_per_week).toBeNull();
    await expectError(
      db.as(alice, `update public.operator_prefs set hours_per_week = 200 where user_id = $1`, [alice]),
      /check constraint/,
    );
  });
});

describe("admin role", () => {
  it("comes only from app_metadata.role in the JWT", async () => {
    const sneaky = await db.createUser("sneaky2@example.test", { role: "admin" });
    const check = async (id: string) =>
      (await db.as<{ a: boolean }>(id, `select public.is_admin() as a`))[0].a;
    expect(await check(sneaky)).toBe(false);
    expect(await check(adminX)).toBe(true);
  });

  it("cannot be self-granted through user-editable data", async () => {
    await expectError(
      db.as(alice, `update auth.users set raw_app_meta_data = '{"role":"admin"}' where id = $1`, [alice]),
      /permission denied/,
    );
  });

  it("lists admins only for admins", async () => {
    await expectError(db.as(alice, `select public.admin_list_admin_ids($1)`, [[alice, adminX]]), /Administrator/);
    const [row] = await db.as<{ ids: string[] }>(adminX, `select public.admin_list_admin_ids($1) as ids`, [[alice, adminX]]);
    expect(row.ids).toEqual([adminX]);
  });
});

describe("profiles_public", () => {
  it("is readable by anyone, but system fields cannot be set by the owner", async () => {
    expect(await db.as(null, `select id from public.profiles_public where id = $1`, [alice])).toHaveLength(1);
    for (const column of ["avg_response_hrs = 0.5", "last_active_at = now()", "onboarded_at = now()"]) {
      await expectError(
        db.as(alice, `update public.profiles_public set ${column} where id = $1`, [alice]),
        /permission denied|cannot be changed/,
      );
    }
  });

  it("validates display names and niches", async () => {
    await expectError(
      db.as(alice, `update public.profiles_public set display_name = 'x' where id = $1`, [alice]),
      /check constraint/,
    );
    await expectError(
      db.as(alice, `update public.profiles_public set niches = '{saas,ai,media,finance}' where id = $1`, [alice]),
      /check constraint/,
    );
    await expectError(
      db.as(alice, `update public.profiles_public set niches = '{gambling}' where id = $1`, [alice]),
      /check constraint/,
    );
  });

  it("touch_last_active is throttled", async () => {
    await db.admin(`update public.profiles_public set last_active_at = now() - interval '1 day' where id = $1`, [bob]);
    await db.as(bob, `select public.touch_last_active()`);
    const [row] = await db.admin<{ recent: boolean }>(
      `select last_active_at > now() - interval '1 minute' as recent from public.profiles_public where id = $1`,
      [bob],
    );
    expect(row.recent).toBe(true);
  });
});

describe("complete_onboarding", () => {
  it("rejects invalid choices without changing anything", async () => {
    const u = await db.createUser("onb-invalid@example.test");
    await expectError(onboard(u, {}), /at least one role/);
    await expectError(onboard(u, { operator: true, niches: [] }), /one and three niches/);
    await expectError(onboard(u, { operator: true, niches: ["saas", "ai", "media", "finance"] }), /one and three/);
    await expectError(onboard(u, { operator: true, niches: ["gambling"] }), /from the list/);
    await expectError(onboard(u, { operator: true, skills: [], hours: 10, budget: 0 }), /at least one skill/);
    await expectError(onboard(u, { operator: true, skills: ["SEO"], hours: 0, budget: 0 }), /Hours per week/);
    await expectError(onboard(u, { operator: true, skills: ["SEO"], hours: 10, budget: -5 }), /budget/);
    await expectError(onboard(u, { creator: true, url: "not a url" }), /full URL/);
    await expectError(onboard(u, { creator: true, url: "javascript:alert(1)" }), /full URL/);
    const [row] = await db.admin(`select onboarded, is_creator, is_operator from public.profiles_public where id = $1`, [u]);
    expect(row).toEqual({ onboarded: false, is_creator: false, is_operator: false });
  });

  it("saves operator preferences", async () => {
    const u = await db.createUser("onb-operator@example.test");
    const [result] = await onboard(u, {
      operator: true,
      niches: ["marketing", "ecommerce"],
      skills: ["SEO", " Paid ads ", "SEO", "x"],
      hours: 15,
      budget: 500,
    });
    expect(result.id).toBeNull();
    const [prefs] = await db.as(u, `select niches, skills, hours_per_week, budget_monthly::float as budget from public.operator_prefs`);
    expect(prefs).toMatchObject({ niches: ["marketing", "ecommerce"], hours_per_week: 15, budget: 500 });
    expect((prefs.skills as string[]).sort()).toEqual(["Paid ads", "SEO"]);
    const [profile] = await db.admin(`select onboarded, is_operator, is_creator from public.profiles_public where id = $1`, [u]);
    expect(profile).toEqual({ onboarded: true, is_operator: true, is_creator: false });
  });

  it("creates a private draft listing for creators", async () => {
    const u = await db.createUser("onb-creator@example.test");
    const [result] = await onboard(u, { creator: true, niches: ["ai"], url: "https://www.invoice-pilot.com/pricing" });
    expect(result.id).toBeTruthy();
    const [project] = await db.as(u, `select title, slug, status, website_url, category from public.projects where id = $1`, [
      result.id,
    ]);
    expect(project).toMatchObject({
      title: "Invoice Pilot",
      status: "draft",
      website_url: "https://www.invoice-pilot.com/pricing",
      category: null,
    });
    expect(project.slug).toMatch(/^invoice-pilot-[0-9a-f]{6}$/);
    // Drafts are not public.
    expect(await db.as(null, `select 1 from public.projects where id = $1`, [result.id])).toHaveLength(0);
    expect(await db.as(alice, `select 1 from public.projects where id = $1`, [result.id])).toHaveLength(0);
  });

  it("handles both roles at once and can only run once", async () => {
    const u = await db.createUser("onb-both@example.test");
    const [result] = await onboard(u, {
      creator: true,
      operator: true,
      niches: ["saas"],
      skills: ["Support"],
      hours: 5,
      budget: 0,
      url: "https://example.org",
    });
    expect(result.id).toBeTruthy();
    await expectError(onboard(u, { operator: true, skills: ["SEO"], hours: 5, budget: 0 }), /already complete/);
  });

  it("is not callable anonymously", async () => {
    await expectError(onboard(null as unknown as string, { operator: true }), /permission denied/);
  });
});

describe("niche list", () => {
  it("matches the app's list", async () => {
    const [row] = await db.admin<{ n: string[] }>(`select public.allowed_niches() as n`);
    expect(row.n).toEqual([...NICHE_VALUES]);
  });
});
