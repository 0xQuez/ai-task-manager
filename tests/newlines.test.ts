import { parseModelOutput } from "../supabase/functions/_shared/extraction";

it("accepts pretty-printed JSON with newlines between tokens", () => {
  const raw = '{\n  "tasks": [\n    {"title": "A", "priority": "low"}\n  ]\n}';
  const r = parseModelOutput(raw);
  expect(r.ok && r.tasks[0].title).toBe("A");
});

it("accepts raw newlines inside JSON string values", () => {
  const raw = '{"tasks":[{"title":"Write report","description":"line one\nline two\tindented"}]}';
  const r = parseModelOutput(raw);
  expect(r.ok && r.tasks[0].description).toBe("line one\nline two\tindented");
});

it("still rejects truncated JSON", () => {
  expect(parseModelOutput('{"tasks":[{"title":"a\nb"').ok).toBe(false);
});
