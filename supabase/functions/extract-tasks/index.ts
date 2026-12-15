// Supabase Edge Function: extract-tasks
// Turns free-form text into task drafts. Never writes to the database; the app
// saves drafts after the user reviews them, through RLS, as the signed-in user.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { createHandler } from "../_shared/handler.ts";
import { createCompleter, readLlmConfig } from "../_shared/llm.ts";
import type { ChatMessage } from "../_shared/handler.ts";

const TIMEOUT_MS = 20_000;

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

async function getUserId(authorization: string): Promise<string | null> {
  const token = authorization.replace(/^Bearer\s+/i, "");
  const client = createClient(supabaseUrl, anonKey, { auth: { persistSession: false } });
  const { data, error } = await client.auth.getUser(token);
  return error || !data.user ? null : data.user.id;
}

// Provider config is read per call so a secret change applies without redeploying.
const complete = (messages: ChatMessage[]) =>
  createCompleter(readLlmConfig((n) => Deno.env.get(n)), TIMEOUT_MS)(messages);

Deno.serve(
  createHandler({
    getUserId,
    complete,
    log: (event, data) => console.log(JSON.stringify({ event, ...data })),
  }),
);
