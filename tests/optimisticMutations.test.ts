import { MutationObserver, QueryClient } from "@tanstack/react-query";
import type { Task } from "../src/lib/tasks";

// The Supabase client pulls in react-native; replace it with a controllable query builder.
let outcome: { data: unknown; error: unknown } = { data: null, error: null };
let gate: Promise<void> = Promise.resolve();
const builder: Record<string, unknown> = {};
for (const m of ["update", "delete", "eq", "select", "single"]) builder[m] = () => builder;
builder.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
  gate.then(() => outcome).then(resolve, reject);
jest.mock("../src/lib/supabase", () => ({ supabase: { from: () => builder, auth: { signOut: jest.fn() } } }));

// Imported after jest.mock is registered (ts-jest hoists jest.mock above imports).
import { deleteTaskOptions, updateTaskOptions } from "../src/lib/tasks";

const task = (id: string, over: Partial<Task> = {}): Task => ({
  id, user_id: "u", title: "Task " + id, description: null, status: "todo", priority: "medium",
  deadline: null, created_at: "2026-12-15T00:00:00Z", updated_at: "2026-12-15T00:00:00Z", ...over,
});
const ids = (qc: QueryClient) => qc.getQueryData<Task[]>(["tasks"])?.map((t) => t.id);

let qc: QueryClient;
beforeEach(() => {
  qc = new QueryClient();
  qc.setQueryData(["tasks"], [task("a"), task("b"), task("c")]);
  outcome = { data: null, error: null };
  gate = Promise.resolve();
});

/** Start a mutation, let onMutate run, and return the in-flight promise plus a function that releases the server reply. */
async function startPending<V>(options: object, vars: V) {
  let release!: () => void;
  gate = new Promise<void>((r) => (release = r));
  const pending = new MutationObserver(qc, options as never).mutate(vars as never).catch(() => undefined);
  await new Promise((r) => setTimeout(r, 0)); // flush onMutate
  return { pending, release };
}

describe("useDeleteTask", () => {
  it("removes the row immediately, before the server answers", async () => {
    const { pending, release } = await startPending(deleteTaskOptions(qc), "b");
    expect(ids(qc)).toEqual(["a", "c"]);
    release();
    await pending;
  });

  it("keeps the row removed when the delete succeeds", async () => {
    const { pending, release } = await startPending(deleteTaskOptions(qc), "b");
    release();
    await pending;
    expect(ids(qc)).toEqual(["a", "c"]);
  });

  it("puts the row back, in its original position, when the delete fails", async () => {
    outcome = { data: null, error: { message: "boom", code: "500" } };
    const { pending, release } = await startPending(deleteTaskOptions(qc), "b");
    expect(ids(qc)).toEqual(["a", "c"]);
    release();
    await pending;
    expect(ids(qc)).toEqual(["a", "b", "c"]);
  });

  it("puts the row back when the network is down", async () => {
    outcome = { data: null, error: { message: "TypeError: Failed to fetch" } };
    const { pending, release } = await startPending(deleteTaskOptions(qc), "a");
    release();
    await pending;
    expect(ids(qc)).toEqual(["a", "b", "c"]);
  });
});

describe("useUpdateTask", () => {
  it("applies the patch and re-sorts immediately (completed tasks sink)", async () => {
    outcome = { data: task("a", { status: "done" }), error: null };
    const { pending, release } = await startPending(updateTaskOptions(qc), { id: "a", patch: { status: "done" as const } });
    expect(ids(qc)).toEqual(["b", "c", "a"]);
    release();
    await pending;
  });

  it("restores the previous list when the update fails", async () => {
    outcome = { data: null, error: { message: "boom", code: "500" } };
    const { pending, release } = await startPending(updateTaskOptions(qc), { id: "a", patch: { status: "done" as const } });
    expect(ids(qc)).toEqual(["b", "c", "a"]);
    release();
    await pending;
    expect(qc.getQueryData<Task[]>(["tasks"])).toEqual([task("a"), task("b"), task("c")]);
  });
});
