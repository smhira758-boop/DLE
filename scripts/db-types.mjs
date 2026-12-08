#!/usr/bin/env node
/**
 * Generates src/types/database.ts — the `Database` type for the typed Supabase clients —
 * from the committed migrations, without Docker or a live project.
 *
 * It applies supabase/migrations/*.sql to an in-memory Postgres (PGlite) on top of the
 * same Supabase stand-ins the DB tests use, then reads the catalog for the `public`
 * schema. The output has the shape `supabase gen types typescript` produces, so it can
 * be swapped for that command's output at any time.
 *
 *   npm run db:types          write src/types/database.ts
 *   npm run db:types -- --check   exit 1 if the file is out of date
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
export const OUTPUT = join(root, "src", "types", "database.ts");

const SCALARS = {
  bool: "boolean",
  int2: "number",
  int4: "number",
  int8: "number",
  float4: "number",
  float8: "number",
  numeric: "number",
  oid: "number",
  text: "string",
  varchar: "string",
  bpchar: "string",
  citext: "string",
  name: "string",
  uuid: "string",
  date: "string",
  time: "string",
  timetz: "string",
  timestamp: "string",
  timestamptz: "string",
  interval: "string",
  inet: "string",
  cidr: "string",
  bytea: "string",
  json: "Json",
  jsonb: "Json",
  void: "undefined",
};

const key = (name) => (/^[A-Za-z_$][\w$]*$/.test(name) ? name : JSON.stringify(name));
const byName = (a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

async function loadDatabase() {
  const pg = new PGlite({ extensions: { pg_trgm, pgcrypto } });
  await pg.exec(readFileSync(join(root, "tests", "db", "supabase-stubs.sql"), "utf8"));
  const dir = join(root, "supabase", "migrations");
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    try {
      await pg.exec(readFileSync(join(dir, file), "utf8"));
    } catch (error) {
      throw new Error(`Migration ${file} failed: ${error.message}`);
    }
  }
  return pg;
}

async function introspect(pg) {
  const q = async (sql) => (await pg.query(sql)).rows;

  const enums = await q(`
    select t.typname as name, array_agg(e.enumlabel order by e.enumsortorder) as labels
      from pg_type t join pg_enum e on e.enumtypid = t.oid
      join pg_namespace n on n.oid = t.typnamespace
     where n.nspname = 'public'
     group by t.typname`);

  // Every type that can appear in a column or function signature, with array element info.
  const types = await q(`
    select t.oid::int as oid, t.typname as name, n.nspname as schema, t.typtype as kind,
           t.typelem::int as elem, t.typrelid::int as relid
      from pg_type t join pg_namespace n on n.oid = t.typnamespace`);
  const typeByOid = new Map(types.map((t) => [t.oid, t]));

  const relations = await q(`
    select c.oid::int as oid, c.relname as name, c.relkind as kind
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm')`);

  const columns = await q(`
    select a.attrelid::int as rel, a.attname as name, a.atttypid::int as type, a.attnum as num,
           not a.attnotnull as nullable, a.atthasdef as has_default, a.attidentity as identity,
           a.attgenerated as generated
      from pg_attribute a join pg_class c on c.oid = a.attrelid
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm') and a.attnum > 0 and not a.attisdropped
     order by a.attrelid, a.attnum`);

  const foreignKeys = await q(`
    select con.conname as name, src.relname as source, dst.relname as target, dn.nspname as target_schema,
           (select array_agg(a.attname order by k.ord) from unnest(con.conkey) with ordinality k(num, ord)
              join pg_attribute a on a.attrelid = con.conrelid and a.attnum = k.num) as columns,
           (select array_agg(a.attname order by k.ord) from unnest(con.confkey) with ordinality k(num, ord)
              join pg_attribute a on a.attrelid = con.confrelid and a.attnum = k.num) as ref_columns,
           exists (
             select 1 from pg_constraint u
              where u.conrelid = con.conrelid and u.contype in ('p', 'u')
                and (select array_agg(x order by x) from unnest(u.conkey) x)
                  = (select array_agg(x order by x) from unnest(con.conkey) x)
           ) as one_to_one
      from pg_constraint con
      join pg_class src on src.oid = con.conrelid
      join pg_namespace sn on sn.oid = src.relnamespace
      join pg_class dst on dst.oid = con.confrelid
      join pg_namespace dn on dn.oid = dst.relnamespace
     where con.contype = 'f' and sn.nspname = 'public'`);

  const functions = await q(`
    select p.proname as name, p.prorettype::int as returns, p.proretset as returns_set,
           p.proargnames as arg_names, p.proargmodes as arg_modes,
           coalesce(p.proallargtypes::int[], p.proargtypes::int[]) as arg_types,
           p.pronargs as nargs, p.pronargdefaults as ndefaults
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind = 'f'
       and p.prorettype <> 'trigger'::regtype
       and p.proname not like '\\_%'
       and (has_function_privilege('authenticated', p.oid, 'execute')
            or has_function_privilege('anon', p.oid, 'execute'))`);

  return { enums, typeByOid, relations, columns, foreignKeys, functions };
}

function render({ enums, typeByOid, relations, columns, foreignKeys, functions }) {
  const relByOid = new Map(relations.map((r) => [r.oid, r]));
  const enumNames = new Set(enums.map((e) => e.name));

  const tsType = (oid) => {
    const t = typeByOid.get(oid);
    if (!t) return "unknown";
    if (t.kind === "b" && t.elem && t.name.startsWith("_")) return `${wrap(tsType(t.elem))}[]`;
    if (t.kind === "e" && t.schema === "public" && enumNames.has(t.name)) return `Database["public"]["Enums"][${JSON.stringify(t.name)}]`;
    if (t.kind === "c" && relByOid.has(t.relid)) {
      const rel = relByOid.get(t.relid);
      const group = rel.kind === "v" || rel.kind === "m" ? "Views" : "Tables";
      return `Database["public"][${JSON.stringify(group)}][${JSON.stringify(rel.name)}]["Row"]`;
    }
    if (t.name === "record") return "Record<string, unknown>";
    return SCALARS[t.name] ?? "unknown";
  };
  const wrap = (t) => (t.includes(" | ") ? `(${t})` : t);

  const colsByRel = new Map();
  for (const c of columns) {
    if (!colsByRel.has(c.rel)) colsByRel.set(c.rel, []);
    colsByRel.get(c.rel).push(c);
  }

  const relationships = (name) =>
    foreignKeys
      .filter((fk) => fk.source === name && fk.target_schema === "public")
      .sort(byName)
      .map(
        (fk) => `          {
            foreignKeyName: ${JSON.stringify(fk.name)}
            columns: ${JSON.stringify(fk.columns)}
            isOneToOne: ${fk.one_to_one}
            referencedRelation: ${JSON.stringify(fk.target)}
            referencedColumns: ${JSON.stringify(fk.ref_columns)}
          },`,
      );

  const block = (lines) => lines.join("\n");
  const relBlock = (name) => {
    const rels = relationships(name);
    return rels.length ? `[\n${block(rels)}\n        ]` : "[]";
  };

  const tables = relations.filter((r) => r.kind === "r" || r.kind === "p").sort(byName);
  const views = relations.filter((r) => r.kind === "v" || r.kind === "m").sort(byName);

  const tableBlocks = tables.map((t) => {
    const cols = colsByRel.get(t.oid) ?? [];
    const row = cols.map((c) => `          ${key(c.name)}: ${tsType(c.type)}${c.nullable ? " | null" : ""}`);
    const insert = cols.map((c) => {
      if (c.generated === "s" || c.identity === "a") return `          ${key(c.name)}?: never`;
      const optional = c.nullable || c.has_default || c.identity === "d";
      return `          ${key(c.name)}${optional ? "?" : ""}: ${tsType(c.type)}${c.nullable ? " | null" : ""}`;
    });
    const update = cols.map((c) =>
      c.generated === "s" || c.identity === "a"
        ? `          ${key(c.name)}?: never`
        : `          ${key(c.name)}?: ${tsType(c.type)}${c.nullable ? " | null" : ""}`,
    );
    return `      ${key(t.name)}: {
        Row: {
${block(row)}
        }
        Insert: {
${block(insert)}
        }
        Update: {
${block(update)}
        }
        Relationships: ${relBlock(t.name)}
      }`;
  });

  const viewBlocks = views.map((v) => {
    const cols = colsByRel.get(v.oid) ?? [];
    // Postgres cannot prove view columns are non-null, so (like supabase gen) all are nullable.
    const row = cols.map((c) => `          ${key(c.name)}: ${tsType(c.type)} | null`);
    return `      ${key(v.name)}: {
        Row: {
${block(row)}
        }
        Relationships: []
      }`;
  });

  const fnGroups = new Map();
  for (const f of [...functions].sort(byName)) {
    const modes = f.arg_modes ?? [];
    const names = f.arg_names ?? [];
    const inputs = [];
    const outputs = [];
    f.arg_types.forEach((type, i) => {
      const mode = modes[i] ?? "i";
      const entry = { name: names[i] || `arg${i}`, type };
      if (mode === "i" || mode === "b" || mode === "v") inputs.push(entry);
      if (mode === "o" || mode === "b" || mode === "t") outputs.push(entry);
    });
    // None of the functions are STRICT: each validates its own arguments, and null is a
    // meaningful value for several (e.g. clearing lease dates), so arguments accept null.
    const firstDefault = inputs.length - f.ndefaults;
    const args = inputs.length
      ? `{\n${inputs.map((a, i) => `          ${key(a.name)}${i >= firstDefault ? "?" : ""}: ${tsType(a.type)} | null`).join("\n")}\n        }`
      : "never";
    let returns;
    if (outputs.length) {
      returns = `{\n${outputs.map((o) => `          ${key(o.name)}: ${tsType(o.type)}`).join("\n")}\n        }`;
      if (f.returns_set) returns = `${returns}[]`;
    } else {
      returns = tsType(f.returns);
      if (f.returns_set) returns = `${wrap(returns)}[]`;
    }
    const sig = `{\n        Args: ${args}\n        Returns: ${returns}\n      }`;
    if (!fnGroups.has(f.name)) fnGroups.set(f.name, []);
    fnGroups.get(f.name).push(sig);
  }
  const fnBlocks = [...fnGroups].map(([name, sigs]) => `      ${key(name)}: ${sigs.join(" | ")}`);

  const enumBlocks = [...enums]
    .sort(byName)
    .map((e) => `      ${key(e.name)}: ${e.labels.map((l) => JSON.stringify(l)).join(" | ")}`);

  const section = (items, empty) => (items.length ? `{\n${items.join("\n")}\n    }` : empty);

  return `// Generated by scripts/db-types.mjs from supabase/migrations. Do not edit by hand:
// run \`npm run db:types\` after changing a migration.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "12"
  }
  public: {
    Tables: ${section(tableBlocks, "{ [_ in never]: never }")}
    Views: ${section(viewBlocks, "{ [_ in never]: never }")}
    Functions: ${section(fnBlocks, "{ [_ in never]: never }")}
    Enums: ${section(enumBlocks, "{ [_ in never]: never }")}
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type PublicSchema = Database["public"];

export type Tables<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Row"];
export type TablesInsert<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Insert"];
export type TablesUpdate<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Update"];
export type Views<T extends keyof PublicSchema["Views"]> = PublicSchema["Views"][T]["Row"];
export type Enums<T extends keyof PublicSchema["Enums"]> = PublicSchema["Enums"][T];
`;
}

export async function generateTypes() {
  const pg = await loadDatabase();
  try {
    return render(await introspect(pg));
  } finally {
    await pg.close();
  }
}

const isCli = Boolean(process.argv[1]) && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1]);
if (isCli) {
  const output = await generateTypes();
  if (process.argv.includes("--check")) {
    const current = readFileSync(OUTPUT, "utf8").replace(/\r\n/g, "\n");
    if (current !== output) {
      console.error("src/types/database.ts is out of date. Run: npm run db:types");
      process.exit(1);
    }
    console.log("src/types/database.ts is up to date.");
  } else {
    writeFileSync(OUTPUT, output);
    console.log("Wrote src/types/database.ts");
  }
}
