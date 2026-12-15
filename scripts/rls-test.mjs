#!/usr/bin/env node
// RLS check with two real signed-in clients: user B must not read, update, or delete
// user A's tasks, nor insert rows owned by A. Anonymous clients must see nothing.
//
// Usage:
//   EXPO_PUBLIC_SUPABASE_URL=... EXPO_PUBLIC_SUPABASE_ANON_KEY=... \
//   RLS_A_EMAIL=... RLS_A_PASSWORD=... RLS_B_EMAIL=... RLS_B_PASSWORD=... npm run test:rls
import { createClient } from "@supabase/supabase-js";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const need = ["RLS_A_EMAIL", "RLS_A_PASSWORD", "RLS_B_EMAIL", "RLS_B_PASSWORD"];
if (!url || !key || need.some((k) => !process.env[k])) {
  console.error("Missing env. Needs EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY, " + need.join(", "));
  process.exit(2);
}

const client = () => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
async function signIn(email, password) {
  const c = client();
  const { data, error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`sign-in failed for ${email}: ${error.message}`);
  return { c, id: data.user.id };
}

let failures = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  (" + detail + ")" : ""}`);
  if (!ok) failures++;
};

const A = await signIn(process.env.RLS_A_EMAIL, process.env.RLS_A_PASSWORD);
const B = await signIn(process.env.RLS_B_EMAIL, process.env.RLS_B_PASSWORD);

const { data: created, error: insErr } = await A.c.from("tasks").insert({ title: "RLS probe (A)", priority: "high" }).select().single();
check("A can insert its own task", !insErr && created?.user_id === A.id, insErr?.message);
const id = created?.id;

try {
  const a = await A.c.from("tasks").select("id").eq("id", id);
  check("A can read its own task", a.data?.length === 1);

  const b = await B.c.from("tasks").select("id").eq("id", id);
  check("B cannot read A's task", !b.error && b.data.length === 0);

  const bu = await B.c.from("tasks").update({ title: "hijacked" }).eq("id", id).select();
  check("B cannot update A's task", !bu.error && bu.data.length === 0);

  const bd = await B.c.from("tasks").delete().eq("id", id).select();
  check("B cannot delete A's task", !bd.error && bd.data.length === 0);

  const bi = await B.c.from("tasks").insert({ title: "forged", user_id: A.id }).select();
  check("B cannot insert a task owned by A", !!bi.error, bi.error?.code);

  const bm = await B.c.from("tasks").update({ user_id: B.id }).eq("user_id", A.id).select();
  check("B cannot reassign A's tasks to itself", !bm.error && bm.data.length === 0);

  const anon = await client().from("tasks").select("id");
  check("anonymous client reads nothing", !!anon.error || anon.data.length === 0, anon.error?.code);

  const after = await A.c.from("tasks").select("title").eq("id", id).single();
  check("A's task is unchanged", after.data?.title === "RLS probe (A)");

  const bad = await A.c.from("tasks").insert({ title: "x", priority: "urgent" }).select();
  check("database rejects an invalid priority", !!bad.error, bad.error?.code);
  const blank = await A.c.from("tasks").insert({ title: "   " }).select();
  check("database rejects a blank title", !!blank.error, blank.error?.code);
} finally {
  await A.c.from("tasks").delete().eq("id", id);
}

console.log(failures ? `\n${failures} check(s) failed` : "\nAll RLS checks passed");
process.exit(failures ? 1 : 0);
