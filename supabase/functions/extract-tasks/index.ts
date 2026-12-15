// Supabase Edge Function: extract-tasks
// Turns free-form text into task drafts. Never writes to the database; the app
// saves drafts after the user reviews them, through RLS, as the signed-in user.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { createHandler, LlmError, type ChatMessage } from "../_shared/handler.ts";

const DEEPSEEK_URL = "https://api.deepseek.com/chat/completions";
const MODEL = "deepseek-chat";
const TIMEOUT_MS = 20_000;

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

async function getUserId(authorization: string): Promise<string | null> {
  const token = authorization.replace(/^Bearer\s+/i, "");
  const client = createClient(supabaseUrl, anonKey, { auth: { persistSession: false } });
  const { data, error } = await client.auth.getUser(token);
  return error || !data.user ? null : data.user.id;
}

async function complete(messages: ChatMessage[]): Promise<string> {
  const apiKey = Deno.env.get("DEEPSEEK_API_KEY");
  if (!apiKey) throw new Error("DEEPSEEK_API_KEY is not set");

  let res: Response;
  try {
    res = await fetch(DEEPSEEK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: MODEL,
        messages,
        temperature: 0,
        max_tokens: 2000,
        response_format: { type: "json_object" },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (e) {
    if (e instanceof DOMException && (e.name === "TimeoutError" || e.name === "AbortError")) {
      throw new LlmError("DeepSeek timed out", "timeout");
    }
    throw new LlmError(`DeepSeek unreachable: ${e}`, "network");
  }
  if (!res.ok) {
    const detail = (await res.text().catch(() => "")).slice(0, 300);
    throw new LlmError(`DeepSeek HTTP ${res.status}: ${detail}`, "provider", res.status);
  }
  const body = await res.json().catch(() => null);
  return body?.choices?.[0]?.message?.content ?? "";
}

Deno.serve(
  createHandler({
    getUserId,
    complete,
    log: (event, data) => console.log(JSON.stringify({ event, ...data })),
  }),
);
