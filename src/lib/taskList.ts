import type { Task } from "./tasks";

/** A row in the task list: a task, or the "Completed (N)" section header. */
export type ListItem =
  | { kind: "task"; task: Task }
  | { kind: "completed-header"; count: number };

export const COMPLETED_HEADER_KEY = "completed-header";

export const isCompleted = (t: Task) => t.status === "done";

/**
 * Build the list rows from tasks that are already sorted.
 * Active tasks (todo / in_progress) keep their sort order on top. Done tasks move into a
 * "Completed" group below them, shown only when expanded. The header is omitted when there
 * are no completed tasks. Order within each group is preserved.
 */
export function groupTasks(tasks: readonly Task[], completedExpanded: boolean): ListItem[] {
  const active = tasks.filter((t) => !isCompleted(t));
  const completed = tasks.filter(isCompleted);
  const items: ListItem[] = active.map((task) => ({ kind: "task", task }));
  if (completed.length === 0) return items;
  items.push({ kind: "completed-header", count: completed.length });
  if (completedExpanded) items.push(...completed.map((task): ListItem => ({ kind: "task", task })));
  return items;
}

export const listItemKey = (item: ListItem) => (item.kind === "task" ? item.task.id : COMPLETED_HEADER_KEY);
