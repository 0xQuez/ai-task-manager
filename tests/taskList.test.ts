import { groupTasks, listItemKey } from "../src/lib/taskList";
import type { Task } from "../src/lib/tasks";

let n = 0;
const task = (title: string, status: Task["status"], extra: Partial<Task> = {}): Task => ({
  id: `id-${++n}`,
  user_id: "u",
  title,
  description: null,
  status,
  priority: "medium",
  deadline: null,
  created_at: "2026-12-15T00:00:00Z",
  updated_at: "2026-12-15T00:00:00Z",
  ...extra,
});

const labels = (items: ReturnType<typeof groupTasks>) =>
  items.map((i) => (i.kind === "task" ? `${i.task.title}${i.task.status === "done" ? " [done]" : ""}` : `Completed (${i.count})`));

describe("groupTasks", () => {
  it("returns nothing for an empty list", () => {
    expect(groupTasks([], false)).toEqual([]);
  });

  it("keeps active tasks in their given order and adds no header when nothing is completed", () => {
    const items = groupTasks([task("a", "todo"), task("b", "in_progress")], false);
    expect(labels(items)).toEqual(["a", "b"]);
  });

  it("moves completed tasks below the header and keeps each group's order", () => {
    // Input order as produced by compareTasks: done tasks already sorted after active ones.
    const tasks = [task("high", "todo"), task("doing", "in_progress"), task("low", "todo"), task("done 1", "done"), task("done 2", "done")];
    expect(labels(groupTasks(tasks, true))).toEqual(["high", "doing", "low", "Completed (2)", "done 1 [done]", "done 2 [done]"]);
  });

  it("hides completed tasks but keeps the header when collapsed", () => {
    const tasks = [task("open", "todo"), task("done", "done")];
    expect(labels(groupTasks(tasks, false))).toEqual(["open", "Completed (1)"]);
  });

  it("shows only the header and completed tasks when every task is done", () => {
    const tasks = [task("x", "done"), task("y", "done")];
    expect(labels(groupTasks(tasks, false))).toEqual(["Completed (2)"]);
    expect(labels(groupTasks(tasks, true))).toEqual(["Completed (2)", "x [done]", "y [done]"]);
  });

  it("groups a done task that appears anywhere in the input", () => {
    const tasks = [task("done first", "done"), task("open", "todo")];
    expect(labels(groupTasks(tasks, true))).toEqual(["open", "Completed (1)", "done first [done]"]);
  });

  it("uses stable, unique keys", () => {
    const a = task("a", "todo");
    const items = groupTasks([a, task("b", "done")], true);
    const keys = items.map(listItemKey);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys[0]).toBe(a.id);
  });

  it("does not mutate its input", () => {
    const tasks = [task("a", "done"), task("b", "todo")];
    const copy = [...tasks];
    groupTasks(tasks, true);
    expect(tasks).toEqual(copy);
  });
});
