// Runs the real migrations in an in-process Postgres (PGlite) with Supabase-style roles and
// auth.uid(), then checks grants and Row Level Security as different users.
// No Supabase project, no network, no secrets.   Usage: npm run test:migrations
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

const dir = join(fileURLToPath(new URL(".", import.meta.url)), "..", "supabase", "migrations");
const A = "00000000-0000-0000-0000-00000000000a";
const B = "00000000-0000-0000-0000-00000000000b";

let db;

/** Run fn as a Supabase role, optionally as a signed-in user, then go back to the superuser. */
async function as(role, userId, fn) {
  await db.exec(`select set_config('request.jwt.claim.sub', '${userId ?? ""}', false); set role ${role};`);
  try {
    return await fn();
  } finally {
    await db.exec("reset role");
  }
}
const fails = async (sql, params = []) => {
  try {
    await db.query(sql, params);
    return false;
  } catch {
    return true;
  }
};

before(async () => {
  db = new PGlite();
  // What Supabase provides before any migration runs.
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated;
    grant usage on schema public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    insert into auth.users values ('${A}'), ('${B}');
  `);
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(dir, f), "utf8"));
  }
});
after(() => db.close());

describe("grants on public.tasks", () => {
  it("gives signed-in users CRUD and nothing else, and anonymous users nothing", async () => {
    const { rows } = await db.query(`
      select grantee, string_agg(privilege_type, ',' order by privilege_type) as privs
      from information_schema.role_table_grants
      where table_schema = 'public' and table_name = 'tasks' and grantee in ('anon', 'authenticated')
      group by grantee`);
    assert.deepEqual(rows, [{ grantee: "authenticated", privs: "DELETE,INSERT,SELECT,UPDATE" }]);
  });
});

describe("row level security on public.tasks", () => {
  let aTask;

  before(async () => {
    const r = await as("authenticated", A, () =>
      db.query("insert into public.tasks (title) values ('A private') returning id, user_id"));
    aTask = r.rows[0].id;
    assert.equal(r.rows[0].user_id, A); // user_id defaults to auth.uid()
  });

  it("lets the owner read their task", async () => {
    const r = await as("authenticated", A, () => db.query("select id from public.tasks where id = $1", [aTask]));
    assert.equal(r.rows.length, 1);
  });

  it("hides the task from other users and from anonymous clients", async () => {
    const b = await as("authenticated", B, () => db.query("select id from public.tasks"));
    assert.equal(b.rows.length, 0);
    assert.equal(await as("anon", null, () => fails("select id from public.tasks")), true);
  });

  it("blocks another user from updating or deleting it", async () => {
    const u = await as("authenticated", B, () => db.query("update public.tasks set title = 'hijacked' where id = $1 returning id", [aTask]));
    assert.equal(u.rows.length, 0);
    const d = await as("authenticated", B, () => db.query("delete from public.tasks where id = $1 returning id", [aTask]));
    assert.equal(d.rows.length, 0);
    const still = await db.query("select title from public.tasks where id = $1", [aTask]);
    assert.equal(still.rows[0].title, "A private");
  });

  it("blocks inserting a row owned by someone else", async () => {
    assert.equal(await as("authenticated", B, () => fails("insert into public.tasks (title, user_id) values ('forged', $1)", [A])), true);
  });

  it("blocks the owner from reassigning a task to another user (WITH CHECK on update)", async () => {
    assert.equal(await as("authenticated", A, () => fails("update public.tasks set user_id = $1 where id = $2", [B, aTask])), true);
  });

  it("blocks TRUNCATE for signed-in users, which RLS does not cover", async () => {
    assert.equal(await as("authenticated", A, () => fails("truncate public.tasks")), true);
  });
});

describe("table constraints and trigger", () => {
  it("rejects blank titles, over-long fields, impossible dates and unknown enum values", async () => {
    const bad = (cols, vals) => as("authenticated", A, () => fails(`insert into public.tasks (${cols}) values (${vals})`));
    assert.equal(await bad("title", "'   '"), true);
    assert.equal(await bad("title", `'${"x".repeat(201)}'`), true);
    assert.equal(await bad("title, description", `'ok', '${"x".repeat(2001)}'`), true);
    assert.equal(await bad("title, priority", "'ok', 'urgent'"), true);
    assert.equal(await bad("title, deadline", "'ok', '2026-02-30'"), true);
  });

  it("bumps updated_at on update", async () => {
    const t = await as("authenticated", A, () => db.query("insert into public.tasks (title) values ('touch me') returning id"));
    const id = t.rows[0].id;
    await db.query("update public.tasks set updated_at = now() - interval '1 day' where id = $1", [id]);
    const before = await db.query("select updated_at from public.tasks where id = $1", [id]);
    await as("authenticated", A, () => db.query("update public.tasks set status = 'done' where id = $1", [id]));
    const after = await db.query("select updated_at from public.tasks where id = $1", [id]);
    assert.ok(after.rows[0].updated_at.getTime() > before.rows[0].updated_at.getTime());
  });
});
