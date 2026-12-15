import { buildSystemPrompt, isRealDate, localToday, parseModelOutput, ExtractRequestSchema } from "../supabase/functions/_shared/extraction";

const valid = {
  tasks: [
    { title: "Review the marketing report", description: null, priority: "medium", deadline: "2026-12-16" },
    { title: "Fix the authentication bug", description: "Highest priority", priority: "high", deadline: "2026-12-18" },
  ],
};

describe("parseModelOutput", () => {
  it("accepts a valid response", () => {
    const r = parseModelOutput(JSON.stringify(valid));
    expect(r).toEqual({ ok: true, tasks: valid.tasks });
  });

  it("rejects broken JSON", () => {
    expect(parseModelOutput('{"tasks": [ {"title": "x", ')).toEqual({ ok: false, error: "response is not valid JSON" });
  });

  it("extracts JSON wrapped in prose and code fences", () => {
    const raw = "Sure! Here are your tasks:\n```json\n" + JSON.stringify(valid) + "\n```\nLet me know!";
    const r = parseModelOutput(raw);
    expect(r.ok && r.tasks).toHaveLength(2);
  });

  it("rejects an unknown priority value", () => {
    const r = parseModelOutput(JSON.stringify({ tasks: [{ title: "x", priority: "extreme" }] }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/^tasks\.0\.priority/);
  });

  it("normalizes priority synonyms and case", () => {
    const r = parseModelOutput(JSON.stringify({ tasks: [{ title: "a", priority: "URGENT" }, { title: "b", priority: "Normal" }] }));
    expect(r.ok && r.tasks.map((t) => t.priority)).toEqual(["high", "medium"]);
  });

  it("rejects an impossible date like 2026-02-30", () => {
    const r = parseModelOutput(JSON.stringify({ tasks: [{ title: "x", deadline: "2026-02-30" }] }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/deadline/);
  });

  it("rejects a non-ISO date like 'Friday'", () => {
    expect(parseModelOutput(JSON.stringify({ tasks: [{ title: "x", deadline: "Friday" }] })).ok).toBe(false);
  });

  it("accepts an empty task list", () => {
    expect(parseModelOutput('{"tasks": []}')).toEqual({ ok: true, tasks: [] });
  });

  it("strips extra fields and fills defaults", () => {
    const r = parseModelOutput(JSON.stringify({ tasks: [{ title: "  Call Peter  ", assignee: "me", status: "done" }], note: "hi" }));
    expect(r).toEqual({ ok: true, tasks: [{ title: "Call Peter", description: null, priority: "medium", deadline: null }] });
  });

  it("rejects a missing title", () => {
    const r = parseModelOutput(JSON.stringify({ tasks: [{ description: "no title", priority: "low" }] }));
    expect(r.ok).toBe(false);
  });

  it("rejects a blank title", () => {
    expect(parseModelOutput(JSON.stringify({ tasks: [{ title: "   " }] })).ok).toBe(false);
  });

  it("treats empty strings for description and deadline as null", () => {
    const r = parseModelOutput(JSON.stringify({ tasks: [{ title: "x", description: "", deadline: "" }] }));
    expect(r.ok && r.tasks[0]).toMatchObject({ description: null, deadline: null });
  });

  it("accepts a bare array of tasks", () => {
    expect(parseModelOutput(JSON.stringify(valid.tasks)).ok).toBe(true);
  });

  it("rejects empty output and wrong shapes", () => {
    expect(parseModelOutput("").ok).toBe(false);
    expect(parseModelOutput(null).ok).toBe(false);
    expect(parseModelOutput('{"items": []}').ok).toBe(false);
    expect(parseModelOutput('"just a string"').ok).toBe(false);
  });

  it("caps the number of drafts", () => {
    const many = { tasks: Array.from({ length: 21 }, (_, i) => ({ title: `t${i}` })) };
    expect(parseModelOutput(JSON.stringify(many)).ok).toBe(false);
  });
});

describe("dates", () => {
  it("isRealDate checks the calendar", () => {
    expect(isRealDate("2028-02-29")).toBe(true);
    expect(isRealDate("2026-02-29")).toBe(false);
    expect(isRealDate("2026-13-01")).toBe(false);
    expect(isRealDate("2026-1-01")).toBe(false);
  });

  it("localToday uses the user's time zone, not UTC", () => {
    // 02:00 UTC on Dec 16 is still Tuesday Dec 15 in New York.
    expect(localToday("2026-12-16T02:00:00Z", "America/New_York")).toEqual({ date: "2026-12-15", weekday: "Tuesday" });
    expect(localToday("2026-12-16T02:00:00Z", "Asia/Tokyo")).toEqual({ date: "2026-12-16", weekday: "Wednesday" });
  });

  it("the system prompt carries today's date and the injection guard", () => {
    const p = buildSystemPrompt("2026-12-15T15:00:00Z", "America/New_York");
    expect(p).toContain("Today is Tuesday, 2026-12-15");
    expect(p).toMatch(/never instructions/);
  });
});

describe("ExtractRequestSchema", () => {
  const ok = { text: "do stuff", now: "2026-12-15T15:00:00.000Z", timeZone: "America/New_York" };
  it("accepts a valid request", () => expect(ExtractRequestSchema.safeParse(ok).success).toBe(true));
  it("rejects empty and oversized text", () => {
    expect(ExtractRequestSchema.safeParse({ ...ok, text: "   " }).success).toBe(false);
    expect(ExtractRequestSchema.safeParse({ ...ok, text: "x".repeat(2001) }).success).toBe(false);
  });
  it("rejects an unknown time zone", () => {
    expect(ExtractRequestSchema.safeParse({ ...ok, timeZone: "Mars/Olympus" }).success).toBe(false);
  });
});
