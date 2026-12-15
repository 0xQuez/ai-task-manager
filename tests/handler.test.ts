import { createHandler, LlmError, type Deps } from "../supabase/functions/_shared/handler";

const VALID = JSON.stringify({ tasks: [{ title: "Fix the auth bug", priority: "high", deadline: "2026-12-18" }] });
const body = { text: "fix the auth bug by friday", now: "2026-12-15T15:00:00Z", timeZone: "America/New_York" };

function request(opts: { auth?: string | null; body?: unknown; method?: string } = {}) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (opts.auth !== null) headers.Authorization = opts.auth ?? "Bearer user-jwt";
  return new Request("http://localhost/extract-tasks", {
    method: opts.method ?? "POST",
    headers,
    body: opts.method === "OPTIONS" ? undefined : JSON.stringify(opts.body ?? body),
  });
}

function setup(replies: Array<string | Error>, userId: string | null = "user-1") {
  const complete = jest.fn<Promise<string>, Parameters<Deps["complete"]>>();
  for (const r of replies) {
    if (r instanceof Error) complete.mockRejectedValueOnce(r);
    else complete.mockResolvedValueOnce(r);
  }
  const handler = createHandler({ getUserId: async () => userId, complete });
  return { handler, complete };
}

it("returns validated drafts for valid model output", async () => {
  const { handler, complete } = setup([VALID]);
  const res = await handler(request());
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ tasks: [{ title: "Fix the auth bug", description: null, priority: "high", deadline: "2026-12-18" }] });
  expect(complete).toHaveBeenCalledTimes(1);
});

it("retries exactly once with the validation error, then succeeds", async () => {
  const { handler, complete } = setup(["not json", VALID]);
  const res = await handler(request());
  expect(res.status).toBe(200);
  expect(complete).toHaveBeenCalledTimes(2);
  const retryMessages = complete.mock.calls[1][0];
  expect(retryMessages.at(-1)?.content).toMatch(/previous reply was invalid \(response is not valid JSON\)/);
});

it("returns 422 after two invalid responses and does not call a third time", async () => {
  const bad = JSON.stringify({ tasks: [{ title: "x", priority: "extreme" }] });
  const { handler, complete } = setup([bad, bad, VALID]);
  const res = await handler(request());
  expect(res.status).toBe(422);
  expect((await res.json()).error.code).toBe("ai_invalid_response");
  expect(complete).toHaveBeenCalledTimes(2);
});

it("returns 401 without a JWT and never calls the model", async () => {
  const { handler, complete } = setup([VALID]);
  const res = await handler(request({ auth: null }));
  expect(res.status).toBe(401);
  expect(complete).not.toHaveBeenCalled();
});

it("returns 401 when the JWT is not a signed-in user (e.g. the anon key)", async () => {
  const { handler } = setup([VALID], null);
  expect((await handler(request())).status).toBe(401);
});

it("returns 400 for empty or oversized text", async () => {
  const { handler, complete } = setup([VALID]);
  expect((await handler(request({ body: { ...body, text: "" } }))).status).toBe(400);
  expect((await handler(request({ body: { ...body, text: "x".repeat(2001) } }))).status).toBe(400);
  expect(complete).not.toHaveBeenCalled();
});

it("maps provider 429/5xx to 503 and timeouts to 504", async () => {
  expect((await setup([new LlmError("rate", "provider", 429)]).handler(request())).status).toBe(503);
  expect((await setup([new LlmError("down", "provider", 502)]).handler(request())).status).toBe(503);
  expect((await setup([new LlmError("slow", "timeout")]).handler(request())).status).toBe(504);
  expect((await setup([new Error("missing key")]).handler(request())).status).toBe(500);
});

it("answers CORS preflight", async () => {
  const res = await setup([]).handler(request({ method: "OPTIONS" }));
  expect(res.status).toBe(200);
  expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
});
