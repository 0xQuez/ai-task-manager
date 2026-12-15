/**
 * extract-tasks request handling, independent of Deno so it can be unit tested
 * with a mocked LLM and a mocked auth check.
 */
import { buildSystemPrompt, ExtractRequestSchema, parseModelOutput } from "./extraction.ts";

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

/** Thrown by an LLM client. status is the provider's HTTP status, or undefined for a network failure. */
export class LlmError extends Error {
  constructor(message: string, readonly kind: "timeout" | "provider" | "network", readonly status?: number) {
    super(message);
  }
}

export type Deps = {
  /** Returns the user id for a valid user JWT, or null. */
  getUserId: (authorization: string) => Promise<string | null>;
  /** Sends messages to the LLM in JSON mode and returns the raw text it produced. */
  complete: (messages: ChatMessage[]) => Promise<string>;
  log?: (event: string, data?: Record<string, unknown>) => void;
};

export type ErrorCode =
  | "unauthorized" | "bad_request" | "method_not_allowed"
  | "ai_invalid_response" | "ai_unavailable" | "ai_timeout" | "internal";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function fail(status: number, code: ErrorCode, message: string): Response {
  return json(status, { error: { code, message } });
}

/** Number of LLM calls per request: the first attempt plus one corrective retry. */
export const MAX_ATTEMPTS = 2;

export function createHandler(deps: Deps): (req: Request) => Promise<Response> {
  const log = deps.log ?? (() => {});

  return async (req) => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
    if (req.method !== "POST") return fail(405, "method_not_allowed", "Use POST.");

    // 1. Auth: the platform verifies the JWT signature, but the public anon key is
    //    itself a valid JWT, so we also require a real signed-in user.
    const authorization = req.headers.get("Authorization") ?? "";
    const userId = authorization ? await deps.getUserId(authorization).catch(() => null) : null;
    if (!userId) return fail(401, "unauthorized", "Your session has expired. Please sign in again.");

    // 2. Input validation.
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return fail(400, "bad_request", "Request body must be JSON.");
    }
    const input = ExtractRequestSchema.safeParse(body);
    if (!input.success) {
      const issue = input.error.issues[0];
      return fail(400, "bad_request", `Invalid ${issue.path.join(".") || "request"}: ${issue.message}`);
    }
    const { text, now, timeZone } = input.data;

    // 3-5. Call the model, validate, and retry once with the validation error as feedback.
    const messages: ChatMessage[] = [
      { role: "system", content: buildSystemPrompt(now, timeZone) },
      { role: "user", content: text },
    ];
    let lastError = "";
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      let raw: string;
      try {
        raw = await deps.complete(messages);
      } catch (e) {
        return llmFailure(e, log);
      }
      const parsed = parseModelOutput(raw);
      if (parsed.ok) {
        log("extract_ok", { userId, attempt, count: parsed.tasks.length });
        return json(200, { tasks: parsed.tasks });
      }
      lastError = parsed.error;
      log("extract_invalid", { userId, attempt, error: parsed.error });
      messages.push(
        { role: "assistant", content: raw },
        {
          role: "user",
          content: `Your previous reply was invalid (${parsed.error}). Reply again with only JSON in the required shape.`,
        },
      );
    }
    return fail(
      422,
      "ai_invalid_response",
      "The AI returned something we couldn't understand. Please try again or rephrase your text.",
    );
  };
}

function llmFailure(e: unknown, log: NonNullable<Deps["log"]>): Response {
  if (e instanceof LlmError) {
    log("llm_error", { kind: e.kind, status: e.status, message: e.message });
    if (e.kind === "timeout") return fail(504, "ai_timeout", "The AI took too long to respond. Please try again.");
    if (e.kind === "network" || e.status === 429 || (e.status ?? 0) >= 500) {
      return fail(503, "ai_unavailable", "The AI is busy right now. Please try again in a moment.");
    }
  } else {
    log("llm_error", { message: String(e) });
  }
  return fail(500, "internal", "Something went wrong while extracting tasks.");
}
